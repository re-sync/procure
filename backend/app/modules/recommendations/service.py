import logging
from typing import Any, Dict, List, Optional
import numpy as np
from sqlalchemy import desc, func
from sqlmodel import Session, select

from app.common.ai_client import AIServiceError, ai_service_enabled, call_ai_service
from app.config import get_settings
from app.models.entities import EventInteraksi, Order, OrderItem, Product
from app.models.enums import EventType, OrderStatus
from app.modules.recommendations.schemas import (
    ProductRecommendationItem,
    RecommendationResponse,
)

logger = logging.getLogger(__name__)

AI_STRATEGIES = {"ITEM_BASED_COSINE", "TRUNCATED_SVD", "POPULARITY_FALLBACK"}
MAX_SESSION_EVENTS = 50  # kontrak: kirim maksimal 50 event terbaru


def _to_item(prod: Product, score: float) -> ProductRecommendationItem:
    return ProductRecommendationItem(
        id=prod.id,
        name=prod.name,
        price=prod.price,
        category=prod.category,
        taste_profile=prod.taste_profile,
        image_url=prod.image_url,
        score=round(float(score), 4),
    )


def get_popular_products(
    session: Session,
    store_id: str,
    k: int,
    excluded_product_ids: Optional[set[str]] = None,
    *,
    sold_in_stock_only: bool = False,
) -> RecommendationResponse:
    sales = (
        select(OrderItem.product_id, func.sum(OrderItem.quantity).label("quantity"))
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.store_id == store_id, Order.status != OrderStatus.DITOLAK)
        .group_by(OrderItem.product_id)
        .subquery()
    )
    score = func.coalesce(sales.c.quantity, 0)
    stmt = (
        select(Product, score)
        .outerjoin(sales, Product.id == sales.c.product_id)
        .where(Product.store_id == store_id, Product.is_active == True)
        .order_by(score.desc(), Product.created_at.desc(), Product.id)
        .limit(k)
    )
    if excluded_product_ids:
        stmt = stmt.where(Product.id.not_in(excluded_product_ids))
    if sold_in_stock_only:
        stmt = stmt.where(Product.stock > 0, score > 0)

    return RecommendationResponse(
        store_id=store_id,
        strategy_used="POPULARITY_FALLBACK",
        recommendations=[_to_item(product, quantity) for product, quantity in session.exec(stmt).all()],
    )


def _recommend_via_ai_service(
    session: Session,
    store_id: str,
    sesi_id: str,
    k: int,
    purchased_product_ids: set,
    excluded_product_ids: set,
) -> Optional[RecommendationResponse]:
    """Minta rekomendasi ke layanan AI (POST /v1/recommend), lalu lengkapi data produk dari database.

    Mengembalikan None bila sesi tidak punya event atau layanan AI gagal; pemanggil lalu memakai
    popularity fallback, sehingga halaman toko tidak pernah error karena layanan AI.
    """
    events = session.exec(
        select(EventInteraksi)
        .where(EventInteraksi.store_id == store_id)
        .where(EventInteraksi.sesi_id == sesi_id)
        .where(EventInteraksi.jenis.in_([EventType.VIEW, EventType.ADD_TO_CART]))
        .order_by(desc(EventInteraksi.created_at))
        .limit(MAX_SESSION_EVENTS)
    ).all()
    if not events:
        return None

    payload = {
        "store_id": store_id,
        "k": k,
        "session_events": [{"product_id": ev.product_id, "jenis": ev.jenis.value} for ev in events],
        "purchased_product_ids": sorted(purchased_product_ids),
        "exclude_product_ids": sorted(excluded_product_ids),
    }
    try:
        data = call_ai_service("/v1/recommend", payload, get_settings().AI_RECOMMEND_TIMEOUT_S)
    except AIServiceError as exc:
        logger.warning(
            "Layanan AI rekomendasi tidak tersedia untuk store_id=%r (%s), memakai popularity fallback",
            store_id,
            exc,
        )
        return None

    strategy_used = data.get("strategy_used")
    raw_items = data.get("recommendations")
    if strategy_used not in AI_STRATEGIES or not isinstance(raw_items, list):
        logger.warning("Respons layanan AI rekomendasi tidak sesuai kontrak, memakai popularity fallback")
        return None

    # Urutan dari model dipertahankan. Yang tidak valid dibuang: ID asing, produk toko lain,
    # produk nonaktif, yang sudah dibeli, dan duplikat. Jangan percaya ID dari luar begitu saja.
    ranked = []
    seen = set()
    for it in raw_items:
        if not isinstance(it, dict):
            continue
        pid, score = it.get("product_id"), it.get("score", 0.0)
        if not isinstance(pid, str) or pid in seen or pid in excluded_product_ids:
            continue
        if not isinstance(score, (int, float)):
            score = 0.0
        seen.add(pid)
        ranked.append((pid, float(score)))
    if not ranked:
        return None

    products = {
        p.id: p
        for p in session.exec(
            select(Product)
            .where(Product.id.in_([pid for pid, _ in ranked]))
            .where(Product.store_id == store_id)
            .where(Product.is_active == True)
        ).all()
    }
    items = [_to_item(products[pid], score) for pid, score in ranked if pid in products][:k]
    if not items:
        return None
    return RecommendationResponse(store_id=store_id, strategy_used=strategy_used, recommendations=items)


def get_recommendations(
    session: Session,
    store_id: str,
    sesi_id: Optional[str] = None,
    k: int = 4,
    artifacts: Optional[Dict[str, Any]] = None,
    strategy: Optional[str] = None,
) -> RecommendationResponse:
    """
    Menghasilkan rekomendasi produk untuk sebuah toko dengan isolasi toko ketat
    dan graceful fallback jika artefak belum tersedia atau terjadi exception.
    """
    if k <= 0:
        k = 4

    clean_sesi_id = sesi_id.strip() if sesi_id and sesi_id.strip() else None

    # 1. Kumpulkan daftar produk yang sudah dibeli oleh sesi ini agar tidak direkomendasikan lagi
    purchased_product_ids = set()
    cart_product_ids = set()
    if clean_sesi_id:
        purchased_subquery = (
            select(OrderItem.product_id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(Order.sesi_id == clean_sesi_id)
            .where(Order.store_id == store_id)
        )
        purchased_product_ids = set(session.exec(purchased_subquery).all())
        cart_product_ids = set(session.exec(
            select(EventInteraksi.product_id)
            .where(EventInteraksi.store_id == store_id)
            .where(EventInteraksi.sesi_id == clean_sesi_id)
            .where(EventInteraksi.jenis == EventType.ADD_TO_CART)
            .distinct()
        ).all())

    excluded_product_ids = purchased_product_ids | cart_product_ids

    # Fallback function: Mengambil produk terpopuler berdasarkan total kuantitas order di toko ini
    def _popularity_fallback() -> RecommendationResponse:
        return get_popular_products(session, store_id, k, excluded_product_ids)

    # 2. Cek apakah personalisasi diminta dan dapat dilakukan
    if strategy == "POPULARITY_FALLBACK" or not clean_sesi_id:
        return _popularity_fallback()

    # 2a. Layanan AI (deployment): model ada di ai-service, backend hanya memanggil lewat HTTP.
    if ai_service_enabled():
        return (
            _recommend_via_ai_service(
                session, store_id, clean_sesi_id, k, purchased_product_ids, excluded_product_ids,
            )
            or _popularity_fallback()
        )

    # 2b. Tanpa layanan AI (development/test lama): artefak lokal di backend/app/artifacts.
    if not artifacts or not isinstance(artifacts, dict):
        return _popularity_fallback()

    try:
        # Ambil event interaksi sesi_id pada toko ini terlebih dahulu, atau secara global jika tidak ada
        events = session.exec(
            select(EventInteraksi)
            .where(EventInteraksi.store_id == store_id)
            .where(EventInteraksi.sesi_id == clean_sesi_id)
        ).all()
        if not events:
            events = session.exec(
                select(EventInteraksi)
                .where(EventInteraksi.sesi_id == clean_sesi_id)
            ).all()

        if not events:
            return _popularity_fallback()

        # Ambil produk aktif yang belum dibeli atau ditambahkan ke keranjang
        active_products = session.exec(
            select(Product)
            .where(Product.store_id == store_id)
            .where(Product.is_active == True)
        ).all()

        candidate_products = [
            p for p in active_products if p.id not in excluded_product_ids
        ]
        if not candidate_products:
            return _popularity_fallback()

        # 3. Model 2: Collaborative TruncatedSVD
        if strategy == "TRUNCATED_SVD":
            svd_art = artifacts.get("svd_model")
            if not svd_art or not isinstance(svd_art, dict) or "components" not in svd_art:
                return _popularity_fallback()

            prod_indices = svd_art["product_indices"]
            prod_ids = svd_art["product_ids"]
            n_products = len(prod_ids)

            # Buat vektor interaksi pengguna saat ini
            user_vector = np.zeros((1, n_products), dtype=np.float32)
            for ev in events:
                if ev.product_id in prod_indices:
                    idx = prod_indices[ev.product_id]
                    weight = 3.0 if ev.jenis == EventType.ADD_TO_CART else 1.0
                    user_vector[0, idx] += weight

            # Hitung skor laten
            model = svd_art.get("model")
            components = svd_art["components"]
            if model and hasattr(model, "transform"):
                u = model.transform(user_vector)
                pred_scores = np.dot(u, components)[0]
            else:
                pred_scores = np.dot(user_vector, components.T).dot(components)[0]

            scored_candidates = []
            for p in candidate_products:
                if p.id in prod_indices:
                    s = float(pred_scores[prod_indices[p.id]])
                else:
                    s = 0.0
                scored_candidates.append((p, s))

            scored_candidates.sort(key=lambda x: (x[1], x[0].created_at), reverse=True)
            top_items = scored_candidates[:k]

            items = [
                ProductRecommendationItem(
                    id=prod.id,
                    name=prod.name,
                    price=prod.price,
                    category=prod.category,
                    taste_profile=prod.taste_profile,
                    image_url=prod.image_url,
                    score=round(float(score), 4),
                )
                for prod, score in top_items
            ]
            return RecommendationResponse(
                store_id=store_id,
                strategy_used="TRUNCATED_SVD",
                recommendations=items,
            )

        # 4. Model 1: Item-Based Cosine Similarity
        cosine_art = artifacts.get("cosine_similarity")
        if cosine_art and isinstance(cosine_art, dict) and "matrix" in cosine_art:
            prod_indices = cosine_art["product_indices"]
            matrix = cosine_art["matrix"]

            # Hitung produk yang paling sering dilihat/ditambahkan ke keranjang
            interaction_weights: Dict[str, float] = {}
            for ev in events:
                w = 3.0 if ev.jenis == EventType.ADD_TO_CART else 1.0
                interaction_weights[ev.product_id] = interaction_weights.get(ev.product_id, 0.0) + w

            # Cari seed product dengan interaksi tertinggi yang ada di matriks similarity
            sorted_interactions = sorted(
                interaction_weights.items(), key=lambda x: x[1], reverse=True
            )
            seed_product_id = None
            for pid, _ in sorted_interactions:
                if pid in prod_indices:
                    seed_product_id = pid
                    break

            if seed_product_id is None:
                return _popularity_fallback()

            seed_idx = prod_indices[seed_product_id]
            sim_row = matrix[seed_idx]

            scored_candidates = []
            for p in candidate_products:
                # Discard seed product itself if there are other candidates
                if p.id == seed_product_id and len(candidate_products) > 1:
                    continue
                if p.id in prod_indices:
                    s = float(sim_row[prod_indices[p.id]])
                else:
                    s = 0.0
                scored_candidates.append((p, s))

            if not scored_candidates:
                return _popularity_fallback()

            scored_candidates.sort(key=lambda x: (x[1], x[0].created_at), reverse=True)
            top_items = scored_candidates[:k]

            items = [
                ProductRecommendationItem(
                    id=prod.id,
                    name=prod.name,
                    price=prod.price,
                    category=prod.category,
                    taste_profile=prod.taste_profile,
                    image_url=prod.image_url,
                    score=round(float(score), 4),
                )
                for prod, score in top_items
            ]
            return RecommendationResponse(
                store_id=store_id,
                strategy_used="ITEM_BASED_COSINE",
                recommendations=items,
            )

        # Jika artefak model tidak memenuhi syarat, gunakan popularity fallback
        return _popularity_fallback()

    except Exception as e:
        logger.warning(
            "Exception during recommendation generation, falling back to popularity: %s",
            e,
            exc_info=True,
        )
        return _popularity_fallback()

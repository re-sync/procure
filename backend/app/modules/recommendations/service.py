import logging
from typing import Any, Dict, List, Optional
import numpy as np
from sqlalchemy import desc, func
from sqlmodel import Session, select

from app.models.entities import EventInteraksi, Order, OrderItem, Product
from app.models.enums import EventType
from app.modules.recommendations.schemas import (
    ProductRecommendationItem,
    RecommendationResponse,
)

logger = logging.getLogger(__name__)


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
    if clean_sesi_id:
        purchased_subquery = (
            select(OrderItem.product_id)
            .join(Order, OrderItem.order_id == Order.id)
            .where(Order.sesi_id == clean_sesi_id)
        )
        purchased_product_ids = set(session.exec(purchased_subquery).all())

    # Fallback function: Mengambil produk terpopuler berdasarkan total kuantitas order di toko ini
    def _popularity_fallback() -> RecommendationResponse:
        pop_sub = (
            select(
                OrderItem.product_id,
                func.coalesce(func.sum(OrderItem.quantity), 0).label("total_sold"),
            )
            .group_by(OrderItem.product_id)
            .subquery()
        )
        stmt = (
            select(Product, func.coalesce(pop_sub.c.total_sold, 0).label("score"))
            .outerjoin(pop_sub, Product.id == pop_sub.c.product_id)
            .where(Product.store_id == store_id)
            .where(Product.is_active == True)
        )
        if purchased_product_ids:
            stmt = stmt.where(Product.id.not_in(purchased_product_ids))

        stmt = stmt.order_by(desc("score"), desc(Product.created_at)).limit(k)
        rows = session.exec(stmt).all()

        items = [
            ProductRecommendationItem(
                id=prod.id,
                name=prod.name,
                price=prod.price,
                category=prod.category,
                taste_profile=prod.taste_profile,
                image_url=prod.image_url,
                score=float(score),
            )
            for prod, score in rows
        ]
        return RecommendationResponse(
            store_id=store_id,
            strategy_used="POPULARITY_FALLBACK",
            recommendations=items,
        )

    # 2. Cek apakah personalisasi diminta dan dapat dilakukan
    if strategy == "POPULARITY_FALLBACK" or not clean_sesi_id or not artifacts or not isinstance(artifacts, dict):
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

        # Ambil semua produk aktif di toko ini yang belum dibeli
        active_products = session.exec(
            select(Product)
            .where(Product.store_id == store_id)
            .where(Product.is_active == True)
        ).all()

        candidate_products = [
            p for p in active_products if p.id not in purchased_product_ids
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

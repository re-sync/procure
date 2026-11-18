import argparse
import json
import logging
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# Ensure project root and backend are in sys.path
root_dir = Path(__file__).resolve().parent.parent.parent
backend_dir = root_dir / "backend"
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

import joblib
import numpy as np
from scipy.sparse import csr_matrix, hstack
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import normalize

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def load_data_from_json(json_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    logger.info("Loading training data from JSON: %s", json_path)
    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    products = data.get("products", [])
    events = data.get("events", [])
    orders = data.get("orders", [])
    order_items = data.get("order_items", [])
    return products, events, orders, order_items


def load_data_from_db() -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    logger.info("Loading training data from Database...")
    from sqlmodel import Session, select
    from app.database import engine
    from app.models.entities import Product, EventInteraksi, Order, OrderItem

    with Session(engine) as session:
        products_db = session.exec(select(Product)).all()
        events_db = session.exec(select(EventInteraksi)).all()
        orders_db = session.exec(select(Order)).all()
        order_items_db = session.exec(select(OrderItem)).all()

        products = [p.model_dump() for p in products_db]
        events = [e.model_dump() for e in events_db]
        orders = [o.model_dump() for o in orders_db]
        order_items = [oi.model_dump() for oi in order_items_db]

    return products, events, orders, order_items


def build_user_item_matrix(
    products: List[Dict[str, Any]],
    events: List[Dict[str, Any]],
    orders: List[Dict[str, Any]],
    order_items: List[Dict[str, Any]],
) -> Tuple[np.ndarray, List[str], Dict[str, int], List[str], Dict[str, int]]:
    """
    Membangun matriks User-Item (M x N) berdasarkan interaksi:
    - VIEW = 1.0
    - ADD_TO_CART = 3.0
    - PURCHASE = 5.0
    """
    product_ids = [p["id"] for p in products]
    product_idx = {pid: i for i, pid in enumerate(product_ids)}

    # Kumpulkan semua sesi yang berinteraksi atau bertransaksi
    order_to_session = {o["id"]: o["sesi_id"] for o in orders if o.get("sesi_id")}
    event_sessions = {e["sesi_id"] for e in events if e.get("sesi_id")}
    order_sessions = set(order_to_session.values())
    all_sessions = sorted(list(event_sessions | order_sessions))
    user_idx = {uid: i for i, uid in enumerate(all_sessions)}

    n_users = max(len(all_sessions), 1)
    n_products = len(product_ids)
    R = np.zeros((n_users, n_products), dtype=np.float32)

    # Bobot event interaksi
    for e in events:
        u = user_idx.get(e.get("sesi_id"))
        p = product_idx.get(e.get("product_id"))
        if u is not None and p is not None:
            w = 3.0 if str(e.get("jenis")).upper() in ("ADD_TO_CART", "EVENTTYPE.ADD_TO_CART") else 1.0
            R[u, p] += w

    # Bobot pembelian
    for oi in order_items:
        sesi = order_to_session.get(oi.get("order_id"))
        u = user_idx.get(sesi)
        p = product_idx.get(oi.get("product_id"))
        if u is not None and p is not None:
            R[u, p] += 5.0

    return R, product_ids, product_idx, all_sessions, user_idx


def train_cosine_similarity_model(
    products: List[Dict[str, Any]],
    R: np.ndarray,
    product_ids: List[str],
    product_idx: Dict[str, int],
) -> Dict[str, Any]:
    """
    Model 1: Item-Based Cosine Similarity
    Menggunakan TF-IDF pada teks gabungan (category, taste_profile, main_ingredients)
    + matriks interaksi produk. Menghitung cosine similarity antar item.
    """
    logger.info("Training Model 1: Item-Based Cosine Similarity...")
    corpus = []
    for p in products:
        category = p.get("category", "") or ""
        taste = p.get("taste_profile", "") or ""
        ingredients = p.get("main_ingredients", "") or ""
        name = p.get("name", "") or ""
        desc = p.get("description", "") or ""
        text = f"{category} {taste} {ingredients} {name} {desc}".strip()
        corpus.append(text)

    vectorizer = TfidfVectorizer(token_pattern=r"(?u)\b\w+\b")
    tfidf_matrix = vectorizer.fit_transform(corpus)

    # Gabungkan dengan profil interaksi item jika ada interaksi
    if R.size > 0 and np.count_nonzero(R) > 0:
        item_interactions = normalize(csr_matrix(R.T))
        combined_features = hstack([normalize(tfidf_matrix), item_interactions])
    else:
        combined_features = normalize(tfidf_matrix)

    sim_matrix = cosine_similarity(combined_features, combined_features).astype(np.float32)
    logger.info("Cosine Similarity Matrix computed with shape: %s", sim_matrix.shape)

    return {
        "product_ids": product_ids,
        "product_indices": product_idx,
        "matrix": sim_matrix,
    }


def train_svd_model(
    R: np.ndarray,
    product_ids: List[str],
    product_idx: Dict[str, int],
    user_ids: List[str],
    user_idx: Dict[str, int],
    n_components: int = 8,
) -> Dict[str, Any]:
    """
    Model 2: Collaborative TruncatedSVD
    Melakukan dekomposisi TruncatedSVD pada matriks User-Item.
    """
    logger.info("Training Model 2: Collaborative TruncatedSVD...")
    n_users, n_products = R.shape
    max_k = min(n_users - 1, n_products - 1) if n_users > 1 and n_products > 1 else 1
    actual_k = max(1, min(n_components, max_k))

    logger.info(
        "Fitting TruncatedSVD on User-Item matrix shape (%d, %d) with n_components=%d",
        n_users,
        n_products,
        actual_k,
    )
    svd = TruncatedSVD(n_components=actual_k, random_state=42)
    svd.fit(R)
    logger.info(
        "TruncatedSVD fitted. Explained variance ratio sum: %.4f",
        svd.explained_variance_ratio_.sum(),
    )

    return {
        "model": svd,
        "product_ids": product_ids,
        "product_indices": product_idx,
        "user_ids": user_ids,
        "user_indices": user_idx,
        "components": svd.components_.astype(np.float32),
    }


def main():
    parser = argparse.ArgumentParser(description="Train Recommendation Models for Procura")
    parser.add_argument(
        "--dataset",
        type=str,
        default=str(root_dir / "analytics" / "data" / "synthetic_dataset.json"),
        help="Path to synthetic dataset JSON",
    )
    parser.add_argument(
        "--use-db",
        action="store_true",
        help="Force loading training data from database instead of JSON",
    )
    parser.add_argument(
        "--output-dir",
        type=str,
        default=str(backend_dir / "app" / "artifacts"),
        help="Directory to save joblib model artifacts",
    )
    parser.add_argument(
        "--n-components",
        type=int,
        default=8,
        help="Number of components for TruncatedSVD",
    )

    args = parser.parse_args()
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    json_path = Path(args.dataset)
    if args.use_db or not json_path.exists():
        products, events, orders, order_items = load_data_from_db()
    else:
        products, events, orders, order_items = load_data_from_json(json_path)

    if not products:
        logger.error("No products found to train recommendation models! Exiting.")
        sys.exit(1)

    logger.info(
        "Training data loaded: %d products, %d events, %d orders, %d order items",
        len(products),
        len(events),
        len(orders),
        len(order_items),
    )

    # 1. Matriks User-Item
    R, product_ids, product_idx, user_ids, user_idx = build_user_item_matrix(
        products, events, orders, order_items
    )

    # 2. Model 1: Item-Based Cosine Similarity
    cosine_artifact = train_cosine_similarity_model(products, R, product_ids, product_idx)
    cosine_path = output_dir / "cosine_similarity.joblib"
    joblib.dump(cosine_artifact, cosine_path)
    logger.info("Saved Cosine Similarity artifact to %s", cosine_path)

    # 3. Model 2: Collaborative TruncatedSVD
    svd_artifact = train_svd_model(
        R, product_ids, product_idx, user_ids, user_idx, n_components=args.n_components
    )
    svd_path = output_dir / "svd_model.joblib"
    joblib.dump(svd_artifact, svd_path)
    logger.info("Saved TruncatedSVD artifact to %s", svd_path)

    logger.info("Model training completed successfully!")


if __name__ == "__main__":
    main()

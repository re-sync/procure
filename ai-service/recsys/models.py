"""Baseline popularitas dan Model 1 (item-based cosine similarity)."""
from typing import Callable

import numpy as np
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity

from .data import Case

Recommender = Callable[[Case, int], list[str]]


def build_popularity(train_purchases: pd.DataFrame, products: pd.DataFrame) -> dict[str, list[str]]:
    """Urutan produk terlaris per toko, dihitung dari pembelian data latih saja."""
    counts = train_purchases.groupby("product_id").size()
    rank: dict[str, list[str]] = {}
    for store, group in products.groupby("store_id"):
        ids = list(group["id"])
        rank[store] = sorted(ids, key=lambda p: (-int(counts.get(p, 0)), p))
    return rank


def make_popularity_recommender(rank: dict[str, list[str]]) -> Recommender:
    """Rekomendator baseline: k produk terlaris di toko itu, tanpa yang sudah dimiliki."""
    def recommend(case: Case, k: int) -> list[str]:
        owned = set(case["owned"])
        ranked = [p for p in rank[case["store_id"]] if p not in owned]
        return ranked[:k]
    return recommend


def build_item_similarity(matrix: pd.DataFrame) -> np.ndarray:
    """Kemiripan cosine antar produk (kolom matriks), diagonal dinolkan."""
    item_sim = cosine_similarity(matrix.values.T)    # .T: bandingkan produk, bukan sesi
    np.fill_diagonal(item_sim, 0)
    return item_sim


def make_cosine_recommender(
    item_sim: np.ndarray,
    product_ids: list[str],
    products: pd.DataFrame,
    fallback: Recommender,
) -> Recommender:
    """Model 1: skor kandidat = jumlah kemiripan dengan produk di konteks (dibobot)."""
    index = {p: i for i, p in enumerate(product_ids)}
    store_of = dict(zip(products["id"], products["store_id"]))

    def recommend(case: Case, k: int) -> list[str]:
        if not case["context"]:
            return fallback(case, k)                 # konteks kosong -> popularitas
        vector = np.zeros(len(product_ids))
        for pid, weight in case["context"].items():
            vector[index[pid]] = weight
        scores = item_sim @ vector
        owned = set(case["owned"])
        ranked = [
            product_ids[i] for i in np.argsort(-scores, kind="stable")
            if store_of[product_ids[i]] == case["store_id"]
            and product_ids[i] not in owned
        ]
        return ranked[:k]
    return recommend
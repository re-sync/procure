"""Baseline popularitas dan Model 1 (item-based cosine similarity)."""
from typing import Callable

import numpy as np
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.decomposition import TruncatedSVD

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


def build_item_similarity(matrix: pd.DataFrame, n_neighbors: int | None = None) -> np.ndarray:
    """Kemiripan cosine antar produk, diagonal dinolkan.
    n_neighbors: tiap produk hanya menyimpan N tetangga terdekat (None = semua)."""
    item_sim = cosine_similarity(matrix.values.T)
    np.fill_diagonal(item_sim, 0)
    if n_neighbors is not None and n_neighbors < item_sim.shape[0] - 1:
        drop = np.argsort(-item_sim, axis=1, kind="stable")[:, n_neighbors:]
        np.put_along_axis(item_sim, drop, 0, axis=1)   # nolkan semua selain N teratas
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


def build_svd(matrix: pd.DataFrame, n_components: int, random_state: int = 42) -> TruncatedSVD:
    """Latih SVD pada matriks latih saja. Mengembalikan objek SVD yang sudah di-fit."""
    svd = TruncatedSVD(n_components=n_components, random_state=random_state)
    svd.fit(matrix.values)
    return svd


def make_svd_recommender(
    svd: TruncatedSVD,
    product_ids: list[str],
    products: pd.DataFrame,
    fallback: Recommender,
) -> Recommender:
    """Model 2: konteks -> transform (selera sesi) -> inverse_transform (skor tiap produk)."""
    index = {p: i for i, p in enumerate(product_ids)}
    store_of = dict(zip(products["id"], products["store_id"]))

    def recommend(case: Case, k: int) -> list[str]:
        if not case["context"]:
            return fallback(case, k)
        vector = np.zeros((1, len(product_ids)))
        for pid, weight in case["context"].items():
            vector[0, index[pid]] = weight
        scores = svd.inverse_transform(svd.transform(vector))[0]   # hanya transform, tidak fit
        owned = set(case["owned"])
        ranked = [
            product_ids[i] for i in np.argsort(-scores, kind="stable")
            if store_of[product_ids[i]] == case["store_id"]
            and product_ids[i] not in owned
        ]
        return ranked[:k]
    return recommend

def build_cooccurrence(train_purchases: pd.DataFrame, product_ids: list[str]) -> np.ndarray:
    """Matriks P(B|A): dari pesanan yang memuat A, berapa porsi yang juga memuat B.
    Dihitung dari pembelian data latih saja. Hasil [a, b] = P(b | a), diagonal 0."""
    index = {p: i for i, p in enumerate(product_ids)}
    n = len(product_ids)
    pair = np.zeros((n, n))      # jumlah pesanan yang memuat a DAN b
    count = np.zeros(n)          # jumlah pesanan yang memuat a
    for _, grp in train_purchases.groupby("order_id"):
        idx = sorted({index[p] for p in grp["product_id"]})   # satu pesanan, tanpa duplikat
        for a in idx:
            count[a] += 1
            for b in idx:
                if a != b:
                    pair[a, b] += 1
    cond = np.divide(pair, count[:, None], out=np.zeros_like(pair), where=count[:, None] > 0)
    return cond
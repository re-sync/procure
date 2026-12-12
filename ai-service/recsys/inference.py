
"""Inferensi rekomendasi: muat artefak JSON, hitung skor dengan numpy saja."""
import json
from pathlib import Path

import numpy as np

ARTIFACT_PATH = Path(__file__).resolve().parents[1] / "artifacts" / "recsys_artifacts.json"
EVENT_WEIGHTS = {"VIEW": 1, "ADD_TO_CART": 3}   # sama dengan recsys/config.py
PURCHASE_WEIGHT = 5

_STORES = None   # diisi oleh load_artifacts()


def load_artifacts(path=ARTIFACT_PATH):
    """Baca JSON, ubah tiap toko jadi struktur siap pakai. Mengisi _STORES."""
    global _STORES
    with open(path, encoding="utf-8") as f:
        raw = json.load(f)
    stores = {}
    for store_id, d in raw.items():
        ids = d["product_ids"]
        stores[store_id] = {
            "product_ids": ids,
            "index": {p: i for i, p in enumerate(ids)},
            "similarity": np.array(d["similarity"], dtype=float),
            "popularity": d["popularity"],
        }
    _STORES = stores


try:
    load_artifacts()
except (OSError, ValueError, KeyError):
    _STORES = None   # recommend() akan melempar RuntimeError -> 503

def recommend(store_id, k, session_events, purchased_product_ids, exclude_product_ids):
    """Kembalikan (strategy_used, [(product_id, skor), ...]).
    KeyError: store_id tidak dikenal. RuntimeError: artefak belum termuat."""
    if _STORES is None:
        raise RuntimeError("artefak belum termuat")
    store = _STORES[store_id]            # KeyError bila toko tidak dikenal -> 404
    index = store["index"]

    # konteks: bobot per produk, produk tak dikenal diabaikan
    context = {}
    for e in session_events:
        pid = e.get("product_id")
        w = EVENT_WEIGHTS.get(e.get("jenis"))
        if pid in index and w:
            context[pid] = context.get(pid, 0) + w
    for pid in purchased_product_ids:
        if pid in index:
            context[pid] = context.get(pid, 0) + PURCHASE_WEIGHT

    # produk yang tidak boleh muncul
    buang = set(exclude_product_ids) | set(purchased_product_ids)

    if context:
        vector = np.zeros(len(store["product_ids"]))
        for pid, w in context.items():
            vector[index[pid]] = w
        scores = store["similarity"] @ vector
        if scores.max() > 0:
            pids = store["product_ids"]
            rank = {p: i for i, p in enumerate(store["popularity"])}
            # skor tertinggi dulu; seri (termasuk skor 0) diurutkan menurut popularitas
            urut = sorted(range(len(pids)), key=lambda i: (-scores[i], rank.get(pids[i], len(pids))))
            hasil = [(pids[i], float(scores[i])) for i in urut if pids[i] not in buang]
            return "ITEM_BASED_COSINE", hasil[:k]

    # tanpa riwayat (atau semua skor 0): popularitas
    hasil = [(p, 0.0) for p in store["popularity"] if p not in buang]
    return "POPULARITY_FALLBACK", hasil[:k]
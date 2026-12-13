"""Latih artefak rekomendasi untuk semua toko dari procura.db (semua pesanan valid)."""
import sqlite3
import pandas as pd
from recsys import features
from recsys.models import build_item_similarity
import json
from pathlib import Path

DB_PATH = r"..\backend\seed_work.db"


def load_all(db_path):
    """Baca produk aktif, pembelian valid, dan event dari semua toko."""
    con = sqlite3.connect(Path(db_path).resolve().as_uri() + "?mode=ro", uri=True)   # read-only
    try:
        products = pd.read_sql("select id, store_id from products where is_active = 1", con)
        orders = pd.read_sql(
            "select id as order_id, sesi_id from orders where status != 'DITOLAK'", con)
        items = pd.read_sql("select order_id, product_id from order_items", con)
        events = pd.read_sql("select sesi_id, product_id, jenis from event_interaksi", con)
    finally:
        con.close()
    purchases = items.merge(orders, on="order_id")   # buang item dari pesanan DITOLAK
    return products, purchases, events

def train_store(store_products, purchases, events):
    """Latih satu toko: kembalikan (daftar produk, matriks kemiripan)."""
    product_ids = sorted(store_products["id"])
    buys = purchases[purchases["product_id"].isin(product_ids)]
    evs = events[events["product_id"].isin(product_ids)]
    inter = features.build_interactions(buys, evs)
    matrix = features.build_matrix(inter, product_ids)
    sim = build_item_similarity(matrix, n_neighbors=4)
    pop = popularity_order(product_ids, buys)
    return product_ids, matrix, sim, pop


OUT_PATH = Path("artifacts") / "recsys_artifacts.json"


def popularity_order(product_ids, buys):
    """Urutan produk terlaris (jumlah baris pembelian), seri diurutkan dengan ID."""
    counts = buys.groupby("product_id").size()
    return sorted(product_ids, key=lambda p: (-int(counts.get(p, 0)), p))

if __name__ == "__main__":
    import sys
    db_paths = sys.argv[1:] or [DB_PATH] 
    artifacts = {}
    for db_path in db_paths:
        products, purchases, events = load_all(db_path)
        for store_id, grp in products.groupby("store_id"):
            if store_id in artifacts:
                print("PERINGATAN: store_id", store_id[:8], "muncul lagi, dipakai yang terakhir")
            ids, matrix, sim, pop = train_store(grp, purchases, events)
            artifacts[store_id] = {
                "product_ids": ids,
                "similarity": [[round(float(x), 6) for x in row] for row in sim],
                "popularity": pop,
            }
            print(db_path[-30:], "|", store_id[:8], "| produk:", len(ids), "| matriks:", matrix.shape)
    OUT_PATH.parent.mkdir(exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(artifacts, f)
    print("tersimpan:", OUT_PATH, "|", OUT_PATH.stat().st_size, "byte |", len(artifacts), "toko")
"""Evaluasi rekomendasi dengan split waktu dan pelatihan ulang tanpa data uji.

Tidak menimpa artefak .joblib, evaluation_metrics.json, maupun README.
"""
import argparse
import json
import logging
import random
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path

import numpy as np

root_dir = Path(__file__).resolve().parent.parent.parent
backend_dir = root_dir / "backend"
for _p in (root_dir, backend_dir):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from analytics.scripts.evaluate_precision import load_dataset
from analytics.scripts.train_models import (
    build_user_item_matrix,
    train_cosine_similarity_model,
    train_svd_model,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

W_VIEW, W_CART, W_BUY = 1.0, 3.0, 5.0
CART_NAMES = ("ADD_TO_CART", "EVENTTYPE.ADD_TO_CART")


def _ts(v):
    dt = v if isinstance(v, datetime) else datetime.fromisoformat(str(v))
    return dt.replace(tzinfo=None)


def _is_cart(ev):
    return str(ev.get("jenis")).upper() in CART_NAMES


def split_temporal(orders, order_items, events, test_ratio):
    """Pesanan diurutkan menurut waktu; yang paling baru menjadi data uji."""
    orders = sorted((o for o in orders if o.get("sesi_id")), key=lambda o: _ts(o["created_at"]))
    n_test = max(1, int(len(orders) * test_ratio))
    train_orders, test_orders = orders[:-n_test], orders[-n_test:]
    cutoff = _ts(test_orders[0]["created_at"])
    test_sessions = {o["sesi_id"] for o in test_orders}
    train_ids = {o["id"] for o in train_orders}
    train_items = [oi for oi in order_items if oi["order_id"] in train_ids]
    train_events = [
        e for e in events
        if e.get("sesi_id") not in test_sessions and _ts(e["created_at"]) < cutoff
    ]
    return train_orders, train_items, train_events, test_orders, cutoff


def build_test_sessions(test_orders, order_items, events):
    items_by_order = defaultdict(list)
    for oi in order_items:
        items_by_order[oi["order_id"]].append(oi)
    events_by_session = defaultdict(list)
    for e in events:
        events_by_session[e.get("sesi_id")].append(e)

    sessions = []
    for o in test_orders:
        items = items_by_order.get(o["id"], [])
        if not items:
            continue
        target = items[-1]["product_id"]
        prior = [i["product_id"] for i in items[:-1]]
        t = _ts(o["created_at"])
        # konteks: hanya event sebelum pesanan, dan BUKAN event produk target
        context = [
            e for e in events_by_session.get(o["sesi_id"], [])
            if _ts(e["created_at"]) < t and e["product_id"] != target
        ]
        sessions.append(
            {"store_id": o["store_id"], "target": target, "prior": prior, "events": context}
        )
    return sessions


def session_weights(s):
    w = defaultdict(float)
    for e in s["events"]:
        w[e["product_id"]] += W_CART if _is_cart(e) else W_VIEW
    for pid in s["prior"]:
        w[pid] += W_BUY
    return w


def candidate_ids(s, products):
    blocked = set(s["prior"]) | {e["product_id"] for e in s["events"] if _is_cart(e)}
    return [
        p["id"] for p in products
        if p["store_id"] == s["store_id"] and p["id"] not in blocked and p.get("is_active", True)
    ]


def score_models(sessions, products, train_items, train_events, train_orders, n_components):
    # --- latih ulang HANYA dari data latih (tidak menyimpan ke disk) ---
    R, pids, pidx, uids, uidx = build_user_item_matrix(products, train_events, train_orders, train_items)
    cos = train_cosine_similarity_model(products, R, pids, pidx)
    svd = train_svd_model(R, pids, pidx, uids, uidx, n_components=n_components)

    popularity = defaultdict(int)
    for oi in train_items:
        popularity[oi["product_id"]] += oi.get("quantity", 1)

    def by_popularity(s, k):
        c = candidate_ids(s, products)
        c.sort(key=lambda pid: popularity.get(pid, 0), reverse=True)
        return c[:k]

    rng = random.Random(42)

    def by_random(s, k):
        c = candidate_ids(s, products)
        return rng.sample(c, min(k, len(c)))

    def by_cosine(s, k):
        w = session_weights(s)
        if not w:
            return by_popularity(s, k)
        seed = max(w, key=w.get)
        if seed not in cos["product_indices"]:
            return by_popularity(s, k)
        idx = cos["product_indices"]
        row = cos["matrix"][idx[seed]]
        c = candidate_ids(s, products)
        c.sort(key=lambda pid: row[idx[pid]] if pid in idx else -1, reverse=True)
        return c[:k]

    def by_svd(s, k):
        w = session_weights(s)
        idx = svd["product_indices"]
        if not w:
            return by_popularity(s, k)
        vec = np.zeros((1, len(idx)), dtype=np.float32)
        for pid, val in w.items():
            if pid in idx:
                vec[0, idx[pid]] += val
        scores = np.dot(svd["model"].transform(vec), svd["components"])[0]
        c = candidate_ids(s, products)
        c.sort(key=lambda pid: scores[idx[pid]] if pid in idx else -1, reverse=True)
        return c[:k]

    models = {
        "Acak (pembanding peluang)": by_random,
        "Baseline Popularitas": by_popularity,
        "Item-Based Cosine Similarity": by_cosine,
        "Collaborative TruncatedSVD": by_svd,
    }
    results = []
    n = len(sessions)
    for name, fn in models.items():
        hit2 = hit4 = 0
        for s in sessions:
            recs = fn(s, 4)
            hit2 += s["target"] in recs[:2]
            hit4 += s["target"] in recs[:4]
        results.append({
            "model_name": name,
            "n_sesi_uji": n,
            "hit_2": hit2,
            "hit_4": hit4,
            "precision_at_2": round(hit2 / (n * 2), 4),
            "precision_at_4": round(hit4 / (n * 4), 4),
            "hit_rate": round(hit4 / n, 4),
        })
    return results


def main():
    ap = argparse.ArgumentParser(description="Evaluasi rekomendasi: split waktu, tanpa kebocoran")
    ap.add_argument("--dataset", default=str(root_dir / "analytics" / "data" / "synthetic_dataset.json"))
    ap.add_argument("--use-db", action="store_true")
    ap.add_argument("--test-ratio", type=float, default=0.2)
    ap.add_argument("--n-components", type=int, default=8)
    ap.add_argument("--output-json", default=str(root_dir / "analytics" / "data" / "evaluation_temporal.json"))
    a = ap.parse_args()

    products, events, orders, order_items = load_dataset(Path(a.dataset), use_db=a.use_db)
    tr_o, tr_i, tr_e, te_o, cutoff = split_temporal(orders, order_items, events, a.test_ratio)
    sessions = build_test_sessions(te_o, order_items, events)
    logger.info("Latih: %d pesanan, %d event | Uji: %d sesi | batas waktu: %s",
                len(tr_o), len(tr_e), len(sessions), cutoff)

    results = score_models(sessions, products, tr_i, tr_e, tr_o, a.n_components)
    Path(a.output_json).parent.mkdir(parents=True, exist_ok=True)
    with open(a.output_json, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)

    print(f"\n{'Model':<30} | {'P@2':>7} | {'P@4':>7} | {'Hit@4':>7} | hit/n")
    print("-" * 70)
    for r in results:
        print(f"{r['model_name']:<30} | {r['precision_at_2']:>7.2%} | {r['precision_at_4']:>7.2%} | "
              f"{r['hit_rate']:>7.2%} | {r['hit_4']}/{r['n_sesi_uji']}")


if __name__ == "__main__":
    main()
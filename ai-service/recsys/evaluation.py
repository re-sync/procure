"""Evaluator: hit rate@k dan precision@k, metrik dan skema sama untuk semua model."""
import pandas as pd

from .data import Case
from .models import Recommender


def evaluate(cases: list[Case], recommend: Recommender, ks: list[int]) -> dict[int, dict[str, float]]:
    """Hit rate@k dan precision@k satu model. Hit = target ada di k rekomendasi."""
    result: dict[int, dict[str, float]] = {}
    for k in ks:
        hits = sum(case["target"] in recommend(case, k) for case in cases)
        hit_rate = hits / len(cases)
        result[k] = {"n_cases": len(cases), "hits": hits,
                     "hit_rate": round(hit_rate, 4), "precision": round(hit_rate / k, 4)}
    return result


def random_hits(cases: list[Case], products: pd.DataFrame, k: int) -> float:
    """Perkiraan jumlah hit kalau menebak acak: k dibagi jumlah kandidat, dijumlah per soal."""
    n_products = products.groupby("store_id").size().to_dict()
    total = 0.0
    for case in cases:
        n_candidates = n_products[case["store_id"]] - len(case["owned"])
        total += min(k, n_candidates) / n_candidates
    return total


def compare_models(
    cases: list[Case],
    recommenders: dict[str, Recommender],
    products: pd.DataFrame,
    ks: list[int],
    store_names: dict[str, str] | None = None,
) -> pd.DataFrame:
    """Tabel perbandingan: gabungan + per toko, tiap k, semua model + pembanding peluang acak."""
    names = store_names or {}
    scopes = [("Gabungan", cases)]
    for store in sorted({c["store_id"] for c in cases}):
        scopes.append((names.get(store, store[:8]), [c for c in cases if c["store_id"] == store]))

    rows = []
    for scope, scope_cases in scopes:
        n = len(scope_cases)
        for k in ks:
            for model_name, recommend in recommenders.items():
                hits = sum(c["target"] in recommend(c, k) for c in scope_cases)
                rows.append({"cakupan": scope, "k": k, "model": model_name, "n_kasus": n,
                             "hit": hits, "hit_rate": round(hits / n, 4),
                             "precision": round(hits / n / k, 4)})
            expected = random_hits(scope_cases, products, k)
            rows.append({"cakupan": scope, "k": k, "model": "acak (referensi)", "n_kasus": n,
                         "hit": round(expected, 1), "hit_rate": round(expected / n, 4),
                         "precision": round(expected / n / k, 4)})
    return pd.DataFrame(rows)
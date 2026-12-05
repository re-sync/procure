"""Memuat data DS, membersihkan, split waktu, dan membangun kasus uji."""
import json
from pathlib import Path
from typing import Any

import pandas as pd

from . import config

Case = dict[str, Any]


def load_tables(path: Path | str = config.DATA_PATH) -> dict[str, pd.DataFrame]:
    """Baca dataset JSON menjadi satu DataFrame per tabel."""
    with open(path, encoding="utf-8") as f:
        raw = json.load(f)
    return {name: pd.DataFrame(rows) for name, rows in raw.items()}


def clean_orders(orders: pd.DataFrame) -> pd.DataFrame:
    """Ubah waktu ke datetime UTC dan buang pesanan DITOLAK (bukan pembelian nyata)."""
    out = orders.copy()
    out["created_at"] = pd.to_datetime(out["created_at"], utc=True)
    return out[out["status"] != config.EXCLUDED_ORDER_STATUS].copy()


def clean_events(events: pd.DataFrame) -> pd.DataFrame:
    """Ubah waktu ke datetime UTC dan pastikan semua jenis event dikenal."""
    out = events.copy()
    out["created_at"] = pd.to_datetime(out["created_at"], utc=True)
    unknown = set(out["jenis"]) - set(config.EVENT_WEIGHTS)
    if unknown:
        raise ValueError(f"jenis event tidak dikenal: {unknown}")
    return out


def build_purchases(order_items: pd.DataFrame, orders_clean: pd.DataFrame) -> pd.DataFrame:
    """Gabungkan item pesanan dengan info pesanannya (toko, sesi, waktu)."""
    keep = orders_clean[["id", "store_id", "sesi_id", "created_at"]]
    return order_items.merge(
        keep.rename(columns={"id": "order_id"}), on="order_id", how="inner"
    )


def find_cutoff(orders_clean: pd.DataFrame, test_ratio: float = config.TEST_RATIO) -> pd.Timestamp:
    """Waktu pesanan uji tertua: semua yang lebih awal boleh melatih."""
    ordered = orders_clean.sort_values("created_at")
    n_test = round(len(ordered) * test_ratio)
    if n_test < 1:
        raise ValueError("test_ratio terlalu kecil: tidak ada pesanan uji")
    return ordered.iloc[-n_test:]["created_at"].min()


def split_by_time(
    purchases: pd.DataFrame, events: pd.DataFrame, cutoff: pd.Timestamp
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Pisahkan pembelian latih/uji dan event latih. Event sesi uji tidak boleh melatih."""
    train_p = purchases[purchases["created_at"] < cutoff].copy()
    test_p = purchases[purchases["created_at"] >= cutoff].copy()
    test_sesi = set(test_p["sesi_id"])
    train_e = events[
        (events["created_at"] < cutoff) & (~events["sesi_id"].isin(test_sesi))
    ].copy()
    return train_p, test_p, train_e


def check_no_leakage(
    train_p: pd.DataFrame, train_e: pd.DataFrame, test_p: pd.DataFrame, cutoff: pd.Timestamp
) -> None:
    """Alarm kebocoran: berhenti dengan error kalau data uji menyusup ke data latih."""
    test_sesi = set(test_p["sesi_id"])
    if train_p["created_at"].max() >= cutoff:
        raise ValueError("kebocoran: ada pembelian latih pada/sesudah cutoff")
    if train_e["created_at"].max() >= cutoff:
        raise ValueError("kebocoran: ada event latih pada/sesudah cutoff")
    if set(train_p["sesi_id"]) & test_sesi:
        raise ValueError("kebocoran: sesi uji ikut di pembelian latih")
    if train_e["sesi_id"].isin(test_sesi).any():
        raise ValueError("kebocoran: event sesi uji ikut di data latih")


def build_test_cases(
    test_purchases: pd.DataFrame,
    all_events: pd.DataFrame,
    event_weights: dict[str, int] = config.EVENT_WEIGHTS,
    purchase_weight: int = config.PURCHASE_WEIGHT,
) -> list[Case]:
    """Tiap item pesanan uji jadi satu soal (leave-one-item-out)."""
    cases: list[Case] = []
    for _, grp in test_purchases.groupby("order_id"):
        sesi = grp["sesi_id"].iloc[0]
        store = grp["store_id"].iloc[0]
        order_time = grp["created_at"].iloc[0]
        sesi_events = all_events[
            (all_events["sesi_id"] == sesi) & (all_events["created_at"] < order_time)
        ]
        for target in grp["product_id"]:
            context: dict[str, int] = {}
            for pid in grp["product_id"]:                # item lain di pesanan ini
                if pid != target:
                    context[pid] = context.get(pid, 0) + purchase_weight
            for _, ev in sesi_events.iterrows():         # event sesi ini
                if ev["product_id"] != target:           # event target DIBUANG
                    w = event_weights[ev["jenis"]]
                    context[ev["product_id"]] = context.get(ev["product_id"], 0) + w
            cases.append({
                "sesi_id": sesi, "store_id": store, "target": target,
                "context": context,
                "owned": [p for p in grp["product_id"] if p != target],
            })
    return cases


def prepare_data(path: Path | str = config.DATA_PATH) -> dict[str, Any]:
    """Jalankan seluruh preprocessing dan kembalikan semua bagian yang dibutuhkan model."""
    tables = load_tables(path)
    orders_clean = clean_orders(tables["orders"])
    events = clean_events(tables["events"])
    purchases = build_purchases(tables["order_items"], orders_clean)
    cutoff = find_cutoff(orders_clean)
    train_p, test_p, train_e = split_by_time(purchases, events, cutoff)
    check_no_leakage(train_p, train_e, test_p, cutoff)
    return {
        "products": tables["products"],
        "stores": tables["stores"], 
        "cutoff": cutoff,
        "train_purchases": train_p,
        "test_purchases": test_p,
        "train_events": train_e,
        "events": events,
        "cases": build_test_cases(test_p, events),
    }
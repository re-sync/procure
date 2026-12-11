"""Tes alarm kebocoran data dan pembuatan kasus uji, memakai data mini buatan sendiri."""
import pandas as pd
import pytest

from recsys import data


@pytest.fixture
def tiny():
    """4 pesanan satu toko. o3 DITOLAK. Pesanan uji = o4 (terbaru, 2 item)."""
    orders = pd.DataFrame({
        "id": ["o1", "o2", "o3", "o4"],
        "store_id": ["s1"] * 4,
        "sesi_id": ["a", "b", "c", "d"],
        "status": ["SELESAI", "SELESAI", "DITOLAK", "SELESAI"],
        "created_at": ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-10"],
    })
    items = pd.DataFrame({
        "order_id": ["o1", "o2", "o3", "o4", "o4"],
        "product_id": ["p1", "p2", "p3", "p1", "p2"],
    })
    events = pd.DataFrame({
        "sesi_id": ["a", "d", "d", "d", "b"],
        "product_id": ["p2", "p1", "p3", "p2", "p1"],
        "jenis": ["VIEW", "ADD_TO_CART", "VIEW", "VIEW", "VIEW"],
        "created_at": ["2026-10-30", "2026-11-09", "2026-11-09", "2026-11-09", "2026-11-01"],
    })
    orders_clean = data.clean_orders(orders)
    events_clean = data.clean_events(events)
    purchases = data.build_purchases(items, orders_clean)
    cutoff = data.find_cutoff(orders_clean)
    return orders_clean, events_clean, purchases, cutoff


def test_rejected_orders_are_removed(tiny):
    orders_clean, _, _, _ = tiny
    assert "o3" not in set(orders_clean["id"])
    assert len(orders_clean) == 3


def test_cutoff_is_oldest_test_order(tiny):
    _, _, _, cutoff = tiny
    assert cutoff == pd.Timestamp("2026-11-10", tz="UTC")


def test_split_has_no_leakage(tiny):
    _, events, purchases, cutoff = tiny
    train_p, test_p, train_e = data.split_by_time(purchases, events, cutoff)
    assert set(train_p["order_id"]) == {"o1", "o2"}
    assert set(test_p["order_id"]) == {"o4"}
    data.check_no_leakage(train_p, train_e, test_p, cutoff)   # tidak boleh error


def test_events_of_test_session_are_not_used_for_training(tiny):
    """Sesi d dilihat sebelum cutoff, tapi pesanannya sesudah cutoff -> eventnya dibuang."""
    _, events, purchases, cutoff = tiny
    _, _, train_e = data.split_by_time(purchases, events, cutoff)
    assert set(train_e["sesi_id"]) == {"a", "b"}


def test_leakage_alarm_raises(tiny):
    _, events, purchases, cutoff = tiny
    train_p, test_p, train_e = data.split_by_time(purchases, events, cutoff)
    with pytest.raises(ValueError):
        data.check_no_leakage(pd.concat([train_p, test_p]), train_e, test_p, cutoff)


def test_unknown_event_type_raises():
    bad = pd.DataFrame({"sesi_id": ["a"], "product_id": ["p1"],
                        "jenis": ["BUY"], "created_at": ["2026-11-01"]})
    with pytest.raises(ValueError):
        data.clean_events(bad)


def test_cases_drop_events_of_the_target_product(tiny):
    _, events, purchases, cutoff = tiny
    _, test_p, _ = data.split_by_time(purchases, events, cutoff)
    cases = {c["target"]: c for c in data.build_test_cases(test_p, events)}

    assert set(cases) == {"p1", "p2"}                       # 2 item -> 2 soal
    # target p1: konteks = p2 (dibeli 5 + dilihat 1), p3 (dilihat 1); p1 tidak ada
    assert cases["p1"]["context"] == {"p2": 6, "p3": 1}
    assert cases["p1"]["owned"] == ["p2"]
    # target p2: konteks = p1 (dibeli 5 + keranjang 3), p3 (dilihat 1); p2 tidak ada
    assert cases["p2"]["context"] == {"p1": 8, "p3": 1}
    assert cases["p2"]["owned"] == ["p1"]
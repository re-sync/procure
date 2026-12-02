import json
import uuid
from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.common.security import create_access_token
from app.models.entities import Order, OrderItem, Product, Store, User
from app.models.enums import OrderStatus, UserRole

# Analitik menghitung hari dan blok waktu dalam WIB (UTC+7); database menyimpan UTC.
WIB = timezone(timedelta(hours=7))


@pytest.fixture(name="deepdive_setup")
def deepdive_setup_fixture(session: Session) -> dict:
    # 1. Toko Utama (Seller A)
    user_a = User(
        email="seller_deepdive_a@procura.test",
        password_hash="hashed_pw_test",
        full_name="Seller Deepdive A",
        phone="081234567801",
        role=UserRole.SELLER,
    )
    session.add(user_a)
    session.commit()
    session.refresh(user_a)

    store_a = Store(
        user_id=user_a.id,
        name="Kedai Pizza Gaza",
        slug="kedai-pizza-gaza",
        phone="081234567801",
        address="Jl. Malioboro No. 12, Yogyakarta",
    )
    session.add(store_a)
    session.commit()
    session.refresh(store_a)

    prod1 = Product(
        store_id=store_a.id,
        name="Pizza Rendang Spesial",
        description="Pizza lezat",
        price=60000,
        stock=50,
        category="Pizza",
        is_active=True,
    )
    prod2 = Product(
        store_id=store_a.id,
        name="Es Lemon Tea Segar",
        description="Minuman segar",
        price=15000,
        stock=100,
        category="Minuman",
        is_active=True,
    )
    prod3 = Product(
        store_id=store_a.id,
        name="Garlic Bread Mozzarella",
        description="Roti bawang renyah",
        price=25000,
        stock=40,
        category="Snack",
        is_active=True,
    )
    session.add(prod1)
    session.add(prod2)
    session.add(prod3)
    session.commit()
    session.refresh(prod1)
    session.refresh(prod2)
    session.refresh(prod3)

    # 2. Toko Kompetitor (Seller B) untuk uji isolasi toko
    user_b = User(
        email="seller_deepdive_b@procura.test",
        password_hash="hashed_pw_test",
        full_name="Seller Deepdive B",
        phone="081234567802",
        role=UserRole.SELLER,
    )
    session.add(user_b)
    session.commit()
    session.refresh(user_b)

    store_b = Store(
        user_id=user_b.id,
        name="Warung Kopi B",
        slug="warung-kopi-b",
        phone="081234567802",
        address="Jl. Kaliurang KM 5, Sleman",
    )
    session.add(store_b)
    session.commit()
    session.refresh(store_b)

    prod_b = Product(
        store_id=store_b.id,
        name="Kopi Tubruk Manis",
        description="Kopi hitam",
        price=10000,
        stock=50,
        category="Minuman",
        is_active=True,
    )
    session.add(prod_b)
    session.commit()
    session.refresh(prod_b)

    token_a = create_access_token({
        "sub": user_a.id,
        "store_id": store_a.id,
        "role": user_a.role.value,
    })

    token_b = create_access_token({
        "sub": user_b.id,
        "store_id": store_b.id,
        "role": user_b.role.value,
    })

    return {
        "store_a": store_a,
        "store_b": store_b,
        "prod1": prod1,
        "prod2": prod2,
        "prod3": prod3,
        "prod_b": prod_b,
        "token_a": token_a,
        "token_b": token_b,
    }


def test_deep_dive_requires_auth(client: TestClient):
    """Memastikan endpoint /api/v1/analytics/seller/deep-dive membutuhkan token seller."""
    response = client.get("/api/v1/analytics/seller/deep-dive")
    assert response.status_code == 401


def test_deep_dive_empty_store(client: TestClient, deepdive_setup: dict):
    """Seller tanpa pesanan mengembalikan default matriks heatmap kosong dan rekomendasi valid."""
    headers = {"Authorization": f"Bearer {deepdive_setup['token_b']}"}
    response = client.get("/api/v1/analytics/seller/deep-dive", headers=headers)
    assert response.status_code == 200

    data = response.json()
    assert data["store_id"] == deepdive_setup["store_b"].id
    assert isinstance(data["heatmap"], list)
    # 7 hari x 5 time slots = 35 sel
    assert len(data["heatmap"]) == 35
    assert all(cell["order_count"] == 0 for cell in data["heatmap"])
    assert data["basket_cooccurrence"] == []
    assert isinstance(data["recommendation_metrics"], list)


def test_deep_dive_cooccurrence_and_heatmap_isolation(
    client: TestClient, session: Session, deepdive_setup: dict
):
    """
    Menguji:
    1. Perhitungan Market Basket Co-occurrence (prod1 & prod2 dibeli bersamaan).
    2. Isolasi toko (pesanan store B tidak bocor ke store A).
    3. Pesanan berstatus DITOLAK diabaikan.
    4. Heatmap menghitung hari dan time slot dengan tepat.
    """
    store_a = deepdive_setup["store_a"]
    store_b = deepdive_setup["store_b"]
    p1 = deepdive_setup["prod1"]
    p2 = deepdive_setup["prod2"]
    p3 = deepdive_setup["prod3"]
    pb = deepdive_setup["prod_b"]

    # Order 1 (Store A): Senin 08:30 WIB (Pagi) -> SELESAI, belanja p1 + p2
    # Disimpan sebagai UTC (Senin 01:30 UTC) seperti aplikasi; 2026-11-16 adalah Senin
    dt_monday_pagi = datetime(2026, 11, 16, 8, 30, tzinfo=WIB).astimezone(timezone.utc)
    order1 = Order(
        store_id=store_a.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Budi",
        customer_phone="081111111111",
        customer_address="Jl. Test 1",
        total_amount=75000,
        status=OrderStatus.SELESAI,
        created_at=dt_monday_pagi,
    )
    session.add(order1)
    session.commit()
    session.refresh(order1)

    oi1_a = OrderItem(order_id=order1.id, product_id=p1.id, product_name=p1.name, price_at_purchase=60000, quantity=1, subtotal=60000)
    oi1_b = OrderItem(order_id=order1.id, product_id=p2.id, product_name=p2.name, price_at_purchase=15000, quantity=1, subtotal=15000)
    session.add(oi1_a)
    session.add(oi1_b)

    # Order 2 (Store A): Senin 19:45 WIB (Malam) -> DIKONFIRMASI, belanja p1 + p2 + p3
    dt_monday_malam = datetime(2026, 11, 16, 19, 45, tzinfo=WIB).astimezone(timezone.utc)
    order2 = Order(
        store_id=store_a.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Siti",
        customer_phone="081222222222",
        customer_address="Jl. Test 2",
        total_amount=100000,
        status=OrderStatus.DIKONFIRMASI,
        created_at=dt_monday_malam,
    )
    session.add(order2)
    session.commit()
    session.refresh(order2)

    oi2_a = OrderItem(order_id=order2.id, product_id=p1.id, product_name=p1.name, price_at_purchase=60000, quantity=1, subtotal=60000)
    oi2_b = OrderItem(order_id=order2.id, product_id=p2.id, product_name=p2.name, price_at_purchase=15000, quantity=1, subtotal=15000)
    oi2_c = OrderItem(order_id=order2.id, product_id=p3.id, product_name=p3.name, price_at_purchase=25000, quantity=1, subtotal=25000)
    session.add(oi2_a)
    session.add(oi2_b)
    session.add(oi2_c)

    # Order 3 (Store A): DITOLAK -> belanja p1 + p3, harus DIABAIKAN
    order3_ditolak = Order(
        store_id=store_a.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Ditolak",
        customer_phone="081333333333",
        customer_address="Jl. Test 3",
        total_amount=85000,
        status=OrderStatus.DITOLAK,
        created_at=dt_monday_pagi,
    )
    session.add(order3_ditolak)
    session.commit()
    session.refresh(order3_ditolak)
    session.add(OrderItem(order_id=order3_ditolak.id, product_id=p1.id, product_name=p1.name, price_at_purchase=60000, quantity=1, subtotal=60000))
    session.add(OrderItem(order_id=order3_ditolak.id, product_id=p3.id, product_name=p3.name, price_at_purchase=25000, quantity=1, subtotal=25000))

    # Order 4 (Store B): Toko lain belanja pb + p1 (tidak boleh masuk store A)
    order4_b = Order(
        store_id=store_b.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Pelanggan B",
        customer_phone="081444444444",
        customer_address="Jl. Toko B",
        total_amount=70000,
        status=OrderStatus.SELESAI,
        created_at=dt_monday_pagi,
    )
    session.add(order4_b)
    session.commit()
    session.refresh(order4_b)
    session.add(OrderItem(order_id=order4_b.id, product_id=pb.id, product_name=pb.name, price_at_purchase=10000, quantity=1, subtotal=10000))
    session.add(OrderItem(order_id=order4_b.id, product_id=p1.id, product_name=p1.name, price_at_purchase=60000, quantity=1, subtotal=60000))

    session.commit()

    # Panggil API Deep-Dive untuk Store A
    headers = {"Authorization": f"Bearer {deepdive_setup['token_a']}"}
    response = client.get("/api/v1/analytics/seller/deep-dive", headers=headers)
    assert response.status_code == 200

    data = response.json()
    assert data["store_id"] == store_a.id

    # 1. Verifikasi Market Basket Co-occurrence
    cooccur = data["basket_cooccurrence"]
    assert len(cooccur) >= 1

    # Pasangan p1 dan p2 muncul di order 1 dan order 2 -> pair_count harus 2
    pair_p1_p2 = next(
        (item for item in cooccur if (
            (item["product_a_id"] == p1.id and item["product_b_id"] == p2.id) or
            (item["product_a_id"] == p2.id and item["product_b_id"] == p1.id)
        )),
        None,
    )
    assert pair_p1_p2 is not None
    assert pair_p1_p2["pair_count"] == 2
    # Di bawah ambang 3x: belum disarankan sebagai paket combo
    assert pair_p1_p2["meets_combo_threshold"] is False
    assert "Bukti lemah" in pair_p1_p2["bundle_suggestion"]
    assert "Paket Combo" not in pair_p1_p2["bundle_suggestion"]

    # Pasangan p1 dan p3 hanya muncul di order 2 (karena order 3 DITOLAK) -> pair_count harus 1
    pair_p1_p3 = next(
        (item for item in cooccur if (
            (item["product_a_id"] == p1.id and item["product_b_id"] == p3.id) or
            (item["product_a_id"] == p3.id and item["product_b_id"] == p1.id)
        )),
        None,
    )
    assert pair_p1_p3 is not None
    assert pair_p1_p3["pair_count"] == 1

    # Produk Store B (pb) TIDAK boleh ada dalam cooccurrence Store A
    assert not any(item["product_a_id"] == pb.id or item["product_b_id"] == pb.id for item in cooccur)

    # 2. Verifikasi Heatmap
    heatmap = data["heatmap"]
    senin_pagi = next((c for c in heatmap if c["day_of_week"] == "Senin" and c["time_slot"] == "Pagi"), None)
    senin_malam = next((c for c in heatmap if c["day_of_week"] == "Senin" and c["time_slot"] == "Malam"), None)
    selasa_pagi = next((c for c in heatmap if c["day_of_week"] == "Selasa" and c["time_slot"] == "Pagi"), None)

    assert senin_pagi is not None
    assert senin_pagi["order_count"] == 1  # order 1 valid, order 3 ditolak diabaikan
    assert senin_malam is not None
    assert senin_malam["order_count"] == 1  # order 2 valid
    assert selasa_pagi is not None
    assert selasa_pagi["order_count"] == 0

    # 3. Verifikasi Recommendation Metrics (isi bergantung file evaluasi; diuji terpisah di bawah)
    for m in data["recommendation_metrics"]:
        assert 0.0 <= m["precision_at_2"] <= 1.0
        assert 0.0 <= m["precision_at_4"] <= 1.0
        assert 0.0 <= m["hit_rate"] <= 1.0


def test_recommendation_metrics_dibaca_dari_file_evaluasi(
    client: TestClient, deepdive_setup: dict, tmp_path, monkeypatch
):
    """Metrik diambil apa adanya dari file evaluasi, termasuk jumlah sesi uji."""
    from app.modules.analytics import service

    eval_file = tmp_path / "evaluation_temporal.json"
    eval_file.write_text(
        json.dumps(
            [
                {
                    "model_name": "Baseline Popularitas",
                    "n_sesi_uji": 60,
                    "hit_2": 4,
                    "hit_4": 8,
                    "precision_at_2": 0.0333,
                    "precision_at_4": 0.0333,
                    "hit_rate": 0.1333,
                }
            ]
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr(service, "EVALUATION_METRICS_PATH", eval_file)

    headers = {"Authorization": f"Bearer {deepdive_setup['token_a']}"}
    data = client.get("/api/v1/analytics/seller/deep-dive", headers=headers).json()

    assert data["recommendation_metrics"] == [
        {
            "model_name": "Baseline Popularitas",
            "precision_at_2": 0.0333,
            "precision_at_4": 0.0333,
            "hit_rate": 0.1333,
            "n_sesi_uji": 60,
        }
    ]


def test_recommendation_metrics_kosong_tanpa_file_evaluasi(
    client: TestClient, deepdive_setup: dict, tmp_path, monkeypatch
):
    """Tanpa file evaluasi, metrik kosong: tidak ada angka cadangan lama (Hit Rate 59,33%)."""
    from app.modules.analytics import service

    monkeypatch.setattr(service, "EVALUATION_METRICS_PATH", tmp_path / "tidak_ada.json")

    headers = {"Authorization": f"Bearer {deepdive_setup['token_a']}"}
    data = client.get("/api/v1/analytics/seller/deep-dive", headers=headers).json()

    assert data["recommendation_metrics"] == []


def test_recommendation_metrics_kosong_bila_file_rusak(tmp_path):
    """File evaluasi yang bukan JSON valid tidak membuat endpoint gagal."""
    from app.modules.analytics.service import load_recommendation_metrics

    rusak = tmp_path / "evaluation_temporal.json"
    rusak.write_text("{bukan json", encoding="utf-8")

    assert load_recommendation_metrics(rusak) == []


def test_recommendation_metrics_terbaca_dengan_bom(tmp_path):
    """File evaluasi yang disimpan dengan BOM (umum di editor Windows) tetap terbaca."""
    from app.modules.analytics.service import load_recommendation_metrics

    dengan_bom = tmp_path / "evaluation_temporal.json"
    dengan_bom.write_text(
        json.dumps(
            [{"model_name": "Acak", "precision_at_2": 0.0083, "precision_at_4": 0.0083, "hit_rate": 0.0333}]
        ),
        encoding="utf-8-sig",
    )

    metrics = load_recommendation_metrics(dengan_bom)
    assert [m.model_name for m in metrics] == ["Acak"]


def test_deep_dive_days_filter(
    client: TestClient, session: Session, deepdive_setup: dict
):
    from datetime import timedelta

    store_a = deepdive_setup["store_a"]
    p1 = deepdive_setup["prod1"]
    p2 = deepdive_setup["prod2"]
    now = datetime.now(timezone.utc)

    old_order = Order(
        store_id=store_a.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Lama",
        customer_phone="081111111119",
        customer_address="Jl. Lama",
        total_amount=50000,
        status=OrderStatus.SELESAI,
        created_at=now - timedelta(days=45),
    )
    session.add(old_order)
    session.commit()
    session.refresh(old_order)

    session.add(OrderItem(order_id=old_order.id, product_id=p1.id, product_name=p1.name, price_at_purchase=25000, quantity=1, subtotal=25000))
    session.add(OrderItem(order_id=old_order.id, product_id=p2.id, product_name=p2.name, price_at_purchase=25000, quantity=1, subtotal=25000))
    session.commit()

    headers = {"Authorization": f"Bearer {deepdive_setup['token_a']}"}

    res_7 = client.get("/api/v1/analytics/seller/deep-dive?days=7", headers=headers)
    assert res_7.status_code == 200
    assert res_7.json()["basket_cooccurrence"] == []
    assert sum(c["order_count"] for c in res_7.json()["heatmap"]) == 0

    res_90 = client.get("/api/v1/analytics/seller/deep-dive?days=90", headers=headers)
    assert res_90.status_code == 200
    assert len(res_90.json()["basket_cooccurrence"]) == 1
    assert sum(c["order_count"] for c in res_90.json()["heatmap"]) == 1

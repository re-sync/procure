import uuid
from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.common.security import create_access_token
from app.models.entities import EventInteraksi, Order, OrderItem, Product, Store, User
from app.models.enums import EventType, OrderStatus, UserRole

# Analitik menghitung jam dan tanggal dalam WIB (UTC+7); database menyimpan UTC.
WIB = timezone(timedelta(hours=7))


@pytest.fixture(name="seller_store_setup")
def seller_store_setup_fixture(session: Session) -> dict:
    user = User(
        email="analytics_seller@procura.test",
        password_hash="hashed_pw_test",
        full_name="Analytics Seller",
        phone="081234567891",
        role=UserRole.SELLER,
    )
    session.add(user)
    session.commit()
    session.refresh(user)

    store = Store(
        user_id=user.id,
        name="Kedai Pizza Gaza",
        slug="kedai-pizza-gaza",
        phone="081234567891",
        address="Jl. Malioboro No. 12, Yogyakarta",
    )
    session.add(store)
    session.commit()
    session.refresh(store)

    prod1 = Product(
        store_id=store.id,
        name="Pizza Rendang Spesial",
        description="Pizza daging rendang autentik",
        price=60000,
        stock=50,
        category="Pizza",
        is_active=True,
    )
    prod2 = Product(
        store_id=store.id,
        name="Pizza Keju Mozzarella",
        description="Double cheese melted",
        price=45000,
        stock=30,
        category="Pizza",
        is_active=True,
    )
    session.add(prod1)
    session.add(prod2)
    session.commit()
    session.refresh(prod1)
    session.refresh(prod2)

    token = create_access_token({
        "sub": user.id,
        "store_id": store.id,
        "role": user.role.value,
    })

    return {
        "user": user,
        "store": store,
        "prod1": prod1,
        "prod2": prod2,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}"},
    }


@pytest.fixture(name="other_seller_store")
def other_seller_store_fixture(session: Session) -> dict:
    user2 = User(
        email="other_seller_analytics@procura.test",
        password_hash="hashed_pw_other",
        full_name="Other Seller Analytics",
        phone="089888888888",
        role=UserRole.SELLER,
    )
    session.add(user2)
    session.commit()
    session.refresh(user2)

    store2 = Store(
        user_id=user2.id,
        name="Kedai Kopi Sebelah",
        slug="kedai-kopi-sebelah",
        phone="089888888888",
        address="Jl. Kaliurang KM 5",
    )
    session.add(store2)
    session.commit()
    session.refresh(store2)

    token2 = create_access_token({
        "sub": user2.id,
        "store_id": store2.id,
        "role": user2.role.value,
    })

    return {
        "user": user2,
        "store": store2,
        "token": token2,
        "headers": {"Authorization": f"Bearer {token2}"},
    }


def test_seller_summary_requires_authentication(client: TestClient):
    response = client.get("/api/v1/analytics/seller/summary")
    assert response.status_code == 401


def test_seller_summary_empty_store(client: TestClient, seller_store_setup: dict):
    headers = seller_store_setup["headers"]
    response = client.get("/api/v1/analytics/seller/summary", headers=headers)
    assert response.status_code == 200

    data = response.json()
    assert data["total_revenue"] == 0
    assert data["total_orders"] == 0
    assert data["pending_orders"] == 0
    assert data["completed_orders"] == 0
    assert data["rejection_rate"] == 0.0
    assert data["top_selling_product"] is None
    assert len(data["busy_hours_distribution"]) == 24
    assert len(data["sales_trend_7d"]) == 7
    assert "Belum ada pesanan masuk" in data["actionable_insight"]
    assert "Data belum tersedia" in data["actionable_insight"]


def test_seller_summary_revenue_excludes_rejected_orders(
    client: TestClient, session: Session, seller_store_setup: dict
):
    store = seller_store_setup["store"]
    prod1 = seller_store_setup["prod1"]

    now = datetime.now(timezone.utc)

    # 1. Pesanan selesai: Rp 120.000
    order_completed = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Budi",
        customer_phone="08111111111",
        customer_address="Jl. Mawar 1",
        total_amount=120000,
        status=OrderStatus.SELESAI,
        created_at=now,
    )
    session.add(order_completed)
    session.commit()
    session.refresh(order_completed)

    item1 = OrderItem(
        order_id=order_completed.id,
        product_id=prod1.id,
        product_name=prod1.name,
        price_at_purchase=60000,
        quantity=2,
        subtotal=120000,
    )
    session.add(item1)

    # 2. Pesanan menunggu konfirmasi: Rp 60.000
    order_pending = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Siti",
        customer_phone="08222222222",
        customer_address="Jl. Melati 2",
        total_amount=60000,
        status=OrderStatus.MENUNGGU_KONFIRMASI,
        created_at=now,
    )
    session.add(order_pending)
    session.commit()
    session.refresh(order_pending)

    item2 = OrderItem(
        order_id=order_pending.id,
        product_id=prod1.id,
        product_name=prod1.name,
        price_at_purchase=60000,
        quantity=1,
        subtotal=60000,
    )
    session.add(item2)

    # 3. Pesanan ditolak: Rp 180.000 (tidak boleh masuk omzet!)
    order_rejected = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Joko",
        customer_phone="08333333333",
        customer_address="Jl. Kenanga 3",
        total_amount=180000,
        status=OrderStatus.DITOLAK,
        created_at=now,
    )
    session.add(order_rejected)
    session.commit()
    session.refresh(order_rejected)

    item3 = OrderItem(
        order_id=order_rejected.id,
        product_id=prod1.id,
        product_name=prod1.name,
        price_at_purchase=60000,
        quantity=3,
        subtotal=180000,
    )
    session.add(item3)
    session.commit()

    headers = seller_store_setup["headers"]
    response = client.get("/api/v1/analytics/seller/summary", headers=headers)
    assert response.status_code == 200

    data = response.json()
    assert data["total_orders"] == 3
    # Omzet hanya pesanan SELESAI = 120.000; pesanan MENUNGGU 60.000 dan DITOLAK 180.000 tidak dihitung
    assert data["total_revenue"] == 120000
    assert data["pending_orders"] == 1
    assert data["completed_orders"] == 1
    # 1 dari 3 ditolak = 33.3%
    assert data["rejection_rate"] == 33.3
    assert data["top_selling_product"] == prod1.name


def test_seller_summary_top_selling_product_excludes_rejected(
    client: TestClient, session: Session, seller_store_setup: dict
):
    store = seller_store_setup["store"]
    prod1 = seller_store_setup["prod1"]  # Rendang
    prod2 = seller_store_setup["prod2"]  # Keju

    now = datetime.now(timezone.utc)

    # Order valid 1: beli prod2 (Keju) qty 5
    order1 = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Ali",
        customer_phone="08111111111",
        customer_address="Alamat 1",
        total_amount=225000,
        status=OrderStatus.SELESAI,
        created_at=now,
    )
    session.add(order1)
    session.commit()
    session.refresh(order1)
    session.add(
        OrderItem(
            order_id=order1.id,
            product_id=prod2.id,
            product_name=prod2.name,
            price_at_purchase=45000,
            quantity=5,
            subtotal=225000,
        )
    )

    # Order valid 2: beli prod1 (Rendang) qty 2
    order2 = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Bambang",
        customer_phone="08222222222",
        customer_address="Alamat 2",
        total_amount=120000,
        status=OrderStatus.DIKONFIRMASI,
        created_at=now,
    )
    session.add(order2)
    session.commit()
    session.refresh(order2)
    session.add(
        OrderItem(
            order_id=order2.id,
            product_id=prod1.id,
            product_name=prod1.name,
            price_at_purchase=60000,
            quantity=2,
            subtotal=120000,
        )
    )

    # Order DITOLAK: beli prod1 (Rendang) qty 20 (harus diabaikan dari penentuan menu terlaris)
    order_rejected = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Fulan",
        customer_phone="08333333333",
        customer_address="Alamat 3",
        total_amount=1200000,
        status=OrderStatus.DITOLAK,
        created_at=now,
    )
    session.add(order_rejected)
    session.commit()
    session.refresh(order_rejected)
    session.add(
        OrderItem(
            order_id=order_rejected.id,
            product_id=prod1.id,
            product_name=prod1.name,
            price_at_purchase=60000,
            quantity=20,
            subtotal=1200000,
        )
    )
    session.commit()

    headers = seller_store_setup["headers"]
    response = client.get("/api/v1/analytics/seller/summary", headers=headers)
    assert response.status_code == 200

    data = response.json()
    # Keju harus menang (5 vs 2 karena 20 dari order ditolak diabaikan)
    assert data["top_selling_product"] == prod2.name


def test_seller_summary_multi_tenant_isolation(
    client: TestClient, session: Session, seller_store_setup: dict, other_seller_store: dict
):
    store_a = seller_store_setup["store"]
    store_b = other_seller_store["store"]
    now = datetime.now(timezone.utc)

    # Order untuk Store A
    order_a = Order(
        store_id=store_a.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Customer A",
        customer_phone="08111111111",
        customer_address="Alamat A",
        total_amount=100000,
        status=OrderStatus.SELESAI,
        created_at=now,
    )
    session.add(order_a)

    # Order untuk Store B
    order_b = Order(
        store_id=store_b.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Customer B",
        customer_phone="08222222222",
        customer_address="Alamat B",
        total_amount=500000,
        status=OrderStatus.SELESAI,
        created_at=now,
    )
    session.add(order_b)
    session.commit()

    # Request as Seller A
    res_a = client.get("/api/v1/analytics/seller/summary", headers=seller_store_setup["headers"])
    assert res_a.status_code == 200
    data_a = res_a.json()
    assert data_a["total_orders"] == 1
    assert data_a["total_revenue"] == 100000

    # Request as Seller B
    res_b = client.get("/api/v1/analytics/seller/summary", headers=other_seller_store["headers"])
    assert res_b.status_code == 200
    data_b = res_b.json()
    assert data_b["total_orders"] == 1
    assert data_b["total_revenue"] == 500000


def test_seller_summary_busy_hours_and_sales_trend(
    client: TestClient, session: Session, seller_store_setup: dict
):
    store = seller_store_setup["store"]
    now = datetime.now(timezone.utc)
    today_str = now.astimezone(WIB).strftime("%Y-%m-%d")
    current_hour = now.astimezone(WIB).hour

    order = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Pelanggan Jam Ramai",
        customer_phone="081234567890",
        customer_address="Jl. Kaliurang",
        total_amount=75000,
        status=OrderStatus.SELESAI,
        created_at=now,
    )
    session.add(order)
    session.commit()

    headers = seller_store_setup["headers"]
    response = client.get("/api/v1/analytics/seller/summary", headers=headers)
    assert response.status_code == 200

    data = response.json()
    # Cek busy_hours_distribution pada jam saat ini bernilai >= 1
    hour_entry = next(item for item in data["busy_hours_distribution"] if item["hour"] == current_hour)
    assert hour_entry["count"] >= 1

    # Cek sales_trend_7d hari ini mencatat penjualan 75000
    today_entry = next(item for item in data["sales_trend_7d"] if item["date"] == today_str)
    assert today_entry["sales"] == 75000
    assert today_entry["orders_count"] == 1
    # Satu pesanan valid berarti satu blok memuat 100% pesanan, jadi aturan blok ramai yang terpenuhi
    assert "Unggah promosi menjelang blok ramai" in data["actionable_insight"]


def test_seller_summary_days_filter(
    client: TestClient, session: Session, seller_store_setup: dict
):
    from datetime import timedelta

    store = seller_store_setup["store"]
    now = datetime.now(timezone.utc)

    recent_order = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Baru",
        customer_phone="081234567890",
        customer_address="Jl. Baru",
        total_amount=50000,
        status=OrderStatus.SELESAI,
        created_at=now - timedelta(days=2),
    )
    old_order = Order(
        store_id=store.id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Lama",
        customer_phone="081234567891",
        customer_address="Jl. Lama",
        total_amount=100000,
        status=OrderStatus.SELESAI,
        created_at=now - timedelta(days=20),
    )
    session.add(recent_order)
    session.add(old_order)
    session.commit()

    headers = seller_store_setup["headers"]

    res_7 = client.get("/api/v1/analytics/seller/summary?days=7", headers=headers)
    assert res_7.status_code == 200
    assert res_7.json()["total_revenue"] == 50000
    assert res_7.json()["total_orders"] == 1
    assert len(res_7.json()["sales_trend_7d"]) == 7

    res_30 = client.get("/api/v1/analytics/seller/summary?days=30", headers=headers)
    assert res_30.status_code == 200
    assert res_30.json()["total_revenue"] == 150000
    assert res_30.json()["total_orders"] == 2
    assert len(res_30.json()["sales_trend_7d"]) == 30


# --- Saran tindak lanjut (docs/pertanyaan_bisnis.md bagian 5) ---

def _add_order(session: Session, store_id: str, products: list, status: OrderStatus, created_at: datetime) -> Order:
    """Membuat satu pesanan berisi produk-produk (masing-masing quantity 1)."""
    total = sum(p.price for p in products)
    order = Order(
        store_id=store_id,
        sesi_id=str(uuid.uuid4()),
        customer_name="Pelanggan Uji",
        customer_phone="081200000000",
        customer_address="Alamat Uji",
        total_amount=total,
        status=status,
        # Simpan sebagai UTC seperti aplikasi (SQLite membuang info zona waktu)
        created_at=created_at.astimezone(timezone.utc),
    )
    session.add(order)
    session.commit()
    session.refresh(order)
    for p in products:
        session.add(
            OrderItem(
                order_id=order.id,
                product_id=p.id,
                product_name=p.name,
                price_at_purchase=p.price,
                quantity=1,
                subtotal=p.price,
            )
        )
    session.commit()
    return order


def _get_insight(client: TestClient, headers: dict) -> str:
    response = client.get("/api/v1/analytics/seller/summary", headers=headers)
    assert response.status_code == 200
    return response.json()["actionable_insight"]


def test_insight_high_rejection_rate_first(client: TestClient, session: Session, seller_store_setup: dict):
    store, p1 = seller_store_setup["store"], seller_store_setup["prod1"]
    now = datetime.now(timezone.utc)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, now)
    _add_order(session, store.id, [p1], OrderStatus.DITOLAK, now)

    insight = _get_insight(client, seller_store_setup["headers"])
    assert "Tingkat penolakan pesanan cukup tinggi (50.0%)" in insight


def test_insight_combo_when_pair_at_least_three(client: TestClient, session: Session, seller_store_setup: dict):
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    now = datetime.now(timezone.utc)
    for _ in range(3):
        _add_order(session, store.id, [p1, p2], OrderStatus.SELESAI, now)

    insight = _get_insight(client, seller_store_setup["headers"])
    assert "Tawarkan paket combo" in insight
    assert "dalam 3 pesanan" in insight


def test_insight_rejected_pairs_not_counted(client: TestClient, session: Session, seller_store_setup: dict):
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    now = datetime.now(timezone.utc)
    # 2 pasangan valid + 1 pasangan ditolak = 3 jika ditolak ikut dihitung (tidak boleh)
    _add_order(session, store.id, [p1, p2], OrderStatus.SELESAI, now)
    _add_order(session, store.id, [p1, p2], OrderStatus.SELESAI, now)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, now)
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, now)
    _add_order(session, store.id, [p1, p2], OrderStatus.DITOLAK, now)  # 1 dari 5 = 20%, tidak > 20%

    insight = _get_insight(client, seller_store_setup["headers"])
    assert "paket combo" not in insight


def test_insight_pairs_isolated_per_store(
    client: TestClient, session: Session, seller_store_setup: dict, other_seller_store: dict
):
    store_a, p1 = seller_store_setup["store"], seller_store_setup["prod1"]
    store_b = other_seller_store["store"]
    q1 = Product(store_id=store_b.id, name="Kopi Susu", price=20000, stock=10, category="Beverages")
    q2 = Product(store_id=store_b.id, name="Roti Bakar", price=15000, stock=10, category="Sides")
    session.add(q1)
    session.add(q2)
    session.commit()
    session.refresh(q1)
    session.refresh(q2)

    now = datetime.now(timezone.utc)
    for _ in range(3):
        _add_order(session, store_b.id, [q1, q2], OrderStatus.SELESAI, now)
    _add_order(session, store_a.id, [p1], OrderStatus.SELESAI, now)

    assert "Tawarkan paket combo" in _get_insight(client, other_seller_store["headers"])
    insight_a = _get_insight(client, seller_store_setup["headers"])
    assert "paket combo" not in insight_a
    assert "Kopi Susu" not in insight_a


def test_insight_low_performer_includes_unsold_and_skips_inactive(
    client: TestClient, session: Session, seller_store_setup: dict
):
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    unsold = Product(store_id=store.id, name="Pizza Belum Laku", price=50000, stock=5, category="Pizza", is_active=True)
    inactive = Product(store_id=store.id, name="AAA Menu Nonaktif", price=50000, stock=5, category="Pizza", is_active=False)
    session.add(unsold)
    session.add(inactive)
    session.commit()

    # 4 pesanan tersebar di 4 blok (Pagi, Siang, Sore, Malam) = 25% per blok, di bawah ambang 35%
    day = datetime.now(WIB).replace(minute=0, second=0, microsecond=0)
    for hour, prod in [(7, p1), (12, p2), (16, p1), (20, p2)]:
        _add_order(session, store.id, [prod], OrderStatus.SELESAI, day.replace(hour=hour))

    insight = _get_insight(client, seller_store_setup["headers"])
    assert "'Pizza Belum Laku' termasuk 20% penjualan terbawah toko (0 porsi" in insight
    assert "Nonaktif" not in insight


def test_busy_hours_excludes_rejected_orders(client: TestClient, session: Session, seller_store_setup: dict):
    store, p1 = seller_store_setup["store"], seller_store_setup["prod1"]
    day = datetime.now(WIB).replace(minute=0, second=0, microsecond=0)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, day.replace(hour=10))
    _add_order(session, store.id, [p1], OrderStatus.DITOLAK, day.replace(hour=15))

    response = client.get("/api/v1/analytics/seller/summary", headers=seller_store_setup["headers"])
    hours = {item["hour"]: item["count"] for item in response.json()["busy_hours_distribution"]}
    assert hours[10] == 1
    assert hours[15] == 0


def test_deep_dive_combo_threshold_at_three(client: TestClient, session: Session, seller_store_setup: dict):
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    now = datetime.now(timezone.utc)
    for _ in range(3):
        _add_order(session, store.id, [p1, p2], OrderStatus.SELESAI, now)

    response = client.get("/api/v1/analytics/seller/deep-dive", headers=seller_store_setup["headers"])
    assert response.status_code == 200
    pair = response.json()["basket_cooccurrence"][0]
    assert pair["pair_count"] == 3
    assert pair["meets_combo_threshold"] is True
    assert "Paket Combo" in pair["bundle_suggestion"]


def test_period_comparison_last_7_days_from_now(client: TestClient, session: Session, seller_store_setup: dict):
    """Q1: 7 hari penuh terakhir vs 7 hari penuh sebelumnya, hanya pesanan valid, tidak ikut filter days."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    now = datetime.now(timezone.utc)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, now - timedelta(days=2))      # 7 hari terakhir
    _add_order(session, store.id, [p2], OrderStatus.DITOLAK, now - timedelta(days=3))      # ditolak, tidak dihitung
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, now - timedelta(days=10))     # 7 hari sebelumnya
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, now - timedelta(days=20))     # di luar 14 hari

    for query in ("", "?days=30"):
        response = client.get(f"/api/v1/analytics/seller/summary{query}", headers=seller_store_setup["headers"])
        assert response.status_code == 200
        cmp = response.json()["period_comparison"]
        assert cmp["current_revenue"] == 60000
        assert cmp["previous_revenue"] == 45000
        assert cmp["revenue_change"] == 15000
        assert cmp["current_valid_orders"] == 1
        assert cmp["previous_valid_orders"] == 1
        assert cmp["valid_orders_change"] == 0
        assert cmp["previous_end"] == cmp["current_start"]


def test_period_comparison_excludes_today_full_days_only(client: TestClient, session: Session, seller_store_setup: dict):
    """Q1: hari ini (belum selesai) tidak dihitung; batas tepat di 00.00 WIB hari ini, 7 dan 14 hari sebelumnya."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]  # 60.000 dan 45.000
    today = datetime.now(WIB).date()
    today_start = datetime(today.year, today.month, today.day, tzinfo=WIB)
    one_sec = timedelta(seconds=1)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, today_start)                              # hari ini: tidak dihitung
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, today_start - one_sec)                    # kemarin 23.59.59: current
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, today_start - timedelta(days=7))          # awal current
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, today_start - timedelta(days=7) - one_sec)  # akhir previous
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, today_start - timedelta(days=14) - one_sec)  # di luar

    cmp = _summary(client, seller_store_setup["headers"])["period_comparison"]
    assert cmp["current_valid_orders"] == 2
    assert cmp["current_revenue"] == 105000
    assert cmp["previous_valid_orders"] == 1
    assert cmp["previous_revenue"] == 45000
    assert datetime.fromisoformat(cmp["current_end"]) == today_start
    assert datetime.fromisoformat(cmp["current_start"]) == today_start - timedelta(days=7)
    assert datetime.fromisoformat(cmp["previous_start"]) == today_start - timedelta(days=14)


def test_period_comparison_empty_store(client: TestClient, seller_store_setup: dict):
    response = client.get("/api/v1/analytics/seller/summary", headers=seller_store_setup["headers"])
    cmp = response.json()["period_comparison"]
    assert (cmp["current_revenue"], cmp["previous_revenue"], cmp["revenue_change"]) == (0, 0, 0)
    assert (cmp["current_valid_orders"], cmp["previous_valid_orders"], cmp["valid_orders_change"]) == (0, 0, 0)
    assert response.json()["low_performing_products"] == []


def test_low_performing_products_list_sorted(client: TestClient, session: Session, seller_store_setup: dict):
    """Q6: semua produk aktif di 20% terbawah, terurut porsi naik lalu VIEW turun; produk nonaktif tidak masuk."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    seen = Product(store_id=store.id, name="Pizza Dilihat Saja", price=50000, stock=5, category="Pizza", is_active=True)
    unseen = Product(store_id=store.id, name="Pizza Sepi", price=50000, stock=5, category="Pizza", is_active=True)
    once = Product(store_id=store.id, name="Pizza Sekali", price=50000, stock=5, category="Pizza", is_active=True)
    inactive = Product(store_id=store.id, name="AAA Nonaktif", price=50000, stock=5, category="Pizza", is_active=False)
    for p in (seen, unseen, once, inactive):
        session.add(p)
    session.commit()
    for _ in range(2):
        session.add(EventInteraksi(store_id=store.id, product_id=seen.id, sesi_id="sesi-uji", jenis=EventType.VIEW))
    session.commit()

    now = datetime.now(timezone.utc)
    for prods in ([p1], [p1], [p1], [p2], [p2], [once]):
        _add_order(session, store.id, prods, OrderStatus.SELESAI, now - timedelta(hours=1))

    response = client.get("/api/v1/analytics/seller/summary", headers=seller_store_setup["headers"])
    items = response.json()["low_performing_products"]
    # 5 produk aktif -> k = ceil(0,2 x 5) = 1 -> ambang 0 porsi -> dua produk yang belum terjual
    assert [(i["product_name"], i["quantity"], i["view_count"]) for i in items] == [
        ("Pizza Dilihat Saja", 0, 2),
        ("Pizza Sepi", 0, 0),
    ]


def _summary(client: TestClient, headers: dict, query: str = "") -> dict:
    response = client.get(f"/api/v1/analytics/seller/summary{query}", headers=headers)
    assert response.status_code == 200
    return response.json()


def test_category_filter_counts_category_items_only(client: TestClient, session: Session, seller_store_setup: dict):
    """Filter kategori per item: omzet = subtotal item kategori saja; pesanan = yang memuat item kategori."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]  # Pizza 60.000 dan 45.000
    es_teh = Product(store_id=store.id, name="Es Teh", price=10000, stock=50, category="Minuman", is_active=True)
    session.add(es_teh)
    session.commit()
    session.refresh(es_teh)

    t = datetime.now(timezone.utc) - timedelta(days=1)  # kemarin, agar masuk pembanding 7 hari penuh
    _add_order(session, store.id, [p1, es_teh], OrderStatus.SELESAI, t)  # campuran
    _add_order(session, store.id, [es_teh], OrderStatus.SELESAI, t)      # minuman saja
    _add_order(session, store.id, [p2], OrderStatus.DITOLAK, t)          # pizza ditolak

    headers = seller_store_setup["headers"]
    semua = _summary(client, headers)
    pizza = _summary(client, headers, "?category=Pizza")
    minuman = _summary(client, headers, "?category=Minuman")

    assert semua["available_categories"] == ["Minuman", "Pizza"]
    assert semua["total_revenue"] == 80000

    # Pizza: pesanan campuran + pesanan ditolak; omzet hanya item pizza (bukan 70.000 pesanan utuh)
    assert pizza["total_orders"] == 2
    assert pizza["total_revenue"] == 60000
    assert pizza["rejection_rate"] == 50.0
    assert pizza["top_selling_product"] == "Pizza Rendang Spesial"
    assert all(i["product_name"].startswith("Pizza") for i in pizza["low_performing_products"])

    assert minuman["total_orders"] == 2
    assert minuman["total_revenue"] == 20000
    assert minuman["top_selling_product"] == "Es Teh"

    # Saran dan pembanding 7 hari tetap untuk seluruh toko
    assert pizza["actionable_insight"] == semua["actionable_insight"]
    assert minuman["period_comparison"]["current_revenue"] == semua["period_comparison"]["current_revenue"] == 80000


def test_category_filter_unknown_category_is_empty(client: TestClient, session: Session, seller_store_setup: dict):
    store = seller_store_setup["store"]
    _add_order(session, store.id, [seller_store_setup["prod1"]], OrderStatus.SELESAI, datetime.now(timezone.utc))
    data = _summary(client, seller_store_setup["headers"], "?category=Tidak%20Ada")
    assert data["total_orders"] == 0
    assert data["total_revenue"] == 0
    assert data["top_selling_product"] is None
    assert data["low_performing_products"] == []
    assert data["available_categories"] == ["Pizza"]


def test_days_filter_calendar_days_revenue_equals_trend(client: TestClient, session: Session, seller_store_setup: dict):
    """Filter 7 hari = hari ini + 6 tanggal sebelumnya (mulai 00.00 WIB); omzet = jumlah grafik tren."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    today = datetime.now(WIB).date()
    start = datetime(today.year, today.month, today.day, tzinfo=WIB) - timedelta(days=6)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, start + timedelta(minutes=1))   # masuk
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, start - timedelta(minutes=1))   # di luar

    data = _summary(client, seller_store_setup["headers"], "?days=7")
    assert data["total_revenue"] == 60000
    assert sum(t["sales"] for t in data["sales_trend_7d"]) == data["total_revenue"]
    assert data["sales_trend_7d"][0]["date"] == start.strftime("%Y-%m-%d")
    # Pembanding 7 hari memakai 7 hari penuh sampai kemarin, jadi kedua pesanan masuk "7 hari terakhir"
    assert data["period_comparison"]["current_revenue"] == 105000
    assert data["period_comparison"]["previous_revenue"] == 0


def test_deep_dive_top_pair_matches_insight_on_tie(client: TestClient, session: Session, seller_store_setup: dict):
    """Dua pasangan seri 3x: pasangan teratas deep-dive sama dengan pasangan di saran dasbor."""
    store = seller_store_setup["store"]
    names = ["Zeta Pizza", "Yoga Pizza", "Alfa Pizza", "Beta Pizza"]
    prods = []
    for n in names:
        p = Product(store_id=store.id, name=n, price=10000, stock=50, category="Pizza", is_active=True)
        session.add(p)
        prods.append(p)
    session.commit()
    t = datetime.now(timezone.utc) - timedelta(hours=1)
    for _ in range(3):
        _add_order(session, store.id, [prods[0], prods[1]], OrderStatus.SELESAI, t)
    for _ in range(3):
        _add_order(session, store.id, [prods[2], prods[3]], OrderStatus.SELESAI, t)

    headers = seller_store_setup["headers"]
    insight = _summary(client, headers)["actionable_insight"]
    top = client.get("/api/v1/analytics/seller/deep-dive", headers=headers).json()["basket_cooccurrence"][0]
    assert top["pair_count"] == 3
    assert f"'{top['product_a_name']}' dan '{top['product_b_name']}'" in insight


def test_insight_busy_block_tie_names_all_blocks(client: TestClient, session: Session, seller_store_setup: dict):
    """Dua blok seri (masing-masing 50%): saran menyebut keduanya, tidak memilih salah satu."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]
    day = datetime.now(WIB).replace(minute=0, second=0, microsecond=0)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, day.replace(hour=12))
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, day.replace(hour=19))
    insight = _get_insight(client, seller_store_setup["headers"])
    assert "Blok Siang dan Malam sama ramainya, masing-masing memuat 50% pesanan valid (1 dari 2)" in insight


def test_insight_busy_block_percent_rounds_half_up(client: TestClient, session: Session, seller_store_setup: dict):
    """17 dari 40 = 42,5% dibulatkan 43% (sama dengan Math.round di frontend), bukan 42%."""
    store = seller_store_setup["store"]
    prods = [Product(store_id=store.id, name=f"Menu {i:02d}", price=10000, stock=99, category="Pizza", is_active=True) for i in range(40)]
    for p in prods:
        session.add(p)
    session.commit()
    day = datetime.now(WIB).replace(minute=0, second=0, microsecond=0)
    # 17 Malam, 8 Pagi, 8 Siang, 7 Sore; tiap pesanan menu berbeda agar tidak ada pasangan
    hours = [19] * 17 + [7] * 8 + [12] * 8 + [16] * 7
    for p, h in zip(prods, hours):
        _add_order(session, store.id, [p], OrderStatus.SELESAI, day.replace(hour=h))
    insight = _get_insight(client, seller_store_setup["headers"])
    assert "Blok Malam memuat 43% pesanan valid (17 dari 40)" in insight


def test_wib_pesanan_malam_masuk_jam_dan_blok_wib(client: TestClient, session: Session, seller_store_setup: dict):
    """Pesanan 19.30 WIB (12.30 UTC di database) dihitung jam 19 dan blok Malam, bukan jam 12/Siang."""
    store, p1 = seller_store_setup["store"], seller_store_setup["prod1"]
    kemarin = datetime.now(WIB).date() - timedelta(days=1)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, datetime(kemarin.year, kemarin.month, kemarin.day, 19, 30, tzinfo=WIB))

    data = _summary(client, seller_store_setup["headers"])
    hours = {item["hour"]: item["count"] for item in data["busy_hours_distribution"]}
    assert hours[19] == 1
    assert hours[12] == 0
    assert "Blok Malam memuat 100% pesanan valid (1 dari 1)" in data["actionable_insight"]

    heatmap = client.get("/api/v1/analytics/seller/deep-dive", headers=seller_store_setup["headers"]).json()["heatmap"]
    hari = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"][kemarin.weekday()]
    sel = next(c for c in heatmap if c["day_of_week"] == hari and c["time_slot"] == "Malam")
    assert sel["order_count"] == 1


def test_wib_batas_tengah_malam_filter_dan_tren(client: TestClient, session: Session, seller_store_setup: dict):
    """
    00.30 WIB hari ini (17.30 UTC kemarin) termasuk "hari ini" pada filter 1 hari dan grafik tren;
    23.30 WIB kemarin tidak termasuk filter 1 hari dan tercatat di tanggal kemarin.
    """
    store, p1, p2 = seller_store_setup["store"], seller_store_setup["prod1"], seller_store_setup["prod2"]
    hari_ini = datetime.now(WIB).date()
    awal_hari_ini = datetime(hari_ini.year, hari_ini.month, hari_ini.day, tzinfo=WIB)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, awal_hari_ini + timedelta(minutes=30))   # 60.000, hari ini
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, awal_hari_ini - timedelta(minutes=30))   # 45.000, kemarin

    satu_hari = _summary(client, seller_store_setup["headers"], "?days=1")
    assert satu_hari["total_revenue"] == 60000
    assert satu_hari["sales_trend_7d"] == [
        {"date": hari_ini.strftime("%Y-%m-%d"), "sales": 60000, "orders_count": 1}
    ]

    tren = {t["date"]: t["sales"] for t in _summary(client, seller_store_setup["headers"])["sales_trend_7d"]}
    assert tren[hari_ini.strftime("%Y-%m-%d")] == 60000
    assert tren[(hari_ini - timedelta(days=1)).strftime("%Y-%m-%d")] == 45000


def test_summary_status_counts_all_statuses_follow_filter(client: TestClient, session: Session, seller_store_setup: dict):
    """status_counts: keempat status selalu ada dengan urutan tetap, dan ikut filter kategori."""
    store = seller_store_setup["store"]
    p1 = seller_store_setup["prod1"]
    es_teh = Product(store_id=store.id, name="Es Teh", price=10000, stock=50, category="Minuman", is_active=True)
    session.add(es_teh)
    session.commit()
    session.refresh(es_teh)
    t = datetime.now(timezone.utc) - timedelta(hours=1)
    for status in (OrderStatus.MENUNGGU_KONFIRMASI, OrderStatus.DIKONFIRMASI, OrderStatus.DIKONFIRMASI,
                   OrderStatus.SELESAI, OrderStatus.DITOLAK):
        _add_order(session, store.id, [p1], status, t)
    _add_order(session, store.id, [es_teh], OrderStatus.SELESAI, t)

    headers = seller_store_setup["headers"]
    semua = {s["status"]: s["count"] for s in _summary(client, headers)["status_counts"]}
    assert list(semua) == ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI", "SELESAI", "DITOLAK"]
    assert semua == {"MENUNGGU_KONFIRMASI": 1, "DIKONFIRMASI": 2, "SELESAI": 2, "DITOLAK": 1}
    minuman = {s["status"]: s["count"] for s in _summary(client, headers, "?category=Minuman")["status_counts"]}
    assert minuman == {"MENUNGGU_KONFIRMASI": 0, "DIKONFIRMASI": 0, "SELESAI": 1, "DITOLAK": 0}


def test_summary_top_products_sorted_limited_valid_only(client: TestClient, session: Session, seller_store_setup: dict):
    """top_products: maksimal 3, porsi turun lalu nama; pesanan ditolak tidak dihitung; VIEW ikut."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]  # Pizza Rendang Spesial, Pizza Keju Mozzarella
    extra = [Product(store_id=store.id, name=n, price=20000, stock=50, category="Pizza", is_active=True)
             for n in ("Pizza Alpukat", "Pizza Zaitun")]
    for p in extra:
        session.add(p)
    session.commit()
    for p in extra:
        session.refresh(p)
    a, z = extra
    t = datetime.now(timezone.utc) - timedelta(hours=1)
    for prods in ([p1], [p1], [p1], [p2], [p2], [a], [a], [z]):
        _add_order(session, store.id, prods, OrderStatus.SELESAI, t)
    for _ in range(5):
        _add_order(session, store.id, [z], OrderStatus.DITOLAK, t)  # tidak dihitung
    session.add(EventInteraksi(store_id=store.id, product_id=p1.id, sesi_id="sesi-uji", jenis=EventType.VIEW))
    session.commit()

    top = _summary(client, seller_store_setup["headers"])["top_products"]
    # p2 dan Pizza Alpukat sama-sama 2 porsi: urut nama, jadi Pizza Alpukat dulu; Pizza Zaitun (1) terpotong
    assert [(i["product_name"], i["quantity"], i["view_count"]) for i in top] == [
        ("Pizza Rendang Spesial", 3, 1),
        ("Pizza Alpukat", 2, 0),
        ("Pizza Keju Mozzarella", 2, 0),
    ]


def test_summary_top_products_empty_store(client: TestClient, seller_store_setup: dict):
    data = _summary(client, seller_store_setup["headers"])
    assert data["top_products"] == []
    assert [s["count"] for s in data["status_counts"]] == [0, 0, 0, 0]
    assert len(data["week_trend"]) == 8
    assert all(d["sales"] == 0 and d["orders_count"] == 0 for d in data["week_trend"])


def test_summary_week_trend_seven_full_days_plus_today(client: TestClient, session: Session, seller_store_setup: dict):
    """week_trend: 7 hari penuh sampai kemarin + hari ini, batas 00.00 WIB, seluruh toko, tidak ikut filter."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]  # 60.000 dan 45.000
    today = datetime.now(WIB).date()
    today_start = datetime(today.year, today.month, today.day, tzinfo=WIB)
    sec = timedelta(seconds=1)
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, today_start)                         # hari ini
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, today_start - sec)                   # kemarin 23.59.59
    _add_order(session, store.id, [p1], OrderStatus.DITOLAK, today_start - sec)                   # ditolak
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, today_start - timedelta(days=7))     # tanggal pertama
    _add_order(session, store.id, [p1], OrderStatus.SELESAI, today_start - timedelta(days=7) - sec)  # di luar

    headers = seller_store_setup["headers"]
    for query in ("", "?days=1", "?category=Minuman"):
        trend = _summary(client, headers, query)["week_trend"]
        expected_dates = [(today - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(7, -1, -1)]
        assert [d["date"] for d in trend] == expected_dates
        assert [d["is_today"] for d in trend] == [False] * 7 + [True]
        assert (trend[0]["sales"], trend[0]["orders_count"]) == (45000, 1)
        assert (trend[6]["sales"], trend[6]["orders_count"]) == (45000, 1)
        assert (trend[7]["sales"], trend[7]["orders_count"]) == (60000, 1)
        assert sum(d["orders_count"] for d in trend) == 3


def test_summary_order_date_range_wib_valid_only(client: TestClient, session: Session, seller_store_setup: dict):
    """Rentang tanggal mengikuti pesanan valid yang dihitung (WIB) dan filter periode; toko kosong = None."""
    headers = seller_store_setup["headers"]
    kosong = _summary(client, headers)
    assert kosong["first_order_date"] is None and kosong["last_order_date"] is None

    store, product = seller_store_setup["store"], seller_store_setup["prod1"]
    today = datetime.now(WIB).date()
    awal_hari = datetime(today.year, today.month, today.day, tzinfo=WIB)
    lama = awal_hari - timedelta(days=40) + timedelta(minutes=30)  # 00.30 WIB = tanggal sebelumnya dalam UTC
    _add_order(session, store.id, [product], OrderStatus.SELESAI, lama)
    _add_order(session, store.id, [product], OrderStatus.SELESAI, awal_hari + timedelta(minutes=1))
    _add_order(session, store.id, [product], OrderStatus.DITOLAK, awal_hari - timedelta(days=60))

    semua = _summary(client, headers)
    assert semua["first_order_date"] == (today - timedelta(days=40)).isoformat()
    assert semua["last_order_date"] == today.isoformat()

    tujuh = _summary(client, headers, "?days=7")
    assert tujuh["first_order_date"] == tujuh["last_order_date"] == today.isoformat()


def test_revenue_counts_completed_orders_only(client: TestClient, session: Session, seller_store_setup: dict):
    """Omzet (total, kategori, pembanding 7 hari, week_trend) hanya pesanan SELESAI;
    jumlah pesanan dan menu terlaris tetap memakai pesanan valid (bukan DITOLAK)."""
    store = seller_store_setup["store"]
    p1, p2 = seller_store_setup["prod1"], seller_store_setup["prod2"]  # Pizza 60.000 dan 45.000
    kemarin = datetime.now(timezone.utc) - timedelta(days=1)
    _add_order(session, store.id, [p2], OrderStatus.SELESAI, kemarin)
    _add_order(session, store.id, [p1], OrderStatus.MENUNGGU_KONFIRMASI, kemarin)
    _add_order(session, store.id, [p1], OrderStatus.DIKONFIRMASI, kemarin)
    _add_order(session, store.id, [p1], OrderStatus.DITOLAK, kemarin)

    headers = seller_store_setup["headers"]
    for query in ("", "?days=7", "?category=Pizza"):
        data = _summary(client, headers, query)
        assert data["total_revenue"] == 45000
        assert data["total_orders"] == 4
        assert data["completed_orders"] == 1
        # Pola permintaan tetap memakai pesanan yang belum selesai: Pizza Rendang (2 porsi) di atas p2 (1 porsi)
        assert data["top_selling_product"] == p1.name
        assert sum(d["sales"] for d in data["sales_trend_7d"]) == 45000
        assert sum(d["orders_count"] for d in data["sales_trend_7d"]) == 3

        cmp = data["period_comparison"]
        assert cmp["current_revenue"] == 45000
        assert cmp["current_valid_orders"] == 3
        assert cmp["current_completed_orders"] == 1
        assert cmp["previous_completed_orders"] == 0

        kemarin_trend = data["week_trend"][6]
        assert (kemarin_trend["sales"], kemarin_trend["orders_count"]) == (45000, 3)

import uuid
from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.common.security import create_access_token
from app.models.entities import Order, OrderItem, Product, Store, User
from app.models.enums import OrderStatus, UserRole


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
    # Omzet valid = 120.000 + 60.000 = 180.000 (order_rejected sebesar 180.000 tidak dihitung)
    assert data["total_revenue"] == 180000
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
    today_str = now.strftime("%Y-%m-%d")
    current_hour = now.hour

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
    assert "Puncak pesanan" in data["actionable_insight"]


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

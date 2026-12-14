import urllib.parse
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update
from sqlmodel import Session, select

from app.models.entities import Order, Product, Store, User
from app.models.enums import OrderStatus, UserRole


def register_seller(client: TestClient, email: str, store_slug: str, store_name: str, phone: str = "081234567890") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "password123",
            "full_name": f"Owner {store_name}",
            "phone": phone,
            "store_name": store_name,
            "store_slug": store_slug,
            "address": "Jl. Kaliurang KM 5, Sleman, Yogyakarta",
        },
    )
    assert res.status_code == 201
    return res.json()


def test_checkout_calculates_server_price_and_deducts_stock(
    client: TestClient,
    session: Session,
    sample_store: Store,
    sample_product: Product,
):
    initial_stock = sample_product.stock
    headers = {"X-Session-ID": "guest-checkout-session"}
    payload = {
        "store_id": sample_store.id,
        "customer_name": "Pak Budi",
        "customer_phone": "08123456789",
        "customer_address": "Jl. Kaliurang KM 7",
        "notes": "Tolong jangan terlalu manis",
        "items": [{"product_id": sample_product.id, "quantity": 2}],
    }

    res = client.post("/api/v1/orders/checkout", json=payload, headers=headers)
    assert res.status_code == 201
    data = res.json()

    assert data["customer_name"] == "Pak Budi"
    assert data["customer_phone"] == "08123456789"
    assert data["customer_address"] == "Jl. Kaliurang KM 7"
    assert data["notes"] == "Tolong jangan terlalu manis"
    assert data["sesi_id"] == "guest-checkout-session"
    assert data["status"] == OrderStatus.MENUNGGU_KONFIRMASI.value

    # Server-side calculation verification
    expected_total = sample_product.price * 2
    assert data["total_amount"] == expected_total
    assert len(data["items"]) == 1
    assert data["items"][0]["product_id"] == sample_product.id
    assert data["items"][0]["price_at_purchase"] == sample_product.price
    assert data["items"][0]["quantity"] == 2
    assert data["items"][0]["subtotal"] == expected_total

    # WhatsApp redirect URL presence
    assert "whatsapp_redirect_url" in data
    assert "https://wa.me/" in data["whatsapp_redirect_url"]

    # Stock deduction verification in DB
    session.refresh(sample_product)
    assert sample_product.stock == initial_stock - 2


def test_checkout_rolls_back_all_items_when_stock_changed(
    client: TestClient,
    session: Session,
    sample_store: Store,
    sample_product: Product,
):
    limited_product = Product(
        id=f"{sample_product.id}-limited",
        store_id=sample_store.id,
        name="Menu stok terbatas",
        category="Sides",
        price=18000,
        stock=1,
    )
    session.add(limited_product)
    session.commit()
    session.refresh(limited_product)
    initial_stock = sample_product.stock
    limited_id = limited_product.id

    # Keep checkout's product snapshot stale after another session claims the last item.
    with Session(session.get_bind()) as other_session:
        other_session.execute(update(Product).where(Product.id == limited_id).values(stock=0))
        other_session.commit()
    assert limited_product.stock == 1

    response = client.post("/api/v1/orders/checkout", json={
        "store_id": sample_store.id,
        "customer_name": "Pak Budi",
        "customer_phone": "08123456789",
        "customer_address": "Jl. Kaliurang KM 7",
        "items": [
            {"product_id": sample_product.id, "quantity": 2},
            {"product_id": limited_id, "quantity": 1},
        ],
    })

    assert response.status_code == 400
    assert "Stok atau ketersediaan produk berubah" in response.json()["detail"]
    session.refresh(sample_product)
    session.refresh(limited_product)
    assert sample_product.stock == initial_stock
    assert limited_product.stock == 0
    assert session.exec(select(Order)).first() is None


def test_whatsapp_redirect_url_structure_and_encoding(
    client: TestClient,
    sample_store: Store,
    sample_product: Product,
):
    payload = {
        "store_id": sample_store.id,
        "customer_name": "Siti Nurhaliza",
        "customer_phone": "081987654321",
        "customer_address": "Jl. Gejayan No. 12",
        "notes": "Sambal dipisah ya",
        "items": [{"product_id": sample_product.id, "quantity": 3}],
    }
    res = client.post("/api/v1/orders/checkout", json=payload)
    assert res.status_code == 201
    data = res.json()

    wa_url = data["whatsapp_redirect_url"]
    assert wa_url is not None
    # Phone number normalized: 081234567890 -> 6281234567890
    assert "https://wa.me/6281234567890" in wa_url
    assert "?text=" in wa_url

    parsed = urllib.parse.urlparse(wa_url)
    qs = urllib.parse.parse_qs(parsed.query)
    assert "text" in qs
    decoded_text = qs["text"][0]

    assert sample_store.name in decoded_text
    assert data["id"] in decoded_text
    assert "Siti Nurhaliza" in decoded_text
    assert "Jl. Gejayan No. 12" in decoded_text
    assert sample_product.name in decoded_text
    assert "3" in decoded_text
    assert "Sambal dipisah ya" in decoded_text


def test_checkout_fails_when_stock_exceeded(
    client: TestClient,
    session: Session,
    sample_store: Store,
    sample_product: Product,
):
    initial_stock = sample_product.stock
    headers = {"X-Session-ID": "guest-session"}
    payload = {
        "store_id": sample_store.id,
        "customer_name": "Anto",
        "customer_phone": "0811223344",
        "customer_address": "Sleman",
        "items": [{"product_id": sample_product.id, "quantity": initial_stock + 10}],
    }
    res = client.post("/api/v1/orders/checkout", json=payload, headers=headers)
    assert res.status_code == 400
    assert "stok tidak mencukupi" in res.json()["detail"].lower()

    # Verify stock remained untouched
    session.refresh(sample_product)
    assert sample_product.stock == initial_stock


def test_checkout_price_tampering_ignored(
    client: TestClient,
    sample_store: Store,
    sample_product: Product,
):
    # Attempting to tamper by sending low price in item payload (even if frontend tried)
    payload = {
        "store_id": sample_store.id,
        "customer_name": "Hacker Price",
        "customer_phone": "0899887766",
        "customer_address": "Jl. Rahasia 99",
        "items": [
            {
                "product_id": sample_product.id,
                "quantity": 2,
                "price": 100,  # Real price is 18000
            }
        ],
    }
    res = client.post("/api/v1/orders/checkout", json=payload)
    assert res.status_code == 201
    data = res.json()
    # Server recalculated price strictly from DB
    assert data["total_amount"] == sample_product.price * 2
    assert data["items"][0]["price_at_purchase"] == sample_product.price


def test_checkout_invalid_store_or_inactive_product(
    client: TestClient,
    session: Session,
    sample_store: Store,
    sample_product: Product,
):
    # Invalid store
    res_bad_store = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": "non-existent-store",
            "customer_name": "Tester",
            "customer_phone": "08123456789",
            "customer_address": "Jl. Melati",
            "items": [{"product_id": sample_product.id, "quantity": 1}],
        },
    )
    assert res_bad_store.status_code == 404

    # Inactive product
    sample_product.is_active = False
    session.add(sample_product)
    session.commit()

    res_inactive = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": sample_store.id,
            "customer_name": "Tester",
            "customer_phone": "08123456789",
            "customer_address": "Jl. Melati",
            "items": [{"product_id": sample_product.id, "quantity": 1}],
        },
    )
    assert res_inactive.status_code == 400


def test_guest_can_get_order_by_id(
    client: TestClient,
    sample_store: Store,
    sample_product: Product,
):
    checkout_res = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": sample_store.id,
            "customer_name": "Dewi Sartika",
            "customer_phone": "081333444555",
            "customer_address": "Jl. Diponegoro No. 5",
            "items": [{"product_id": sample_product.id, "quantity": 1}],
        },
    )
    assert checkout_res.status_code == 201
    order_id = checkout_res.json()["id"]

    # Public invoice lookup
    res = client.get(f"/api/v1/orders/{order_id}")
    assert res.status_code == 200
    data = res.json()
    assert data["id"] == order_id
    assert data["customer_name"] == "Dewi Sartika"
    assert data["total_amount"] == sample_product.price
    assert "whatsapp_redirect_url" in data

    # 404 for nonexistent order
    res_404 = client.get("/api/v1/orders/non-existent-id")
    assert res_404.status_code == 404


def test_seller_order_listing_and_status_update(
    client: TestClient,
    sample_store: Store,
    sample_product: Product,
    sample_seller: User,
):
    seller_data = register_seller(
        client,
        email="orderseller@example.com",
        store_slug="order-seller-store",
        store_name="Order Seller Store",
    )
    token = seller_data["access_token"]
    seller_store_id = seller_data["store"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create a product for this seller's store
    p_res = client.post(
        "/api/v1/products",
        json={
            "name": "Es Teh Manis",
            "price": 5000,
            "stock": 50,
            "category": "Minuman",
        },
        headers=headers,
    )
    assert p_res.status_code == 201
    seller_product_id = p_res.json()["id"]

    # Guest checkouts an order for this seller's store
    co_res = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": seller_store_id,
            "customer_name": "Pelanggan Setia",
            "customer_phone": "085566778899",
            "customer_address": "Jl. Sagan No. 1",
            "items": [{"product_id": seller_product_id, "quantity": 2}],
        },
    )
    assert co_res.status_code == 201
    order_id = co_res.json()["id"]

    # Seller lists orders
    list_res = client.get("/api/v1/orders", headers=headers)
    assert list_res.status_code == 200
    orders = list_res.json()
    assert len(orders) >= 1
    assert any(o["id"] == order_id for o in orders)

    # Filter by status
    filter_res = client.get("/api/v1/orders?status=MENUNGGU_KONFIRMASI", headers=headers)
    assert filter_res.status_code == 200
    assert len(filter_res.json()) >= 1

    empty_res = client.get("/api/v1/orders?status=SELESAI", headers=headers)
    assert empty_res.status_code == 200
    assert len(empty_res.json()) == 0

    # Seller updates status to DIKONFIRMASI
    update_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.DIKONFIRMASI.value},
        headers=headers,
    )
    assert update_res.status_code == 200
    assert update_res.json()["status"] == OrderStatus.DIKONFIRMASI.value

    # Seller updates status to SELESAI
    done_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.SELESAI.value},
        headers=headers,
    )
    assert done_res.status_code == 200
    assert done_res.json()["status"] == OrderStatus.SELESAI.value


def test_multi_tenant_isolation_seller_cannot_update_other_order(
    client: TestClient,
    sample_store: Store,
    sample_product: Product,
):
    # Seller 1
    seller1 = register_seller(client, "seller1@test.com", "store-satu", "Toko Satu")
    token1 = seller1["access_token"]
    store1_id = seller1["store"]["id"]

    # Seller 2
    seller2 = register_seller(client, "seller2@test.com", "store-dua", "Toko Dua")
    token2 = seller2["access_token"]

    p_res = client.post(
        "/api/v1/products",
        json={
            "name": "Nasi Goreng Spesial",
            "price": 25000,
            "stock": 10,
            "category": "Makanan",
        },
        headers={"Authorization": f"Bearer {token1}"},
    )
    prod1_id = p_res.json()["id"]

    # Checkout order for Store 1
    co_res = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store1_id,
            "customer_name": "Rina",
            "customer_phone": "08122334455",
            "customer_address": "Jl. Bantul",
            "items": [{"product_id": prod1_id, "quantity": 1}],
        },
    )
    order1_id = co_res.json()["id"]

    # Seller 2 attempts to update Seller 1's order status -> 403 or 404
    hack_res = client.patch(
        f"/api/v1/orders/{order1_id}/status",
        json={"status": OrderStatus.DIKONFIRMASI.value},
        headers={"Authorization": f"Bearer {token2}"},
    )
    assert hack_res.status_code in (403, 404)

    # Seller 2's list does not contain Seller 1's order
    s2_list = client.get("/api/v1/orders", headers={"Authorization": f"Bearer {token2}"})
    assert s2_list.status_code == 200
    assert not any(o["id"] == order1_id for o in s2_list.json())


def test_stock_rollback_when_order_rejected(
    client: TestClient,
    session: Session,
):
    seller = register_seller(client, "rollback_seller@test.com", "store-rollback", "Toko Rollback")
    token = seller["access_token"]
    store_id = seller["store"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create product with 20 stock
    prod_res = client.post(
        "/api/v1/products",
        json={
            "name": "Martabak Manis",
            "price": 30000,
            "stock": 20,
            "category": "Makanan",
        },
        headers=headers,
    )
    prod_id = prod_res.json()["id"]

    # Customer orders 5 units
    co_res = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Eko",
            "customer_phone": "0812345678",
            "customer_address": "Kotagede",
            "items": [{"product_id": prod_id, "quantity": 5}],
        },
    )
    assert co_res.status_code == 201
    order_id = co_res.json()["id"]

    # Verify stock deducted to 15
    prod_check = client.get(f"/api/v1/products/{prod_id}", headers=headers)
    assert prod_check.json()["stock"] == 15

    # Seller updates status to DITOLAK
    reject_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.DITOLAK.value},
        headers=headers,
    )
    assert reject_res.status_code == 200
    assert reject_res.json()["status"] == OrderStatus.DITOLAK.value

    # Stock MUST be rolled back to 20
    prod_restored = client.get(f"/api/v1/products/{prod_id}", headers=headers)
    assert prod_restored.json()["stock"] == 20

    # Duplicate rejection attempt or no-op should not double restore stock
    dup_reject = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.DITOLAK.value},
        headers=headers,
    )
    assert dup_reject.status_code == 200
    prod_restored_again = client.get(f"/api/v1/products/{prod_id}", headers=headers)
    assert prod_restored_again.json()["stock"] == 20


def test_order_status_invalid_transitions(
    client: TestClient,
    sample_store: Store,
    sample_product: Product,
):
    seller = register_seller(client, "trans_seller@test.com", "store-trans", "Toko Transisi")
    token = seller["access_token"]
    store_id = seller["store"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    prod_res = client.post(
        "/api/v1/products",
        json={"name": "Kue Cubit", "price": 10000, "stock": 10, "category": "Kue"},
        headers=headers,
    )
    prod_id = prod_res.json()["id"]

    co_res = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Rudi",
            "customer_phone": "0812345678",
            "customer_address": "Sleman",
            "items": [{"product_id": prod_id, "quantity": 1}],
        },
    )
    order_id = co_res.json()["id"]

    # Invalid: MENUNGGU_KONFIRMASI -> SELESAI directly
    inv_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.SELESAI.value},
        headers=headers,
    )
    assert inv_res.status_code == 400
    assert "tidak diizinkan" in inv_res.json()["detail"].lower()

    # Valid: MENUNGGU_KONFIRMASI -> DIKONFIRMASI -> SELESAI
    client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.DIKONFIRMASI.value},
        headers=headers,
    )
    done_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.SELESAI.value},
        headers=headers,
    )
    assert done_res.status_code == 200

    # Invalid: SELESAI -> DITOLAK
    term_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": OrderStatus.DITOLAK.value},
        headers=headers,
    )
    assert term_res.status_code == 400


def test_seller_orders_endpoints_require_auth(client: TestClient):
    res_list = client.get("/api/v1/orders")
    assert res_list.status_code == 401

    res_patch = client.patch("/api/v1/orders/fake-id/status", json={"status": "DIKONFIRMASI"})
    assert res_patch.status_code == 401


def test_checkout_multiple_items_and_exact_stock(
    client: TestClient,
    session: Session,
):
    seller = register_seller(client, "multi_seller@test.com", "store-multi", "Toko Multi")
    token = seller["access_token"]
    store_id = seller["store"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    # Product 1: stock 3, price 10000
    p1 = client.post(
        "/api/v1/products",
        json={"name": "Kopi Tubruk", "price": 10000, "stock": 3, "category": "Minuman"},
        headers=headers,
    ).json()

    # Product 2: stock 5, price 15000
    p2 = client.post(
        "/api/v1/products",
        json={"name": "Roti Bakar", "price": 15000, "stock": 5, "category": "Makanan"},
        headers=headers,
    ).json()

    # Checkout buying exact stock (3 of P1, 2 of P2)
    co_res = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Multi Customer",
            "customer_phone": "087788990011",
            "customer_address": "Jl. Kaliurang KM 9",
            "items": [
                {"product_id": p1["id"], "quantity": 3},
                {"product_id": p2["id"], "quantity": 2},
            ],
            "sesi_id": "fallback-body-session-id",
        },
    )
    assert co_res.status_code == 201
    data = co_res.json()
    assert data["sesi_id"] == "fallback-body-session-id"
    # Total = 3 * 10000 + 2 * 15000 = 30000 + 30000 = 60000
    assert data["total_amount"] == 60000
    assert len(data["items"]) == 2

    # Verify P1 stock is now 0
    p1_check = client.get(f"/api/v1/products/{p1['id']}", headers=headers).json()
    assert p1_check["stock"] == 0

    # Verify P2 stock is now 3
    p2_check = client.get(f"/api/v1/products/{p2['id']}", headers=headers).json()
    assert p2_check["stock"] == 3


def test_checkout_validation_failures(client: TestClient, sample_store: Store):
    # Empty items
    res_empty = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": sample_store.id,
            "customer_name": "Invalid Order",
            "customer_phone": "0812345678",
            "customer_address": "Jl. Valid",
            "items": [],
        },
    )
    assert res_empty.status_code == 422

    # Negative quantity
    res_neg = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": sample_store.id,
            "customer_name": "Invalid Order",
            "customer_phone": "0812345678",
            "customer_address": "Jl. Valid",
            "items": [{"product_id": "any-id", "quantity": -1}],
        },
    )
    assert res_neg.status_code == 422


def test_checkout_consolidates_duplicate_product_ids_and_checks_stock(
    client: TestClient,
    sample_store: Store,
    sample_product: Product,
):
    # sample_product has stock 20
    # Requesting 15 + 10 = 25 should fail with 400
    res = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": sample_store.id,
            "customer_name": "Consolidation Test",
            "customer_phone": "08123456789",
            "customer_address": "Jl. Kaliurang",
            "items": [
                {"product_id": sample_product.id, "quantity": 15},
                {"product_id": sample_product.id, "quantity": 10},
            ],
        },
    )
    assert res.status_code == 400
    assert "stok tidak mencukupi" in res.json()["detail"].lower()

    # Requesting 4 + 4 = 8 should succeed, and deduct 8 from stock
    initial_stock = sample_product.stock
    res_ok = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": sample_store.id,
            "customer_name": "Consolidation Test OK",
            "customer_phone": "08123456789",
            "customer_address": "Jl. Kaliurang",
            "items": [
                {"product_id": sample_product.id, "quantity": 4},
                {"product_id": sample_product.id, "quantity": 4},
            ],
        },
    )
    assert res_ok.status_code == 201
    order_data = res_ok.json()
    assert order_data["total_amount"] == sample_product.price * 8
    assert len(order_data["items"]) == 1
    assert order_data["items"][0]["quantity"] == 8


"""
End-to-End Test Suite for Procura (11 Skenario Validasi Project Plan A26-CS051).
Capstone Project Asah 2026 - UMKM Pizza Gaza Yogyakarta.
"""

from unittest.mock import MagicMock, patch
import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.main import app
from app.models.entities import Product, Store, User
from app.models.enums import OrderStatus


def test_scenario_1_auth_seller(client: TestClient):
    """
    Skenario 1: Autentikasi Seller & Proteksi Sesi.
    - Login berhasil dengan kredensial valid (HTTP 200, mengembalikan access_token).
    - Login gagal dengan password salah (HTTP 401).
    - Login gagal dengan email tidak terdaftar (HTTP 401).
    """
    # 1. Registrasi seller baru
    reg_payload = {
        "email": "scenario1_seller@pizzagaza.test",
        "password": "strongpassword123",
        "full_name": "Pak Hendra Owner",
        "phone": "081234567891",
        "store_name": "Pizza Gaza Cabang 1",
        "store_slug": "pizza-gaza-cabang-1",
    }
    reg_res = client.post("/api/v1/auth/register", json=reg_payload)
    assert reg_res.status_code == 201

    # 2. Login berhasil dengan kredensial valid (HTTP 200, mengembalikan access_token)
    login_success_res = client.post(
        "/api/v1/auth/login",
        json={"email": "scenario1_seller@pizzagaza.test", "password": "strongpassword123"},
    )
    assert login_success_res.status_code == 200
    login_data = login_success_res.json()
    assert "access_token" in login_data
    assert login_data["access_token"] is not None
    assert login_data["user"]["email"] == "scenario1_seller@pizzagaza.test"
    assert login_data["store"]["slug"] == "pizza-gaza-cabang-1"

    # 3. Login gagal dengan password salah (HTTP 401)
    login_wrong_pw_res = client.post(
        "/api/v1/auth/login",
        json={"email": "scenario1_seller@pizzagaza.test", "password": "wrongpassword999"},
    )
    assert login_wrong_pw_res.status_code == 401
    assert "detail" in login_wrong_pw_res.json()

    # 4. Login gagal dengan email tidak terdaftar (HTTP 401)
    login_unregistered_res = client.post(
        "/api/v1/auth/login",
        json={"email": "unregistered@pizzagaza.test", "password": "strongpassword123"},
    )
    assert login_unregistered_res.status_code == 401
    assert "detail" in login_unregistered_res.json()


def test_scenario_2_catalog_management(client: TestClient):
    """
    Skenario 2: Manajemen Katalog Produk Seller.
    - Seller menambah produk baru (Harga Rp35.000, stok 20) -> HTTP 201.
    - Seller mengupdate harga dan stok produk -> HTTP 200.
    - Validasi penolakan harga negatif atau nama kosong -> HTTP 422.
    """
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario2_seller@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Dua",
            "phone": "081234567892",
            "store_name": "Pizza Gaza Cabang 2",
            "store_slug": "pizza-gaza-cabang-2",
        },
    )
    token = reg_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Seller menambah produk baru (Harga Rp35.000, stok 20) -> HTTP 201
    new_product_payload = {
        "name": "Pizza Calzone Gaza",
        "description": "Lipatan pizza isi keju mozzarella dan daging asap",
        "price": 35000,
        "stock": 20,
        "category": "Pizza",
        "taste_profile": "Gurih, Smokey",
        "main_ingredients": "Tepung gandum, Daging Asap, Keju",
        "image_url": "https://images.unsplash.com/photo-calzone",
        "is_active": True,
    }
    create_res = client.post("/api/v1/products", json=new_product_payload, headers=headers)
    assert create_res.status_code == 201
    created_prod = create_res.json()
    assert created_prod["name"] == "Pizza Calzone Gaza"
    assert created_prod["price"] == 35000
    assert created_prod["stock"] == 20
    product_id = created_prod["id"]

    # 2. Seller mengupdate harga dan stok produk -> HTTP 200
    update_payload = {
        "price": 40000,
        "stock": 25,
    }
    update_res = client.put(f"/api/v1/products/{product_id}", json=update_payload, headers=headers)
    assert update_res.status_code == 200
    updated_prod = update_res.json()
    assert updated_prod["price"] == 40000
    assert updated_prod["stock"] == 25
    assert updated_prod["name"] == "Pizza Calzone Gaza"

    # 3. Validasi penolakan harga negatif atau nama kosong -> HTTP 422
    # Harga negatif
    neg_price_res = client.post(
        "/api/v1/products",
        json={
            "name": "Invalid Price Pizza",
            "price": -15000,
            "stock": 10,
            "category": "Pizza",
        },
        headers=headers,
    )
    assert neg_price_res.status_code == 422

    # Nama kosong
    empty_name_res = client.post(
        "/api/v1/products",
        json={
            "name": "",
            "price": 35000,
            "stock": 10,
            "category": "Pizza",
        },
        headers=headers,
    )
    assert empty_name_res.status_code == 422

    # Nama hanya spasi
    whitespace_name_res = client.post(
        "/api/v1/products",
        json={
            "name": "   ",
            "price": 35000,
            "stock": 10,
            "category": "Pizza",
        },
        headers=headers,
    )
    assert whitespace_name_res.status_code == 422


def test_scenario_3_ordering_and_server_price_guard(client: TestClient):
    """
    Skenario 3: Pemesanan & Proteksi Integritas Harga Server.
    - Pembeli guest checkout 2 produk -> Total harga dikalkulasi murni dari harga database server (bukan payload client).
    - Penolakan jika stok tidak mencukupi (kuantitas > stok) -> HTTP 400.
    - Penolakan jika kuantitas <= 0 -> HTTP 422.
    """
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario3_seller@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Tiga",
            "phone": "081234567893",
            "store_name": "Pizza Gaza Cabang 3",
            "store_slug": "pizza-gaza-cabang-3",
        },
    )
    token = reg_res.json()["access_token"]
    store_id = reg_res.json()["store"]["id"]
    headers_seller = {"Authorization": f"Bearer {token}"}

    # Product 1: Rp30.000, stock 15
    p1_res = client.post(
        "/api/v1/products",
        json={"name": "Pizza Margherita", "price": 30000, "stock": 15, "category": "Pizza"},
        headers=headers_seller,
    )
    p1_id = p1_res.json()["id"]

    # Product 2: Rp25.000, stock 10
    p2_res = client.post(
        "/api/v1/products",
        json={"name": "Garlic Bread Special", "price": 25000, "stock": 10, "category": "Snack"},
        headers=headers_seller,
    )
    p2_id = p2_res.json()["id"]

    # 1. Pembeli guest checkout 2 produk -> Total harga dikalkulasi murni dari harga database server
    # Percobaan manipulasi harga di payload diabaikan oleh sistem
    checkout_payload = {
        "store_id": store_id,
        "customer_name": "Budi Pembeli",
        "customer_phone": "081299887766",
        "customer_address": "Jl. Kaliurang KM 8, Sleman",
        "items": [
            {"product_id": p1_id, "quantity": 2, "price": 500},
            {"product_id": p2_id, "quantity": 3, "price": 1000},
        ],
    }
    co_res = client.post(
        "/api/v1/orders/checkout",
        json=checkout_payload,
        headers={"X-Session-ID": "guest-guard-session"},
    )
    assert co_res.status_code == 201
    co_data = co_res.json()
    # Kalkulasi server: (30.000 * 2) + (25.000 * 3) = 60.000 + 75.000 = 135.000
    assert co_data["total_amount"] == 135000
    assert len(co_data["items"]) == 2

    # 2. Penolakan jika stok tidak mencukupi (kuantitas > stok) -> HTTP 400
    # Sisa stok p2 saat ini: 10 - 3 = 7. Coba beli 10 units:
    over_stock_payload = {
        "store_id": store_id,
        "customer_name": "Tamak Pembeli",
        "customer_phone": "081299887766",
        "customer_address": "Jl. Kaliurang KM 8, Sleman",
        "items": [{"product_id": p2_id, "quantity": 10}],
    }
    over_stock_res = client.post("/api/v1/orders/checkout", json=over_stock_payload)
    assert over_stock_res.status_code == 400
    assert "stok" in over_stock_res.json()["detail"].lower() or "stock" in over_stock_res.json()["detail"].lower()

    # 3. Penolakan jika kuantitas <= 0 -> HTTP 422
    zero_qty_payload = {
        "store_id": store_id,
        "customer_name": "Zero Pembeli",
        "customer_phone": "081299887766",
        "customer_address": "Jl. Kaliurang KM 8, Sleman",
        "items": [{"product_id": p1_id, "quantity": 0}],
    }
    zero_qty_res = client.post("/api/v1/orders/checkout", json=zero_qty_payload)
    assert zero_qty_res.status_code == 422

    neg_qty_payload = {
        "store_id": store_id,
        "customer_name": "Negative Pembeli",
        "customer_phone": "081299887766",
        "customer_address": "Jl. Kaliurang KM 8, Sleman",
        "items": [{"product_id": p1_id, "quantity": -3}],
    }
    neg_qty_res = client.post("/api/v1/orders/checkout", json=neg_qty_payload)
    assert neg_qty_res.status_code == 422


def test_scenario_4_multi_tenant_data_isolation(client: TestClient):
    """
    Skenario 4: Isolasi Data Multi-Tenant Toko.
    - Buat 2 seller berbeda (Toko A dan Toko B).
    - Seller Toko A tidak bisa melihat pesanan Toko B (GET /api/v1/orders hanya mengembalikan pesanan Toko A).
    - Seller Toko A tidak bisa mengupdate produk atau status pesanan milik Toko B (HTTP 403 atau 404).
    """
    # 1. Buat 2 seller berbeda (Toko A dan Toko B)
    seller_a = client.post(
        "/api/v1/auth/register",
        json={
            "email": "seller_a@tenant.test",
            "password": "password123",
            "full_name": "Owner Toko A",
            "phone": "081111111111",
            "store_name": "Toko A",
            "store_slug": "toko-a-isolated",
        },
    ).json()
    token_a = seller_a["access_token"]
    store_a_id = seller_a["store"]["id"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    seller_b = client.post(
        "/api/v1/auth/register",
        json={
            "email": "seller_b@tenant.test",
            "password": "password123",
            "full_name": "Owner Toko B",
            "phone": "082222222222",
            "store_name": "Toko B",
            "store_slug": "toko-b-isolated",
        },
    ).json()
    token_b = seller_b["access_token"]
    store_b_id = seller_b["store"]["id"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Toko A membuat Produk A
    prod_a_id = client.post(
        "/api/v1/products",
        json={"name": "Produk Eksklusif Toko A", "price": 45000, "stock": 10, "category": "Makanan"},
        headers=headers_a,
    ).json()["id"]

    # Toko B membuat Produk B
    prod_b_id = client.post(
        "/api/v1/products",
        json={"name": "Produk Rahasia Toko B", "price": 55000, "stock": 15, "category": "Makanan"},
        headers=headers_b,
    ).json()["id"]

    # Pesanan untuk Toko A
    order_a_id = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_a_id,
            "customer_name": "Pelanggan A",
            "customer_phone": "0812345678",
            "customer_address": "Alamat A",
            "items": [{"product_id": prod_a_id, "quantity": 1}],
        },
    ).json()["id"]

    # Pesanan untuk Toko B
    order_b_id = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_b_id,
            "customer_name": "Pelanggan B",
            "customer_phone": "0823456789",
            "customer_address": "Alamat B",
            "items": [{"product_id": prod_b_id, "quantity": 1}],
        },
    ).json()["id"]

    # 2. Seller Toko A tidak bisa melihat pesanan Toko B
    orders_a_res = client.get("/api/v1/orders", headers=headers_a)
    assert orders_a_res.status_code == 200
    orders_a_list = orders_a_res.json()
    order_a_ids = [o["id"] for o in orders_a_list]
    assert order_a_id in order_a_ids
    assert order_b_id not in order_a_ids

    # The public popularity list and authenticated dashboard use the same store boundaries.
    for store_id, product_id, other_product_id, headers in (
        (store_a_id, prod_a_id, prod_b_id, headers_a),
        (store_b_id, prod_b_id, prod_a_id, headers_b),
    ):
        popular = client.get(f"/api/v1/recommendations/{store_id}/popular")
        assert popular.status_code == 200
        assert [item["id"] for item in popular.json()["recommendations"]] == [product_id]

        summary = client.get("/api/v1/analytics/seller/summary", headers=headers)
        assert summary.status_code == 200
        assert summary.json()["total_orders"] == 1
        assert [item["product_id"] for item in summary.json()["top_products"]] == [product_id]

        deep_dive = client.get("/api/v1/analytics/seller/deep-dive", headers=headers)
        assert deep_dive.status_code == 200
        assert deep_dive.json()["store_id"] == store_id
        assert sum(cell["order_count"] for cell in deep_dive.json()["heatmap"]) == 1

    # Past cart additions affect personalized fallback but never the public ranking.
    buyer_headers = {"X-Session-ID": "tenant-a-cart"}
    event = client.post(
        "/api/v1/events",
        json={"store_id": store_a_id, "product_id": prod_a_id, "jenis": "ADD_TO_CART"},
        headers=buyer_headers,
    )
    assert event.status_code == 201
    fallback = client.get(
        f"/api/v1/recommendations/{store_a_id}?strategy=POPULARITY_FALLBACK",
        headers=buyer_headers,
    )
    assert fallback.status_code == 200
    assert fallback.json()["recommendations"] == []
    public_ranking = client.get(f"/api/v1/recommendations/{store_a_id}/popular", headers=buyer_headers)
    assert [item["id"] for item in public_ranking.json()["recommendations"]] == [prod_a_id]

    # A rejected order is removed from the public ranking.
    rejected = client.patch(f"/api/v1/orders/{order_b_id}/status", json={"status": "DITOLAK"}, headers=headers_b)
    assert rejected.status_code == 200
    assert client.get(f"/api/v1/recommendations/{store_b_id}/popular").json()["recommendations"] == []

    # 3. Seller Toko A tidak bisa mengupdate produk milik Toko B (HTTP 403 atau 404)
    tamper_prod_res = client.put(
        f"/api/v1/products/{prod_b_id}",
        json={"price": 1000, "stock": 99},
        headers=headers_a,
    )
    assert tamper_prod_res.status_code in (403, 404)

    # 4. Seller Toko A tidak bisa mengupdate status pesanan milik Toko B (HTTP 403 atau 404)
    tamper_order_res = client.patch(
        f"/api/v1/orders/{order_b_id}/status",
        json={"status": "DIKONFIRMASI"},
        headers=headers_a,
    )
    assert tamper_order_res.status_code in (403, 404)


def test_scenario_5_order_status_workflow_and_stock_rollback(client: TestClient):
    """
    Skenario 5: Alur Status Pesanan & Rollback Stok Otomatis.
    - Checkout pesanan -> Status awal MENUNGGU_KONFIRMASI, stok produk berkurang.
    - Seller konfirmasi -> Status berubah jadi DIKONFIRMASI.
    - Seller tolak pesanan (status = DITOLAK) -> Stok produk otomatis dikembalikan (restored) ke jumlah semula!
    - Seller selesaikan pesanan -> Status SELESAI.
    """
    seller = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario5_seller@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Lima",
            "phone": "081234567895",
            "store_name": "Pizza Gaza Cabang 5",
            "store_slug": "pizza-gaza-cabang-5",
        },
    ).json()
    token = seller["access_token"]
    store_id = seller["store"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    # Produk dengan stok awal = 20
    prod = client.post(
        "/api/v1/products",
        json={"name": "Pizza Roll Gaza", "price": 30000, "stock": 20, "category": "Pizza"},
        headers=headers,
    ).json()
    prod_id = prod["id"]

    # 1. Checkout pesanan 1 -> Status MENUNGGU_KONFIRMASI, stok 20 -> 15
    co_res1 = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Pelanggan Roll",
            "customer_phone": "0812345678",
            "customer_address": "Jl. Ring Road Utara",
            "items": [{"product_id": prod_id, "quantity": 5}],
        },
    )
    assert co_res1.status_code == 201
    order1 = co_res1.json()
    order1_id = order1["id"]
    assert order1["status"] == "MENUNGGU_KONFIRMASI"

    # Verifikasi stok berkurang menjadi 15
    prod_check1 = client.get(f"/api/v1/products/{prod_id}", headers=headers).json()
    assert prod_check1["stock"] == 15

    # 2. Seller konfirmasi -> Status berubah jadi DIKONFIRMASI
    conf_res = client.patch(
        f"/api/v1/orders/{order1_id}/status",
        json={"status": "DIKONFIRMASI"},
        headers=headers,
    )
    assert conf_res.status_code == 200
    assert conf_res.json()["status"] == "DIKONFIRMASI"

    # 3. Seller selesaikan pesanan -> Status SELESAI
    comp_res = client.patch(
        f"/api/v1/orders/{order1_id}/status",
        json={"status": "SELESAI"},
        headers=headers,
    )
    assert comp_res.status_code == 200
    assert comp_res.json()["status"] == "SELESAI"

    # 4. Checkout pesanan 2 untuk menguji rollback stok saat ditolak (kuantitas 4, stok 15 -> 11)
    co_res2 = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Pelanggan Cancel",
            "customer_phone": "0819876543",
            "customer_address": "Jl. Kaliurang KM 10",
            "items": [{"product_id": prod_id, "quantity": 4}],
        },
    )
    assert co_res2.status_code == 201
    order2_id = co_res2.json()["id"]

    prod_check2 = client.get(f"/api/v1/products/{prod_id}", headers=headers).json()
    assert prod_check2["stock"] == 11

    # 5. Seller tolak pesanan (status = DITOLAK) -> Stok produk otomatis dikembalikan (restored) ke 15!
    reject_res = client.patch(
        f"/api/v1/orders/{order2_id}/status",
        json={"status": "DITOLAK"},
        headers=headers,
    )
    assert reject_res.status_code == 200
    assert reject_res.json()["status"] == "DITOLAK"

    prod_restored = client.get(f"/api/v1/products/{prod_id}", headers=headers).json()
    assert prod_restored["stock"] == 15


def test_scenario_6_ai_promotions_catalog_validation(client: TestClient):
    """
    Skenario 6: Validasi Katalog Promosi AI.
    - Generate materi promosi AI untuk produk tertentu -> Teks hasil wajib memuat nama produk dan harga katalog riil.
    - Penolakan generate promosi jika produk milik toko lain -> HTTP 404 / 403.
    """
    seller_a = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario6_a@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Enam A",
            "phone": "081234567896",
            "store_name": "Toko Promosi A",
            "store_slug": "toko-promosi-a",
        },
    ).json()
    token_a = seller_a["access_token"]
    store_a_id = seller_a["store"]["id"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    seller_b = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario6_b@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Enam B",
            "phone": "081234567897",
            "store_name": "Toko Promosi B",
            "store_slug": "toko-promosi-b",
        },
    ).json()
    store_b_id = seller_b["store"]["id"]

    # Produk Toko A: Rp50.000
    prod_a = client.post(
        "/api/v1/products",
        json={"name": "Pizza Super Supreme A", "price": 50000, "stock": 20, "category": "Pizza"},
        headers=headers_a,
    ).json()
    prod_a_id = prod_a["id"]

    # 1. Generate promosi AI -> Teks memuat nama produk dan harga katalog riil
    promo_payload = {
        "store_id": store_a_id,
        "product_id": prod_a_id,
        "channel": "WHATSAPP_STATUS",
        "custom_note": "Promo akhir pekan",
    }
    promo_res = client.post("/api/v1/promotions/generate", json=promo_payload, headers=headers_a)
    assert promo_res.status_code == 200
    promo_data = promo_res.json()
    assert "Pizza Super Supreme A" in promo_data["generated_text"]
    assert "50" in promo_data["generated_text"] or "50.000" in promo_data["generated_text"]

    # 2. Penolakan generate promosi jika produk milik toko lain -> HTTP 404 / 403
    # Seller A generate untuk store B
    foreign_store_payload = {
        "store_id": store_b_id,
        "product_id": None,
        "channel": "WHATSAPP_STATUS",
    }
    foreign_res = client.post("/api/v1/promotions/generate", json=foreign_store_payload, headers=headers_a)
    assert foreign_res.status_code == 403


def test_scenario_7_catalog_search_and_filtering(client: TestClient):
    """
    Skenario 7: Pencarian & Pemfilteran Katalog Publik.
    - Pencarian katalog dengan keyword yang cocok -> Mengembalikan produk sesuai.
    - Filter kategori tertentu -> Hanya menampilkan produk dalam kategori tersebut.
    - Pencarian dengan kata kunci yang tidak ada -> Mengembalikan array kosong dengan HTTP 200.
    """
    seller = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario7_seller@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Tujuh",
            "phone": "081234567898",
            "store_name": "Katalog Pizza Gaza 7",
            "store_slug": "katalog-pizza-gaza-7",
        },
    ).json()
    token = seller["access_token"]
    slug = seller["store"]["slug"]
    headers = {"Authorization": f"Bearer {token}"}

    # Buat 3 produk berbeda kategori
    client.post(
        "/api/v1/products",
        json={
            "name": "Pizza Tuna Melt",
            "description": "Tuna lezat dengan lelehan keju mozarella",
            "price": 55000,
            "stock": 10,
            "category": "Pizza",
            "taste_profile": "Gurih, Seafood",
            "main_ingredients": "Tuna, Keju Mozarella, Jagung",
        },
        headers=headers,
    )
    client.post(
        "/api/v1/products",
        json={
            "name": "Pizza Pepperoni Special",
            "description": "Pepperoni sapi pilihan berpadu saus tomat",
            "price": 60000,
            "stock": 15,
            "category": "Pizza",
            "taste_profile": "Gurih, Pedas Ringan",
            "main_ingredients": "Pepperoni, Keju, Saus Tomat",
        },
        headers=headers,
    )
    client.post(
        "/api/v1/products",
        json={
            "name": "Es Jeruk Peras Murni",
            "description": "Jeruk peras segar dingin",
            "price": 12000,
            "stock": 25,
            "category": "Minuman",
            "taste_profile": "Manis, Asam Segar",
            "main_ingredients": "Jeruk, Es, Gula Asli",
        },
        headers=headers,
    )

    # 1. Pencarian katalog dengan keyword yang cocok -> Mengembalikan produk sesuai
    search_res = client.get(f"/api/v1/stores/{slug}/products?search=Tuna")
    assert search_res.status_code == 200
    search_data = search_res.json()
    assert search_data["total"] >= 1
    assert any("Tuna" in p["name"] for p in search_data["items"])
    assert all("Es Jeruk" not in p["name"] for p in search_data["items"])

    # 2. Filter kategori tertentu -> Hanya menampilkan produk dalam kategori tersebut
    cat_res = client.get(f"/api/v1/stores/{slug}/products?category=Minuman")
    assert cat_res.status_code == 200
    cat_data = cat_res.json()
    assert cat_data["total"] == 1
    assert cat_data["items"][0]["name"] == "Es Jeruk Peras Murni"
    assert cat_data["items"][0]["category"] == "Minuman"

    # 3. Pencarian dengan kata kunci yang tidak ada -> Mengembalikan array kosong dengan HTTP 200
    empty_res = client.get(f"/api/v1/stores/{slug}/products?search=KataKunciTakPernahAda123")
    assert empty_res.status_code == 200
    empty_data = empty_res.json()
    assert empty_data["total"] == 0
    assert empty_data["items"] == []


def test_scenario_8_recommendations_personal_and_fallback(client: TestClient):
    """
    Skenario 8: Mesin Rekomendasi Personal & Fallback Populer.
    - Konsumen baru tanpa riwayat interaksi -> Menerima rekomendasi menu terpopuler.
    - Konsumen dengan riwayat interaksi/keranjang -> Menerima rekomendasi item-based/collaborative.
    - Menu yang sudah pernah dibeli tidak direkomendasikan ulang.
    """
    seller = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario8_seller@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Delapan",
            "phone": "081234567888",
            "store_name": "Rekomendasi Store 8",
            "store_slug": "rekomendasi-store-8",
        },
    ).json()
    store_id = seller["store"]["id"]
    headers_seller = {"Authorization": f"Bearer {seller['access_token']}"}

    # Buat 3 produk
    p1 = client.post(
        "/api/v1/products",
        json={"name": "Menu Populer Pizza", "price": 50000, "stock": 30, "category": "Pizza"},
        headers=headers_seller,
    ).json()
    p2 = client.post(
        "/api/v1/products",
        json={"name": "Menu Pelengkap Bread", "price": 20000, "stock": 30, "category": "Snack"},
        headers=headers_seller,
    ).json()
    p3 = client.post(
        "/api/v1/products",
        json={"name": "Menu Minuman Soda", "price": 15000, "stock": 30, "category": "Minuman"},
        headers=headers_seller,
    ).json()

    # Buat pesanan awal agar p1 memiliki tingkat penjualan tertinggi (populer: 10 qty)
    order_pop = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Initial Buyer",
            "customer_phone": "08123450000",
            "customer_address": "Alamat Populer",
            "items": [{"product_id": p1["id"], "quantity": 10}],
        },
    ).json()
    client.patch(
        f"/api/v1/orders/{order_pop['id']}/status",
        json={"status": "SELESAI"},
        headers=headers_seller,
    )

    old_artifacts = getattr(app.state, "rec_artifacts", None)
    try:
        # 1. Konsumen baru tanpa riwayat interaksi -> Menerima rekomendasi menu terpopuler
        app.state.rec_artifacts = None
        rec_new_res = client.get(f"/api/v1/recommendations/{store_id}?k=3")
        assert rec_new_res.status_code == 200
        rec_new_data = rec_new_res.json()
        assert rec_new_data["strategy_used"] == "POPULARITY_FALLBACK"
        assert len(rec_new_data["recommendations"]) >= 1
        assert rec_new_data["recommendations"][0]["id"] == p1["id"]

        # 2. Konsumen dengan riwayat interaksi/keranjang -> Menerima rekomendasi item-based
        pids = [p1["id"], p2["id"], p3["id"]]
        matrix = np.array([
            [1.0, 0.1, 0.1],
            [0.1, 1.0, 0.95],
            [0.1, 0.95, 1.0],
        ], dtype=np.float32)

        app.state.rec_artifacts = {
            "cosine_similarity": {
                "product_ids": pids,
                "product_indices": {pid: i for i, pid in enumerate(pids)},
                "matrix": matrix,
            },
            "svd_model": None,
        }

        session_user = "user-cart-history-session-8"
        # User berinteraksi dengan p2 (ADD_TO_CART)
        client.post(
            "/api/v1/events",
            json={"store_id": store_id, "product_id": p2["id"], "jenis": "ADD_TO_CART"},
            headers={"X-Session-ID": session_user},
        )

        rec_pers_res = client.get(
            f"/api/v1/recommendations/{store_id}?k=2",
            headers={"X-Session-ID": session_user},
        )
        assert rec_pers_res.status_code == 200
        rec_pers_data = rec_pers_res.json()
        assert rec_pers_data["strategy_used"] in ("ITEM_BASED_COSINE", "COLLABORATIVE_SVD")
        pers_rec_ids = [r["id"] for r in rec_pers_data["recommendations"]]
        # p3 memiliki kesamaan tinggi dengan p2 sehingga direkomendasikan
        assert p3["id"] in pers_rec_ids

        # 3. Menu yang sudah pernah dibeli tidak direkomendasikan ulang
        client.post(
            "/api/v1/orders/checkout",
            json={
                "store_id": store_id,
                "customer_name": "Returning Customer 8",
                "customer_phone": "081299998888",
                "customer_address": "Jl. Kaliurang KM 5",
                "items": [{"product_id": p3["id"], "quantity": 1}],
            },
            headers={"X-Session-ID": session_user},
        )

        rec_after_buy_res = client.get(
            f"/api/v1/recommendations/{store_id}?k=4",
            headers={"X-Session-ID": session_user},
        )
        assert rec_after_buy_res.status_code == 200
        rec_after_ids = [r["id"] for r in rec_after_buy_res.json()["recommendations"]]
        # p3 tidak boleh muncul lagi karena sudah dibeli
        assert p3["id"] not in rec_after_ids

    finally:
        app.state.rec_artifacts = old_artifacts


def test_scenario_9_ai_services_graceful_fallback(client: TestClient):
    """
    Skenario 9: Ketahanan Layanan AI & Graceful Fallback.
    - Simulasi layanan AI gagal (error/kuota habis) atau belum diatur
      -> Sistem tetap mengembalikan HTTP 200 dengan sumber RULE_BASED_FALLBACK yang memuat nama dan harga menu.
    """
    seller = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario9_seller@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Sembilan",
            "phone": "081234567899",
            "store_name": "Toko Fallback 9",
            "store_slug": "toko-fallback-9",
        },
    ).json()
    token = seller["access_token"]
    store_id = seller["store"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    prod = client.post(
        "/api/v1/products",
        json={
            "name": "Pizza Sambal Matah",
            "description": "Pizza perpaduan rempah khas Bali",
            "price": 48000,
            "stock": 20,
            "category": "Pizza",
        },
        headers=headers,
    ).json()
    prod_id = prod["id"]

    # 1. Simulasi layanan AI gagal (mis. kuota model habis, layanan error 503)
    import httpx
    from app.config import get_settings

    settings = get_settings()
    old_url, old_key = settings.AI_SERVICE_URL, settings.AI_SERVICE_KEY
    try:
        settings.AI_SERVICE_URL, settings.AI_SERVICE_KEY = "https://ai.test", "k" * 40
        with patch(
            "app.common.ai_client.httpx.post",
            return_value=httpx.Response(503, json={"detail": "Quota exceeded"}),
        ):
            res = client.post(
                "/api/v1/promotions/generate",
                json={
                    "store_id": store_id,
                    "product_id": prod_id,
                    "channel": "WHATSAPP_STATUS",
                    "custom_note": "Spesial promo hari ini",
                },
                headers=headers,
            )
            assert res.status_code == 200
            data = res.json()
            assert data["source"] == "RULE_BASED_FALLBACK"
            assert "Pizza Sambal Matah" in data["generated_text"]
            assert "48" in data["generated_text"] or "48.000" in data["generated_text"]
    finally:
        settings.AI_SERVICE_URL, settings.AI_SERVICE_KEY = old_url, old_key

    # 2. Simulasi layanan AI belum diatur (AI_SERVICE_URL kosong)
    res_empty = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": store_id,
            "product_id": prod_id,
            "channel": "INSTAGRAM_CAPTION",
        },
        headers=headers,
    )
    assert res_empty.status_code == 200
    data_empty = res_empty.json()
    assert data_empty["source"] == "RULE_BASED_FALLBACK"
    assert "Pizza Sambal Matah" in data_empty["generated_text"]
    assert "48" in data_empty["generated_text"] or "48.000" in data_empty["generated_text"]


def test_scenario_10_seller_dashboard_metrics_accuracy(client: TestClient):
    """
    Skenario 10: Akurasi Metrik Dashboard & Analitik Penjualan.
    - Metrik omzet, jumlah pesanan, dan menu terlaris di GET /api/v1/analytics/seller/summary
      akurat dan mengecualikan pesanan yang berstatus DITOLAK.
    """
    seller = client.post(
        "/api/v1/auth/register",
        json={
            "email": "scenario10_seller@pizzagaza.test",
            "password": "password123",
            "full_name": "Seller Sepuluh",
            "phone": "081234567810",
            "store_name": "Metrik Akurat Store",
            "store_slug": "metrik-akurat-store",
        },
    ).json()
    token = seller["access_token"]
    store_id = seller["store"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    # Produk 1: Pizza Juara (Rp50.000)
    p1 = client.post(
        "/api/v1/products",
        json={"name": "Pizza Juara", "price": 50000, "stock": 50, "category": "Pizza"},
        headers=headers,
    ).json()
    # Produk 2: Pizza Ghost (Rp70.000)
    p2 = client.post(
        "/api/v1/products",
        json={"name": "Pizza Ghost", "price": 70000, "stock": 50, "category": "Pizza"},
        headers=headers,
    ).json()

    # Order 1: 2 unit Pizza Juara -> SELESAI (Omzet: Rp100.000)
    # Alur transisi valid: MENUNGGU_KONFIRMASI -> DIKONFIRMASI -> SELESAI
    o1 = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Buyer 1",
            "customer_phone": "08123451111",
            "customer_address": "Alamat 1",
            "items": [{"product_id": p1["id"], "quantity": 2}],
        },
    ).json()
    client.patch(f"/api/v1/orders/{o1['id']}/status", json={"status": "DIKONFIRMASI"}, headers=headers)
    client.patch(f"/api/v1/orders/{o1['id']}/status", json={"status": "SELESAI"}, headers=headers)

    # Order 2: 1 unit Pizza Juara -> DIKONFIRMASI (Omzet: Rp50.000)
    o2 = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Buyer 2",
            "customer_phone": "08123452222",
            "customer_address": "Alamat 2",
            "items": [{"product_id": p1["id"], "quantity": 1}],
        },
    ).json()
    client.patch(f"/api/v1/orders/{o2['id']}/status", json={"status": "DIKONFIRMASI"}, headers=headers)

    # Order 3: 5 unit Pizza Ghost -> DITOLAK (Rp350.000) -> WAJIB DIKECUALIKAN DARI OMZET & TOP MENU!
    o3 = client.post(
        "/api/v1/orders/checkout",
        json={
            "store_id": store_id,
            "customer_name": "Buyer 3",
            "customer_phone": "08123453333",
            "customer_address": "Alamat 3",
            "items": [{"product_id": p2["id"], "quantity": 5}],
        },
    ).json()
    client.patch(f"/api/v1/orders/{o3['id']}/status", json={"status": "DITOLAK"}, headers=headers)

    # Ambil Ringkasan Analitik Seller
    res = client.get("/api/v1/analytics/seller/summary", headers=headers)
    assert res.status_code == 200
    summary = res.json()

    # Total Omzet hanya pesanan SELESAI = 100.000 (DIKONFIRMASI Rp50.000 dan DITOLAK Rp350.000 tidak dihitung)
    assert summary["total_revenue"] == 100000
    # Total Pesanan: 3 pesanan masuk
    assert summary["total_orders"] == 3
    assert summary["completed_orders"] == 1
    # Menu Terlaris: Pizza Juara (3 unit valid), bukan Pizza Ghost
    assert summary["top_selling_product"] == "Pizza Juara"
    # Rejection rate: 1 ditolak / 3 pesanan = 33.3%
    assert summary["rejection_rate"] == 33.3


def test_scenario_11_full_lifecycle_e2e(client: TestClient):
    """
    Skenario 11: Uji Siklus Hidup Utuh Sistem (End-to-End Complete Lifecycle).
    Alur utuh dari hulu ke hilir:
      1. Konsumen membuka katalog (GET /api/v1/stores/{slug}/products).
      2. Konsumen melihat menu (kirim event VIEW ke POST /api/v1/events).
      3. Konsumen menambah ke keranjang (kirim event ADD_TO_CART).
      4. Konsumen checkout order (stok terpotong, terima whatsapp_redirect_url dengan nomor seller terformat).
      5. Konsumen cek status di GET /api/v1/orders/{order_id}.
      6. Seller login dan melihat pesanan baru di dashboard.
      7. Seller konfirmasi pesanan (DIKONFIRMASI).
      8. Dashboard analitik seller langsung merefleksikan omzet baru.
    """
    # 0. Setup toko dan produk Pizza Gaza Yogyakarta
    seller_reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "kiki.owner@pizzagaza.id",
            "password": "gazapassword2026",
            "full_name": "Kiki Barkiah",
            "phone": "081234567800",
            "store_name": "Pizza Gaza Yogyakarta",
            "store_slug": "pizza-gaza-jogja-e2e",
            "address": "Jl. Kaliurang KM 5, Sleman",
        },
    ).json()
    store_slug = seller_reg["store"]["slug"]
    store_id = seller_reg["store"]["id"]
    seller_token = seller_reg["access_token"]
    seller_headers = {"Authorization": f"Bearer {seller_token}"}

    prod_res = client.post(
        "/api/v1/products",
        json={
            "name": "Pizza Spesial Gaza Beef",
            "description": "Pizza premium dengan topping daging sapi rempah khas Gaza",
            "price": 65000,
            "stock": 20,
            "category": "Pizza",
        },
        headers=seller_headers,
    )
    assert prod_res.status_code == 201
    prod_id = prod_res.json()["id"]

    consumer_session = "consumer-lifecycle-session-11"
    consumer_headers = {"X-Session-ID": consumer_session}

    # Step 1: Konsumen membuka katalog (GET /api/v1/stores/{slug}/products)
    cat_res = client.get(f"/api/v1/stores/{store_slug}/products")
    assert cat_res.status_code == 200
    cat_data = cat_res.json()
    assert cat_data["total"] >= 1
    assert any(p["id"] == prod_id for p in cat_data["items"])

    # Step 2: Konsumen melihat menu (kirim event VIEW ke POST /api/v1/events)
    view_res = client.post(
        "/api/v1/events",
        json={"store_id": store_id, "product_id": prod_id, "jenis": "VIEW"},
        headers=consumer_headers,
    )
    assert view_res.status_code == 201
    assert view_res.json()["jenis"] == "VIEW"

    # Step 3: Konsumen menambah ke keranjang (kirim event ADD_TO_CART)
    cart_res = client.post(
        "/api/v1/events",
        json={"store_id": store_id, "product_id": prod_id, "jenis": "ADD_TO_CART"},
        headers=consumer_headers,
    )
    assert cart_res.status_code == 201
    assert cart_res.json()["jenis"] == "ADD_TO_CART"

    # Step 4: Konsumen checkout order (stok terpotong, terima whatsapp_redirect_url dengan nomor seller terformat)
    co_payload = {
        "store_id": store_id,
        "customer_name": "Ahmad Fauzi",
        "customer_phone": "081398765432",
        "customer_address": "Jl. Gejayan No. 15, Sleman",
        "notes": "Tolong dipotong jadi 8 slice",
        "items": [{"product_id": prod_id, "quantity": 2}],
    }
    co_res = client.post("/api/v1/orders/checkout", json=co_payload, headers=consumer_headers)
    assert co_res.status_code == 201
    order_data = co_res.json()
    order_id = order_data["id"]
    assert order_data["total_amount"] == 130000
    assert order_data["status"] == "MENUNGGU_KONFIRMASI"
    assert "whatsapp_redirect_url" in order_data
    assert "https://wa.me/6281234567800" in order_data["whatsapp_redirect_url"]

    # Stok produk berkurang dari 20 menjadi 18
    prod_after_co = client.get(f"/api/v1/products/{prod_id}", headers=seller_headers).json()
    assert prod_after_co["stock"] == 18

    # Step 5: Konsumen cek status di GET /api/v1/orders/{order_id}
    status_res = client.get(f"/api/v1/orders/{order_id}")
    assert status_res.status_code == 200
    status_data = status_res.json()
    assert status_data["id"] == order_id
    assert status_data["customer_name"] == "Ahmad Fauzi"
    assert status_data["status"] == "MENUNGGU_KONFIRMASI"
    assert status_data["total_amount"] == 130000

    # Step 6: Seller login dan melihat pesanan baru di dashboard
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "kiki.owner@pizzagaza.id", "password": "gazapassword2026"},
    )
    assert login_res.status_code == 200
    active_token = login_res.json()["access_token"]
    auth_headers = {"Authorization": f"Bearer {active_token}"}

    seller_orders_res = client.get("/api/v1/orders", headers=auth_headers)
    assert seller_orders_res.status_code == 200
    orders_list = seller_orders_res.json()
    assert any(o["id"] == order_id for o in orders_list)

    # Step 7: Seller konfirmasi pesanan (DIKONFIRMASI)
    confirm_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": "DIKONFIRMASI"},
        headers=auth_headers,
    )
    assert confirm_res.status_code == 200
    assert confirm_res.json()["status"] == "DIKONFIRMASI"

    # Step 8: Dashboard langsung mencatat pesanan baru; omzet baru bertambah setelah pesanan SELESAI
    analytics_res = client.get("/api/v1/analytics/seller/summary", headers=auth_headers)
    assert analytics_res.status_code == 200
    analytics_data = analytics_res.json()
    assert analytics_data["total_revenue"] == 0
    assert analytics_data["total_orders"] == 1
    assert analytics_data["top_selling_product"] == "Pizza Spesial Gaza Beef"

    # Step 9: Seller menandai pesanan SELESAI; omzet dashboard ikut bertambah
    done_res = client.patch(
        f"/api/v1/orders/{order_id}/status",
        json={"status": "SELESAI"},
        headers=auth_headers,
    )
    assert done_res.status_code == 200
    analytics_data = client.get("/api/v1/analytics/seller/summary", headers=auth_headers).json()
    assert analytics_data["total_revenue"] == 130000
    assert analytics_data["completed_orders"] == 1

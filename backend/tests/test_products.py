import pytest
from fastapi.testclient import TestClient


def register_seller(client: TestClient, email: str, store_slug: str, store_name: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "password123",
            "full_name": f"Owner {store_name}",
            "phone": "081234567890",
            "store_name": store_name,
            "store_slug": store_slug,
            "address": "Jl. Kaliurang KM 5, Sleman, Yogyakarta",
        },
    )
    assert res.status_code == 201
    return res.json()


def test_public_store_endpoints(client: TestClient):
    # Register a store
    seller_data = register_seller(
        client,
        email="pizzagaza@example.com",
        store_slug="pizza-gaza",
        store_name="Pizza Gaza Yogyakarta",
    )
    store = seller_data["store"]

    # 1. GET /api/v1/stores/{slug} -> 200
    res = client.get(f"/api/v1/stores/{store['slug']}")
    assert res.status_code == 200
    data = res.json()
    assert data["id"] == store["id"]
    assert data["name"] == "Pizza Gaza Yogyakarta"
    assert data["slug"] == "pizza-gaza"
    assert data["phone"] == "081234567890"
    assert data["address"] == "Jl. Kaliurang KM 5, Sleman, Yogyakarta"
    assert "user_id" not in data  # Sensitive data omitted

    # 2. GET /api/v1/stores/non-existent-store -> 404
    res_404 = client.get("/api/v1/stores/non-existent-store")
    assert res_404.status_code == 404
    assert "not found" in res_404.json()["detail"].lower()


def test_seller_product_crud_flow(client: TestClient):
    seller = register_seller(client, "crud_seller@example.com", "crud-store", "CRUD Store")
    token = seller["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. CREATE product
    create_payload = {
        "name": "Pizza Meat Lovers",
        "description": "Topping daging sapi cincang, sosis, dan keju mozarella melimpah",
        "price": 65000,
        "stock": 25,
        "category": "Pizza",
        "taste_profile": "Savory, Cheesy, Smoky",
        "main_ingredients": "Tepung gandum, Mozarella, Daging Sapi, Saus Tomat Spesial",
        "image_url": "https://images.unsplash.com/photo-1513104890138-7c749659a591",
        "is_active": True,
    }
    res_create = client.post("/api/v1/products", json=create_payload, headers=headers)
    assert res_create.status_code == 201
    created = res_create.json()
    assert created["id"] is not None
    assert created["store_id"] == seller["store"]["id"]
    assert created["name"] == "Pizza Meat Lovers"
    assert created["price"] == 65000
    assert created["stock"] == 25
    assert created["category"] == "Pizza"
    product_id = created["id"]

    # 2. GET single product
    res_get = client.get(f"/api/v1/products/{product_id}", headers=headers)
    assert res_get.status_code == 200
    assert res_get.json()["id"] == product_id

    # 3. LIST seller products
    res_list = client.get("/api/v1/products", headers=headers)
    assert res_list.status_code == 200
    list_data = res_list.json()
    assert list_data["total"] >= 1
    assert any(p["id"] == product_id for p in list_data["items"])

    # 4. UPDATE product
    update_payload = {
        "price": 70000,
        "stock": 30,
        "name": "Pizza Meat Lovers Special",
    }
    res_update = client.put(f"/api/v1/products/{product_id}", json=update_payload, headers=headers)
    assert res_update.status_code == 200
    updated = res_update.json()
    assert updated["price"] == 70000
    assert updated["stock"] == 30
    assert updated["name"] == "Pizza Meat Lovers Special"
    assert updated["category"] == "Pizza"  # Unchanged

    # 5. DELETE product
    res_delete = client.delete(f"/api/v1/products/{product_id}", headers=headers)
    assert res_delete.status_code in (200, 204)

    # 6. Verify deleted
    res_get_deleted = client.get(f"/api/v1/products/{product_id}", headers=headers)
    assert res_get_deleted.status_code == 404


def test_public_product_listing_and_filtering(client: TestClient):
    seller = register_seller(client, "public_seller@example.com", "filter-store", "Filter Store")
    token = seller["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create 3 products: 2 active (different categories), 1 inactive
    p1 = {
        "name": "Pizza Gaza Supreme",
        "description": "Signature pizza dengan rempah Gaza otentik",
        "price": 75000,
        "stock": 10,
        "category": "Pizza",
        "is_active": True,
    }
    p2 = {
        "name": "Frozen Dough Gaza",
        "description": "Adonan pizza beku siap panggang praktis di rumah",
        "price": 35000,
        "stock": 50,
        "category": "Frozen Food",
        "is_active": True,
    }
    p3 = {
        "name": "Pizza Rahasia (Arsip)",
        "description": "Resep eksperimental belum dirilis",
        "price": 99000,
        "stock": 0,
        "category": "Pizza",
        "is_active": False,  # INACTIVE
    }

    client.post("/api/v1/products", json=p1, headers=headers)
    client.post("/api/v1/products", json=p2, headers=headers)
    client.post("/api/v1/products", json=p3, headers=headers)

    # 1. Public list should only return ACTIVE products
    res_public = client.get("/api/v1/stores/filter-store/products")
    assert res_public.status_code == 200
    public_data = res_public.json()
    assert public_data["total"] == 2
    names = [p["name"] for p in public_data["items"]]
    assert "Pizza Gaza Supreme" in names
    assert "Frozen Dough Gaza" in names
    assert "Pizza Rahasia (Arsip)" not in names

    # 2. Filter by category
    res_cat = client.get("/api/v1/stores/filter-store/products?category=Pizza")
    assert res_cat.status_code == 200
    cat_data = res_cat.json()
    assert cat_data["total"] == 1
    assert cat_data["items"][0]["name"] == "Pizza Gaza Supreme"

    # 3. Filter by search term
    res_search = client.get("/api/v1/stores/filter-store/products?search=beku")
    assert res_search.status_code == 200
    search_data = res_search.json()
    assert search_data["total"] == 1
    assert search_data["items"][0]["name"] == "Frozen Dough Gaza"

    # 4. Search with no matches
    res_empty = client.get("/api/v1/stores/filter-store/products?search=NonExistentWord")
    assert res_empty.status_code == 200
    assert res_empty.json()["total"] == 0

    # 5. Non-existent store slug -> 404
    res_404 = client.get("/api/v1/stores/invalid-slug-xyz/products")
    assert res_404.status_code == 404


def test_seller_cannot_modify_other_store_product(client: TestClient):
    # Setup Seller A and Seller B
    seller_a = register_seller(client, "seller_a@example.com", "store-a", "Toko A")
    seller_b = register_seller(client, "seller_b@example.com", "store-b", "Toko B")

    token_a = seller_a["access_token"]
    token_b = seller_b["access_token"]

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Seller B creates a product
    res_b_product = client.post(
        "/api/v1/products",
        json={
            "name": "Pizza Toko B Asli",
            "price": 50000,
            "stock": 20,
            "category": "Pizza",
        },
        headers=headers_b,
    )
    assert res_b_product.status_code == 201
    store_b_product_id = res_b_product.json()["id"]

    # Seller A attempts to modify Seller B's product
    payload = {"name": "Hacked Pizza", "price": 1000, "stock": 50, "category": "Pizza"}
    res_tamper = client.put(f"/api/v1/products/{store_b_product_id}", json=payload, headers=headers_a)
    assert res_tamper.status_code in (403, 404)

    # Seller A attempts to read Seller B's product individually
    res_read = client.get(f"/api/v1/products/{store_b_product_id}", headers=headers_a)
    assert res_read.status_code in (403, 404)

    # Verify Seller B's product remains unchanged
    res_verify = client.get(f"/api/v1/products/{store_b_product_id}", headers=headers_b)
    assert res_verify.status_code == 200
    assert res_verify.json()["name"] == "Pizza Toko B Asli"
    assert res_verify.json()["price"] == 50000


def test_seller_cannot_delete_other_store_product(client: TestClient):
    seller_a = register_seller(client, "del_a@example.com", "del-store-a", "Del Store A")
    seller_b = register_seller(client, "del_b@example.com", "del-store-b", "Del Store B")

    headers_a = {"Authorization": f"Bearer {seller_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {seller_b['access_token']}"}

    # Seller B creates a product
    res_b = client.post(
        "/api/v1/products",
        json={
            "name": "Special Pizza Store B",
            "price": 60000,
            "stock": 15,
            "category": "Pizza",
        },
        headers=headers_b,
    )
    b_prod_id = res_b.json()["id"]

    # Seller A attempts to delete Seller B's product
    res_del = client.delete(f"/api/v1/products/{b_prod_id}", headers=headers_a)
    assert res_del.status_code in (403, 404)

    # Verify Seller B's product still exists
    res_b_check = client.get(f"/api/v1/products/{b_prod_id}", headers=headers_b)
    assert res_b_check.status_code == 200
    assert res_b_check.json()["id"] == b_prod_id


def test_seller_product_list_isolation(client: TestClient):
    seller_a = register_seller(client, "iso_a@example.com", "iso-a", "Iso A")
    seller_b = register_seller(client, "iso_b@example.com", "iso-b", "Iso B")

    headers_a = {"Authorization": f"Bearer {seller_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {seller_b['access_token']}"}

    client.post(
        "/api/v1/products",
        json={"name": "Product of A", "price": 10000, "stock": 10, "category": "General"},
        headers=headers_a,
    )
    client.post(
        "/api/v1/products",
        json={"name": "Product of B", "price": 20000, "stock": 5, "category": "General"},
        headers=headers_b,
    )

    # Seller A list should only have Product of A
    res_a = client.get("/api/v1/products", headers=headers_a)
    assert res_a.status_code == 200
    names_a = [p["name"] for p in res_a.json()["items"]]
    assert "Product of A" in names_a
    assert "Product of B" not in names_a

    # Seller B list should only have Product of B
    res_b = client.get("/api/v1/products", headers=headers_b)
    assert res_b.status_code == 200
    names_b = [p["name"] for p in res_b.json()["items"]]
    assert "Product of B" in names_b
    assert "Product of A" not in names_b


def test_product_input_validation(client: TestClient):
    seller = register_seller(client, "val_seller@example.com", "val-store", "Val Store")
    headers = {"Authorization": f"Bearer {seller['access_token']}"}

    # 1. Price <= 0 rejected
    res_zero_price = client.post(
        "/api/v1/products",
        json={"name": "Pizza Gratis", "price": 0, "stock": 10, "category": "Pizza"},
        headers=headers,
    )
    assert res_zero_price.status_code == 422

    res_neg_price = client.post(
        "/api/v1/products",
        json={"name": "Pizza Negatif", "price": -5000, "stock": 10, "category": "Pizza"},
        headers=headers,
    )
    assert res_neg_price.status_code == 422

    # 2. Stock < 0 rejected
    res_neg_stock = client.post(
        "/api/v1/products",
        json={"name": "Pizza Habis", "price": 50000, "stock": -1, "category": "Pizza"},
        headers=headers,
    )
    assert res_neg_stock.status_code == 422

    # 3. Empty name rejected
    res_empty_name = client.post(
        "/api/v1/products",
        json={"name": "", "price": 50000, "stock": 5, "category": "Pizza"},
        headers=headers,
    )
    assert res_empty_name.status_code == 422

    res_spaces_name = client.post(
        "/api/v1/products",
        json={"name": "   ", "price": 50000, "stock": 5, "category": "Pizza"},
        headers=headers,
    )
    assert res_spaces_name.status_code == 422

    # 4. Empty category rejected
    res_empty_cat = client.post(
        "/api/v1/products",
        json={"name": "Valid Name", "price": 50000, "stock": 5, "category": ""},
        headers=headers,
    )
    assert res_empty_cat.status_code == 422


def test_seller_endpoints_require_auth(client: TestClient):
    # Unauthenticated requests should return 401
    assert client.get("/api/v1/products").status_code == 401
    assert client.post("/api/v1/products", json={}).status_code == 401
    assert client.get("/api/v1/products/some-id").status_code == 401
    assert client.put("/api/v1/products/some-id", json={}).status_code == 401
    assert client.delete("/api/v1/products/some-id").status_code == 401


def test_upload_product_image_compresses_and_resizes_to_webp(client: TestClient, seller_token: str):
    import io
    from pathlib import Path
    from PIL import Image

    headers = {"Authorization": f"Bearer {seller_token}"}

    img_bytes = io.BytesIO()
    Image.new("RGB", (2000, 2000), color="red").save(img_bytes, format="PNG")
    img_bytes.seek(0)

    res = client.post(
        "/api/v1/products/upload-image",
        files={"file": ("big_pizza.png", img_bytes, "image/png")},
        headers=headers,
    )
    assert res.status_code == 201
    image_url = res.json()["image_url"]
    assert image_url.startswith("/uploads/products/")
    assert image_url.endswith(".webp")

    saved_path = Path(__file__).resolve().parents[1] / image_url.lstrip("/")
    assert saved_path.exists()
    with Image.open(saved_path) as out_img:
        assert out_img.format == "WEBP"
        assert max(out_img.size) <= 1200

    saved_path.unlink(missing_ok=True)


def test_delete_product_with_events_and_promotions_succeeds(
    client: TestClient,
    session,
    sample_store,
    sample_product,
    seller_token: str,
):
    from app.models.entities import EventInteraksi, Promotion
    from app.models.enums import EventType, PromoChannel

    session.add(
        EventInteraksi(
            store_id=sample_store.id,
            product_id=sample_product.id,
            sesi_id="sesi-del-1",
            jenis=EventType.VIEW,
        )
    )
    session.add(
        Promotion(
            store_id=sample_store.id,
            product_id=sample_product.id,
            channel=PromoChannel.WHATSAPP_STATUS,
            generated_text="Promo test",
        )
    )
    session.commit()

    res = client.delete(
        f"/api/v1/products/{sample_product.id}",
        headers={"Authorization": f"Bearer {seller_token}"},
    )
    assert res.status_code == 200
    assert client.get(
        f"/api/v1/products/{sample_product.id}",
        headers={"Authorization": f"Bearer {seller_token}"},
    ).status_code == 404


def test_delete_product_with_order_history_returns_409(
    client: TestClient,
    session,
    sample_store,
    sample_product,
    seller_token: str,
):
    from app.models.entities import Order, OrderItem

    order = Order(
        store_id=sample_store.id,
        sesi_id="sesi-ord-del",
        customer_name="Pembeli",
        customer_phone="08123456789",
        customer_address="Jl. Test",
        total_amount=sample_product.price,
    )
    session.add(order)
    session.flush()
    session.add(
        OrderItem(
            order_id=order.id,
            product_id=sample_product.id,
            product_name=sample_product.name,
            price_at_purchase=sample_product.price,
            quantity=1,
            subtotal=sample_product.price,
        )
    )
    session.commit()

    res = client.delete(
        f"/api/v1/products/{sample_product.id}",
        headers={"Authorization": f"Bearer {seller_token}"},
    )
    assert res.status_code == 409
    assert "riwayat pesanan" in res.json()["detail"].lower()

"""Sanity limits on product and checkout input (found while testing: a product priced at Rp 100 trillion was accepted)."""


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def product(**overrides):
    body = {"name": "Kopi Susu", "price": 18000, "stock": 10, "category": "Minuman"}
    body.update(overrides)
    return body


def test_absurd_price_rejected(client, seller_token, sample_store):
    r = client.post("/api/v1/products", json=product(price=100_000_000_000_000), headers=auth(seller_token))
    assert r.status_code == 422


def test_high_but_real_price_allowed(client, seller_token, sample_store):
    # A high-end GPU still fits under the cap
    r = client.post("/api/v1/products", json=product(name="RTX 5090", price=60_000_000), headers=auth(seller_token))
    assert r.status_code in (200, 201), r.text


def test_absurd_stock_rejected(client, seller_token, sample_store):
    r = client.post("/api/v1/products", json=product(stock=10**12), headers=auth(seller_token))
    assert r.status_code == 422


def test_javascript_image_url_rejected(client, seller_token, sample_store):
    r = client.post("/api/v1/products", json=product(image_url="javascript:alert(1)"), headers=auth(seller_token))
    assert r.status_code == 422


def test_upload_and_https_image_urls_allowed(client, seller_token, sample_store):
    for url in ("/uploads/products/x.webp", "https://cdn.example.com/x.jpg"):
        r = client.post("/api/v1/products", json=product(name=f"P {url[-5:]}", image_url=url), headers=auth(seller_token))
        assert r.status_code in (200, 201), r.text


def checkout(store_id, product_id, **overrides):
    body = {
        "store_id": store_id,
        "customer_name": "Budi",
        "customer_phone": "081234567890",
        "customer_address": "Jl. Melati No. 1",
        "items": [{"product_id": product_id, "quantity": 1}],
    }
    body.update(overrides)
    return body


def test_absurd_quantity_rejected(client, sample_store, sample_product):
    body = checkout(sample_store.id, sample_product.id, items=[{"product_id": sample_product.id, "quantity": 10**9}])
    assert client.post("/api/v1/orders/checkout", json=body).status_code == 422


def test_non_phone_rejected(client, sample_store, sample_product):
    body = checkout(sample_store.id, sample_product.id, customer_phone="abcdefghij")
    assert client.post("/api/v1/orders/checkout", json=body).status_code == 422


def test_normal_phone_formats_accepted(client, sample_store, sample_product):
    for phone in ("081234567890", "+6281234567890", "0812-3456-7890"):
        body = checkout(sample_store.id, sample_product.id, customer_phone=phone)
        r = client.post("/api/v1/orders/checkout", json=body)
        assert r.status_code == 201, (phone, r.text)


def test_blank_name_rejected(client, sample_store, sample_product):
    body = checkout(sample_store.id, sample_product.id, customer_name="   ")
    assert client.post("/api/v1/orders/checkout", json=body).status_code == 422
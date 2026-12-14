from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.common.security import create_access_token
from app.models.entities import Product, Promotion, Store, User
from app.models.enums import PromoChannel, UserRole


@pytest.fixture(name="other_seller_data")
def other_seller_fixture(session: Session) -> dict:
    user = User(
        email="other_seller@procura.test",
        password_hash="hashed_pw_other",
        full_name="Other Seller",
        phone="089999999999",
        role=UserRole.SELLER,
    )
    session.add(user)
    session.commit()
    session.refresh(user)

    store = Store(
        user_id=user.id,
        name="Toko Sebelah",
        slug="toko-sebelah",
        phone="089999999999",
        address="Jl. Solo KM 10, Sleman",
    )
    session.add(store)
    session.commit()
    session.refresh(store)

    product = Product(
        store_id=store.id,
        name="Produk Toko Sebelah",
        description="Produk milik toko sebelah",
        price=35000,
        stock=10,
        category="Makanan",
        is_active=True,
    )
    session.add(product)
    session.commit()
    session.refresh(product)

    token = create_access_token({
        "sub": user.id,
        "store_id": store.id,
        "role": user.role.value,
    })

    return {
        "user": user,
        "store": store,
        "product": product,
        "token": token,
    }


def test_promo_generator_fallback_on_empty_api_key(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    session: Session,
):
    headers = {"Authorization": f"Bearer {seller_token}"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "channel": "WHATSAPP_STATUS",
        "custom_note": "Promo gajian akhir bulan",
    }
    res = client.post("/api/v1/promotions/generate", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["store_id"] == sample_store.id
    assert data["product_id"] == sample_product.id
    assert data["channel"] == "WHATSAPP_STATUS"
    assert data["source"] == "RULE_BASED_FALLBACK"
    assert sample_product.name in data["generated_text"]
    assert "18" in data["generated_text"] or "Rp" in data["generated_text"]

    # Verify saved in database
    db_promo = session.get(Promotion, data["id"])
    assert db_promo is not None
    assert db_promo.store_id == sample_store.id
    assert db_promo.generated_text == data["generated_text"]


def _enable_fake_ai(monkeypatch, handler):
    """Point the backend at a fake AI service; `handler(path, payload)` returns an httpx.Response or raises."""
    import httpx
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "AI_SERVICE_URL", "https://ai.test")
    monkeypatch.setattr(get_settings(), "AI_SERVICE_KEY", "k" * 40)
    calls = []

    def fake_post(url, json=None, headers=None, timeout=None):
        calls.append({"url": url, "json": json, "headers": headers, "timeout": timeout})
        return handler(url, json)

    monkeypatch.setattr("app.common.ai_client.httpx.post", fake_post)
    return calls


def test_promo_generator_ai_service_success(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    monkeypatch,
):
    import httpx

    text = (
        f"🔥 Promo Spesial! Nikmati {sample_product.name} hanya Rp{sample_product.price:,}! ".replace(",", ".")
        + "Segera order via WhatsApp sekarang juga! ☕"
    )
    calls = _enable_fake_ai(
        monkeypatch,
        lambda url, body: httpx.Response(200, json={"text": text, "source": "gemini", "warnings": ["cek harga"]}),
    )
    headers = {"Authorization": f"Bearer {seller_token}"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "channel": "WHATSAPP_STATUS",
        "custom_note": "Diskon 10%",
    }
    res = client.post("/api/v1/promotions/generate", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "AI_MODEL"
    assert data["warnings"] == ["cek harga"]
    assert sample_product.name in data["generated_text"]

    # Backend -> layanan AI: endpoint, API key, dan isi permintaan sesuai kontrak
    assert len(calls) == 1
    assert calls[0]["url"] == "https://ai.test/v1/promo"
    assert calls[0]["headers"]["X-API-Key"] == "k" * 40
    sent = calls[0]["json"]
    assert sent["channel"] == "whatsapp_status"
    assert sent["products"][0]["name"] == sample_product.name
    assert sent["products"][0]["price"] == sample_product.price
    assert sent["custom_note"] == "Diskon 10%"
    assert sent["store_name"] == sample_store.name


def test_promo_generator_ai_service_down_falls_back(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    monkeypatch,
):
    import httpx

    def down(url, body):
        raise httpx.ConnectTimeout("layanan tidur")

    _enable_fake_ai(monkeypatch, down)
    headers = {"Authorization": f"Bearer {seller_token}"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "channel": "INSTAGRAM_CAPTION",
    }
    res = client.post("/api/v1/promotions/generate", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "RULE_BASED_FALLBACK"
    assert sample_product.name in data["generated_text"]
    assert "#" in data["generated_text"]


def test_promo_generator_ai_service_error_status_falls_back(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    monkeypatch,
):
    import httpx

    for status_code in (401, 422, 500, 503):
        _enable_fake_ai(monkeypatch, lambda url, body: httpx.Response(status_code, json={"detail": "x"}))
        res = client.post(
            "/api/v1/promotions/generate",
            json={"store_id": sample_store.id, "product_id": sample_product.id, "channel": "WHATSAPP_STATUS"},
            headers={"Authorization": f"Bearer {seller_token}"},
        )
        assert res.status_code == 200
        assert res.json()["source"] == "RULE_BASED_FALLBACK"


def test_promo_generator_ai_template_source(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    monkeypatch,
):
    import httpx

    _enable_fake_ai(
        monkeypatch,
        lambda url, body: httpx.Response(200, json={"text": "Template dari layanan AI", "source": "template", "warnings": []}),
    )
    res = client.post(
        "/api/v1/promotions/generate",
        json={"store_id": sample_store.id, "product_id": sample_product.id, "channel": "WHATSAPP_STATUS"},
        headers={"Authorization": f"Bearer {seller_token}"},
    )
    assert res.status_code == 200
    assert res.json()["source"] == "AI_TEMPLATE"


def test_promo_custom_note_too_long_rejected(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
):
    res = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": sample_product.id,
            "channel": "WHATSAPP_STATUS",
            "custom_note": "x" * 301,
        },
        headers={"Authorization": f"Bearer {seller_token}"},
    )
    assert res.status_code == 422


def test_promo_channels_format_differences(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
):
    headers = {"Authorization": f"Bearer {seller_token}"}

    # WhatsApp Status
    res_wa = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": sample_product.id,
            "channel": "WHATSAPP_STATUS",
        },
        headers=headers,
    )
    assert res_wa.status_code == 200
    wa_text = res_wa.json()["generated_text"]
    assert sample_product.name in wa_text

    # Instagram Caption
    res_ig = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": sample_product.id,
            "channel": "INSTAGRAM_CAPTION",
        },
        headers=headers,
    )
    assert res_ig.status_code == 200
    ig_text = res_ig.json()["generated_text"]
    assert sample_product.name in ig_text
    assert "#" in ig_text


def test_promo_generator_store_general_without_product(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
):
    headers = {"Authorization": f"Bearer {seller_token}"}
    payload = {
        "store_id": sample_store.id,
        "product_id": None,
        "channel": "WHATSAPP_STATUS",
        "custom_note": "Buka setiap hari jam 09.00 - 21.00",
    }
    res = client.post("/api/v1/promotions/generate", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["product_id"] is None
    assert sample_store.name in data["generated_text"]


def test_promo_generator_multi_tenant_isolation(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    other_seller_data: dict,
    session: Session,
):
    headers = {"Authorization": f"Bearer {seller_token}"}

    # 1. Seller A attempts to generate promo for Seller B's store -> 403 Forbidden
    res = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": other_seller_data["store"].id,
            "product_id": None,
            "channel": "WHATSAPP_STATUS",
        },
        headers=headers,
    )
    assert res.status_code == 403

    # 2. Seller A attempts to generate promo for Seller B's product in Seller A's store -> 403 or 404
    res = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": other_seller_data["product"].id,
            "channel": "WHATSAPP_STATUS",
        },
        headers=headers,
    )
    assert res.status_code in [403, 404]

    # 3. Non-existent product -> 404
    res = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": "non-existent-product-id",
            "channel": "WHATSAPP_STATUS",
        },
        headers=headers,
    )
    assert res.status_code == 404

    # 4. Inactive product -> 400
    inactive_product = Product(
        store_id=sample_store.id,
        name="Produk Nonaktif",
        price=10000,
        stock=5,
        category="Snack",
        is_active=False,
    )
    session.add(inactive_product)
    session.commit()
    session.refresh(inactive_product)

    res = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": inactive_product.id,
            "channel": "WHATSAPP_STATUS",
        },
        headers=headers,
    )
    assert res.status_code == 400


def test_promo_history_listing_and_isolation(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    other_seller_data: dict,
):
    headers_a = {"Authorization": f"Bearer {seller_token}"}
    headers_b = {"Authorization": f"Bearer {other_seller_data['token']}"}

    # Generate 2 promos for Seller A
    client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": sample_product.id,
            "channel": "WHATSAPP_STATUS",
        },
        headers=headers_a,
    )
    client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "product_id": sample_product.id,
            "channel": "INSTAGRAM_CAPTION",
        },
        headers=headers_a,
    )

    # Seller A history
    res_a = client.get("/api/v1/promotions", headers=headers_a)
    assert res_a.status_code == 200
    promos_a = res_a.json()
    assert len(promos_a) >= 2
    for p in promos_a:
        assert p["store_id"] == sample_store.id

    # Seller B history should be empty or isolated
    res_b = client.get("/api/v1/promotions", headers=headers_b)
    assert res_b.status_code == 200
    promos_b = res_b.json()
    assert len(promos_b) == 0


def test_promo_unauthorized_access(client: TestClient, sample_store: Store):
    res_post = client.post(
        "/api/v1/promotions/generate",
        json={
            "store_id": sample_store.id,
            "channel": "WHATSAPP_STATUS",
        },
    )
    assert res_post.status_code == 401

    res_get = client.get("/api/v1/promotions")
    assert res_get.status_code == 401


def test_promo_sanitizer_appends_canonical_footer_when_llm_omits_price(
    client: TestClient,
    seller_token: str,
    sample_store: Store,
    sample_product: Product,
    monkeypatch,
):
    import httpx

    # Model menulis teks tanpa harga: backend wajib menambahkan nama dan harga dari katalog
    _enable_fake_ai(
        monkeypatch,
        lambda url, body: httpx.Response(
            200,
            json={
                "text": "Mampir yuk guys, pizza kita lagi hangat dan enak banget! Cus order sekarang!",
                "source": "gemini",
                "warnings": [],
            },
        ),
    )
    headers = {"Authorization": f"Bearer {seller_token}"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "channel": "WHATSAPP_STATUS",
    }
    res = client.post("/api/v1/promotions/generate", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "AI_MODEL"
    assert "📌 Menu:" in data["generated_text"]
    assert sample_product.name in data["generated_text"]
    assert str(sample_product.price) in data["generated_text"] or "Rp" in data["generated_text"]


"""Integrasi backend -> layanan AI (ai-service): rekomendasi dan konfigurasi production.

Layanan AI dipalsukan dengan mengganti httpx.post, jadi test tidak butuh ai-service berjalan.
"""
import httpx
import pytest
from sqlmodel import Session

from app.config import DEV_JWT_SECRET, Settings, get_settings
from app.models.entities import EventInteraksi, Order, OrderItem, Product, Store, User
from app.models.enums import EventType, OrderStatus, UserRole

SESI = "sesi-uji-ai"
KEY = "k" * 40


def enable_fake_ai(monkeypatch, handler):
    monkeypatch.setattr(get_settings(), "AI_SERVICE_URL", "https://ai.test")
    monkeypatch.setattr(get_settings(), "AI_SERVICE_KEY", KEY)
    calls = []

    def fake_post(url, json=None, headers=None, timeout=None):
        calls.append({"url": url, "json": json, "headers": headers, "timeout": timeout})
        return handler(url, json)

    monkeypatch.setattr("app.common.ai_client.httpx.post", fake_post)
    return calls


def add_product(session: Session, store: Store, name: str, active: bool = True) -> Product:
    p = Product(store_id=store.id, name=name, price=20000, stock=10, category="Minuman", is_active=active)
    session.add(p)
    session.commit()
    session.refresh(p)
    return p


def add_event(session: Session, store: Store, product: Product, jenis=EventType.VIEW, sesi=SESI):
    session.add(EventInteraksi(store_id=store.id, product_id=product.id, sesi_id=sesi, jenis=jenis))
    session.commit()


def other_store(session: Session) -> Store:
    user = User(email="lain@toko.test", password_hash="x", full_name="Lain", phone="0811111111", role=UserRole.SELLER)
    session.add(user)
    session.commit()
    store = Store(user_id=user.id, name="Toko Lain", slug="toko-lain", phone="0811111111", address="Jl. Lain")
    session.add(store)
    session.commit()
    session.refresh(store)
    return store


def get_recs(client, store_id, sesi=SESI, k=4):
    headers = {"X-Session-ID": sesi} if sesi else {}
    res = client.get(f"/api/v1/recommendations/{store_id}?k={k}", headers=headers)
    assert res.status_code == 200, res.text
    return res.json()


# ---------- Rekomendasi ----------

def test_recommend_uses_ai_service_and_fills_product_data(client, session, sample_store, sample_product, monkeypatch):
    kopi = add_product(session, sample_store, "Kopi Susu")
    teh = add_product(session, sample_store, "Es Teh")
    add_event(session, sample_store, sample_product, EventType.ADD_TO_CART)

    calls = enable_fake_ai(
        monkeypatch,
        lambda url, body: httpx.Response(200, json={
            "strategy_used": "ITEM_BASED_COSINE",
            "recommendations": [
                {"product_id": sample_product.id, "score": 1},
                {"product_id": teh.id, "score": 0.9},
                {"product_id": kopi.id, "score": 0.5},
            ],
        }),
    )
    data = get_recs(client, sample_store.id)

    assert data["strategy_used"] == "ITEM_BASED_COSINE"
    assert [r["id"] for r in data["recommendations"]] == [teh.id, kopi.id]  # urutan model dipertahankan
    assert data["recommendations"][0]["name"] == "Es Teh"  # data produk dari database, bukan dari layanan AI
    assert data["recommendations"][0]["price"] == 20000

    sent = calls[0]
    assert sent["url"] == "https://ai.test/v1/recommend"
    assert sent["headers"]["X-API-Key"] == KEY
    assert sent["timeout"] == get_settings().AI_RECOMMEND_TIMEOUT_S
    assert sent["json"]["store_id"] == sample_store.id
    assert sent["json"]["k"] == 4
    assert sent["json"]["session_events"] == [{"product_id": sample_product.id, "jenis": "ADD_TO_CART"}]
    assert sent["json"]["exclude_product_ids"] == [sample_product.id]


def test_recommend_drops_untrusted_ids_from_ai(client, session, sample_store, sample_product, monkeypatch):
    good = add_product(session, sample_store, "Kopi Susu")
    inactive = add_product(session, sample_store, "Menu Lama", active=False)
    foreign = add_product(session, other_store(session), "Produk Toko Lain")
    add_event(session, sample_store, sample_product)

    enable_fake_ai(
        monkeypatch,
        lambda url, body: httpx.Response(200, json={
            "strategy_used": "ITEM_BASED_COSINE",
            "recommendations": [
                {"product_id": foreign.id, "score": 0.99},  # toko lain: tidak boleh bocor
                {"product_id": "tidak-ada", "score": 0.9},  # tidak ada di database
                {"product_id": inactive.id, "score": 0.8},  # nonaktif
                {"product_id": good.id, "score": 0.7},
                {"product_id": good.id, "score": 0.6},  # duplikat
            ],
        }),
    )
    data = get_recs(client, sample_store.id)
    assert [r["id"] for r in data["recommendations"]] == [good.id]


def test_recommend_excludes_purchased_products(client, session, sample_store, sample_product, monkeypatch):
    kopi = add_product(session, sample_store, "Kopi Susu")
    add_event(session, sample_store, sample_product)
    order = Order(
        store_id=sample_store.id, sesi_id=SESI, customer_name="Budi", customer_phone="081234567890",
        customer_address="Jl. Melati 1", total_amount=20000, status=OrderStatus.SELESAI,
    )
    session.add(order)
    session.commit()
    session.add(OrderItem(order_id=order.id, product_id=kopi.id, product_name="Kopi Susu",
                          price_at_purchase=20000, quantity=1, subtotal=20000))
    session.commit()

    calls = enable_fake_ai(
        monkeypatch,
        # Model "lupa" membuang produk yang sudah dibeli: backend tetap harus membuangnya
        lambda url, body: httpx.Response(200, json={
            "strategy_used": "ITEM_BASED_COSINE",
            "recommendations": [{"product_id": kopi.id, "score": 0.9}, {"product_id": sample_product.id, "score": 0.5}],
        }),
    )
    data = get_recs(client, sample_store.id)
    assert kopi.id not in [r["id"] for r in data["recommendations"]]
    assert calls[0]["json"]["exclude_product_ids"] == [kopi.id]
    assert calls[0]["json"]["purchased_product_ids"] == [kopi.id]


@pytest.mark.parametrize("failure", ["timeout", "connect", 401, 404, 422, 500, 503, "not_json", "bad_strategy"])
def test_recommend_falls_back_when_ai_fails(client, session, sample_store, sample_product, monkeypatch, failure):
    add_event(session, sample_store, sample_product)

    def handler(url, body):
        if failure == "timeout":
            raise httpx.ReadTimeout("lambat")
        if failure == "connect":
            raise httpx.ConnectError("tidur")
        if failure == "not_json":
            return httpx.Response(200, content=b"<html>Render sedang bangun</html>")
        if failure == "bad_strategy":
            return httpx.Response(200, json={"strategy_used": "MODEL_X", "recommendations": []})
        return httpx.Response(failure, json={"detail": "x"})

    enable_fake_ai(monkeypatch, handler)
    data = get_recs(client, sample_store.id)
    assert data["strategy_used"] == "POPULARITY_FALLBACK"
    assert sample_product.id in [r["id"] for r in data["recommendations"]]


def test_recommend_skips_ai_without_session_or_events(client, session, sample_store, sample_product, monkeypatch):
    calls = enable_fake_ai(monkeypatch, lambda url, body: httpx.Response(500))
    assert get_recs(client, sample_store.id, sesi=None)["strategy_used"] == "POPULARITY_FALLBACK"
    assert get_recs(client, sample_store.id, sesi="sesi-baru")["strategy_used"] == "POPULARITY_FALLBACK"
    assert calls == []  # tanpa sesi atau tanpa event, tidak perlu memanggil layanan AI


def test_recommend_sends_only_this_stores_events(client, session, sample_store, sample_product, monkeypatch):
    lain = other_store(session)
    add_event(session, lain, add_product(session, lain, "Produk Toko Lain"))
    add_event(session, sample_store, sample_product)

    calls = enable_fake_ai(
        monkeypatch,
        lambda url, body: httpx.Response(200, json={"strategy_used": "POPULARITY_FALLBACK", "recommendations": []}),
    )
    get_recs(client, sample_store.id)
    assert calls[0]["json"]["session_events"] == [{"product_id": sample_product.id, "jenis": "VIEW"}]


# ---------- Konfigurasi production ----------

def test_production_refuses_default_jwt_secret():
    with pytest.raises(ValueError, match="JWT_SECRET"):
        Settings(_env_file=None, ENVIRONMENT="production", JWT_SECRET=DEV_JWT_SECRET)


def test_production_refuses_short_jwt_secret():
    with pytest.raises(ValueError, match="JWT_SECRET"):
        Settings(_env_file=None, ENVIRONMENT="production", JWT_SECRET="pendek")


def test_production_refuses_ai_service_without_key_or_https():
    with pytest.raises(ValueError, match="AI_SERVICE_KEY"):
        Settings(_env_file=None, ENVIRONMENT="production", JWT_SECRET="s" * 40, AI_SERVICE_URL="https://ai.example.com")
    with pytest.raises(ValueError, match="https"):
        Settings(_env_file=None, ENVIRONMENT="production", JWT_SECRET="s" * 40, AI_SERVICE_URL="http://ai.example.com", AI_SERVICE_KEY=KEY)


def test_production_accepts_safe_settings():
    s = Settings(_env_file=None, ENVIRONMENT="production", JWT_SECRET="s" * 40, AI_SERVICE_URL="https://ai.example.com", AI_SERVICE_KEY=KEY)
    assert s.AI_SERVICE_URL == "https://ai.example.com"


def test_development_allows_defaults():
    assert Settings(_env_file=None, ENVIRONMENT="development").JWT_SECRET == DEV_JWT_SECRET


def test_ai_endpoint_timeout_defaults(monkeypatch):
    monkeypatch.delenv("AI_RECOMMEND_TIMEOUT_S", raising=False)
    monkeypatch.delenv("AI_PROMO_TIMEOUT_S", raising=False)
    settings = Settings(_env_file=None, ENVIRONMENT="development")
    assert settings.AI_RECOMMEND_TIMEOUT_S == 2.0
    assert settings.AI_PROMO_TIMEOUT_S == 20.0

import io
import json
import logging
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import event
from sqlmodel import Session

from app.main import app
from app.models.entities import Order, OrderItem, Product, Store


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=(200, 100, 50)).save(buf, format="PNG")
    return buf.getvalue()


def test_structured_json_logging_formatter():
    from app.common.logging import JsonFormatter

    formatter = JsonFormatter()
    record = logging.LogRecord(
        name="procura.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=10,
        msg="Order created %s",
        args=("ord-1",),
        exc_info=None,
    )
    payload = json.loads(formatter.format(record))
    assert payload["level"] == "INFO"
    assert payload["logger"] == "procura.test"
    assert payload["message"] == "Order created ord-1"
    assert "timestamp" in payload


def test_global_exception_handler_hides_stack_trace():
    @app.get("/api/v1/_test-boom")
    def _boom():
        raise RuntimeError("secret internal db password leak")

    try:
        with TestClient(app, raise_server_exceptions=False) as tc:
            resp = tc.get("/api/v1/_test-boom")
        assert resp.status_code == 500
        body = resp.json()
        assert body == {"detail": "Internal server error"}
        assert "secret internal" not in resp.text
        assert "Traceback" not in resp.text
    finally:
        app.router.routes = [r for r in app.router.routes if getattr(r, "path", None) != "/api/v1/_test-boom"]


def test_upload_image_supabase_storage_when_configured(
    client: TestClient,
    seller_token: str,
    monkeypatch,
):
    from app.common import storage

    fake_settings = SimpleNamespace(
        SUPABASE_URL="https://proj.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY="service-role-secret",
        SUPABASE_STORAGE_BUCKET="products",
    )
    monkeypatch.setattr(storage, "get_settings", lambda: fake_settings)

    mock_resp = MagicMock(status_code=200, text="ok")
    mock_post = MagicMock(return_value=mock_resp)
    monkeypatch.setattr(storage.httpx, "post", mock_post)

    resp = client.post(
        "/api/v1/products/upload-image",
        headers={"Authorization": f"Bearer {seller_token}"},
        files={"file": ("photo.png", _make_png_bytes(), "image/png")},
    )
    assert resp.status_code == 201
    url = resp.json()["image_url"]
    assert url.startswith("https://proj.supabase.co/storage/v1/object/public/products/")
    assert url.endswith(".webp")
    mock_post.assert_called_once()


def test_list_seller_orders_avoids_n_plus_1_queries(
    session: Session,
    sample_store: Store,
    sample_product: Product,
):
    from app.modules.orders.service import list_seller_orders

    for idx in range(5):
        order = Order(
            store_id=sample_store.id,
            sesi_id=f"sesi-{idx}",
            customer_name=f"Buyer {idx}",
            customer_phone="08123456789",
            customer_address="Jl. Test No. 1",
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
    store_id = sample_store.id
    session.expire_all()

    query_count = 0
    engine = session.get_bind()

    def _count_queries(*_args, **_kwargs):
        nonlocal query_count
        query_count += 1

    event.listen(engine, "before_cursor_execute", _count_queries)
    try:
        orders = list_seller_orders(session=session, store_id=store_id)
        # Serializing items must not trigger per-order lazy loads
        item_counts = [len(o.items) for o in orders]
    finally:
        event.remove(engine, "before_cursor_execute", _count_queries)

    assert len(orders) == 5
    assert item_counts == [1, 1, 1, 1, 1]
    assert query_count <= 2


def test_rate_limit_on_auth_login(client: TestClient):
    from app.common.rate_limit import reset_rate_limits

    reset_rate_limits()
    statuses = []
    for _ in range(25):
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "wrongpassword"},
        )
        statuses.append(resp.status_code)

    assert 429 in statuses

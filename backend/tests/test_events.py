import uuid
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.models.entities import EventInteraksi, Product, Store, User
from app.models.enums import EventType, UserRole


def test_record_interaction_event(
    client: TestClient, sample_store: Store, sample_product: Product, session: Session
):
    headers = {"X-Session-ID": "test-session-uuid-999"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "VIEW",
    }
    res = client.post("/api/v1/events", json=payload, headers=headers)
    assert res.status_code == 201
    data = res.json()
    assert data["sesi_id"] == "test-session-uuid-999"
    assert data["store_id"] == sample_store.id
    assert data["product_id"] == sample_product.id
    assert data["jenis"] == "VIEW"
    assert "created_at" in data
    event = session.get(EventInteraksi, data["id"])
    assert event is not None
    assert event.jenis == EventType.VIEW
    assert event.sesi_id == headers["X-Session-ID"]
    assert event.store_id == sample_store.id
    assert event.product_id == sample_product.id


def test_record_interaction_event_add_to_cart(
    client: TestClient, sample_store: Store, sample_product: Product, session: Session
):
    headers = {"X-Session-ID": "cart-session-abc"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "ADD_TO_CART",
    }
    res = client.post("/api/v1/events", json=payload, headers=headers)
    assert res.status_code == 201
    data = res.json()
    assert data["sesi_id"] == "cart-session-abc"
    assert data["jenis"] == "ADD_TO_CART"

    # Verify directly in DB
    event_db = session.get(EventInteraksi, data["id"])
    assert event_db is not None
    assert event_db.sesi_id == "cart-session-abc"
    assert event_db.jenis == EventType.ADD_TO_CART


def test_record_interaction_event_case_insensitive_header(
    client: TestClient, sample_store: Store, sample_product: Product
):
    headers = {"x-session-id": "lowercase-header-uuid"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "VIEW",
    }
    res = client.post("/api/v1/events", json=payload, headers=headers)
    assert res.status_code == 201
    assert res.json()["sesi_id"] == "lowercase-header-uuid"


def test_record_interaction_event_payload_sesi_id_fallback(
    client: TestClient, sample_store: Store, sample_product: Product
):
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "VIEW",
        "sesi_id": "fallback-body-session-777",
    }
    res = client.post("/api/v1/events", json=payload)
    assert res.status_code == 201
    assert res.json()["sesi_id"] == "fallback-body-session-777"


def test_record_interaction_event_header_precedence_over_body(
    client: TestClient, sample_store: Store, sample_product: Product
):
    headers = {"X-Session-ID": "header-priority-id"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "VIEW",
        "sesi_id": "body-ignored-id",
    }
    res = client.post("/api/v1/events", json=payload, headers=headers)
    assert res.status_code == 201
    assert res.json()["sesi_id"] == "header-priority-id"


def test_record_interaction_event_auto_generates_uuid_when_no_session(
    client: TestClient, sample_store: Store, sample_product: Product
):
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "VIEW",
    }
    res = client.post("/api/v1/events", json=payload)
    assert res.status_code == 201
    sesi_id = res.json()["sesi_id"]
    # Check that sesi_id is a valid UUID v4
    parsed = uuid.UUID(sesi_id)
    assert parsed.version == 4


def test_record_interaction_event_invalid_store_404(
    client: TestClient, sample_product: Product
):
    payload = {
        "store_id": "non-existent-store-id",
        "product_id": sample_product.id,
        "jenis": "VIEW",
    }
    res = client.post("/api/v1/events", json=payload)
    assert res.status_code == 404
    assert "store" in res.json()["detail"].lower()


def test_record_interaction_event_invalid_product_404(
    client: TestClient, sample_store: Store
):
    payload = {
        "store_id": sample_store.id,
        "product_id": "non-existent-product-id",
        "jenis": "VIEW",
    }
    res = client.post("/api/v1/events", json=payload)
    assert res.status_code == 404
    assert "product" in res.json()["detail"].lower()


def test_record_interaction_event_product_from_another_store_404(
    client: TestClient, sample_store: Store, session: Session
):
    # Create another store with its own product
    other_user = User(
        email="other@seller.test",
        password_hash="hash",
        full_name="Other Seller",
        phone="0819999999",
        role=UserRole.SELLER,
    )
    session.add(other_user)
    session.commit()

    other_store = Store(
        user_id=other_user.id,
        name="Other Store",
        slug="other-store",
        phone="0819999999",
    )
    session.add(other_store)
    session.commit()

    other_product = Product(
        store_id=other_store.id,
        name="Other Product",
        price=10000,
        stock=5,
        category="Makanan",
    )
    session.add(other_product)
    session.commit()

    # Attempt to log event with sample_store.id and other_product.id
    payload = {
        "store_id": sample_store.id,
        "product_id": other_product.id,
        "jenis": "VIEW",
    }
    res = client.post("/api/v1/events", json=payload)
    assert res.status_code == 404
    assert "product" in res.json()["detail"].lower()


def test_record_interaction_event_invalid_event_type_422(
    client: TestClient, sample_store: Store, sample_product: Product
):
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "INVALID_EVENT",
    }
    res = client.post("/api/v1/events", json=payload)
    assert res.status_code == 422

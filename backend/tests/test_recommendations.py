import uuid
import pytest
import numpy as np
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.models.entities import EventInteraksi, Order, OrderItem, Product, Store, User
from app.models.enums import EventType, OrderStatus, UserRole
from app.main import app


def test_recommendation_graceful_fallback_without_artifacts(
    client: TestClient,
    session: Session,
    sample_store: Store,
    sample_product: Product,
):
    """
    Test 1: Fallback produk terpopuler bekerja saat artefak tidak ada.
    Memastikan jika artefak tidak ada / None, endpoint mengembalikan status 200
    dengan strategy POPULARITY_FALLBACK dan mengurutkan berdasarkan item terpopuler.
    """
    # Create a second product in sample_store
    p2 = Product(
        store_id=sample_store.id,
        name="Produk Populer Pizza",
        price=50000,
        category="Makanan",
        taste_profile="Gurih",
        is_active=True,
    )
    session.add(p2)
    session.commit()
    session.refresh(p2)

    # Add order item for p2 to make it popular (quantity 10)
    order = Order(
        store_id=sample_store.id,
        sesi_id="some-sesi-123",
        customer_name="Buyer",
        customer_phone="08123456789",
        customer_address="Jl. Test",
        total_amount=500000,
        status=OrderStatus.SELESAI,
    )
    session.add(order)
    session.commit()
    session.refresh(order)

    order_item = OrderItem(
        order_id=order.id,
        product_id=p2.id,
        product_name=p2.name,
        price_at_purchase=50000,
        quantity=10,
        subtotal=500000,
    )
    session.add(order_item)
    session.commit()

    # Ensure app.state.rec_artifacts is None or has None artifacts
    app.state.rec_artifacts = None

    res = client.get(f"/api/v1/recommendations/{sample_store.id}?k=4")
    assert res.status_code == 200
    data = res.json()

    assert data["store_id"] == sample_store.id
    assert data["strategy_used"] == "POPULARITY_FALLBACK"
    assert "recommendations" in data
    assert len(data["recommendations"]) <= 4
    # The more popular product (p2, with 10 sold) should be ranked first
    assert data["recommendations"][0]["id"] == p2.id
    assert data["recommendations"][0]["score"] == 10.0


def test_recommendation_personalized_with_interactions_and_artifacts(
    client: TestClient,
    session: Session,
    sample_store: Store,
):
    """
    Test 2: Rekomendasi personalisasi bekerja saat interaksi & artefak ada.
    Jika user memiliki event interaksi dan model Cosine Similarity tersedia,
    endpoint mengembalikan produk serupa dengan strategy ITEM_BASED_COSINE.
    """
    p1 = Product(
        store_id=sample_store.id,
        name="Kopi Espresso",
        price=20000,
        category="Minuman",
        taste_profile="Pahit, Kuat",
        is_active=True,
    )
    p2_similar = Product(
        store_id=sample_store.id,
        name="Kopi Americano",
        price=22000,
        category="Minuman",
        taste_profile="Pahit, Ringan",
        is_active=True,
    )
    p3_dissimilar = Product(
        store_id=sample_store.id,
        name="Roti Panggang Cokelat",
        price=15000,
        category="Makanan",
        taste_profile="Manis",
        is_active=True,
    )
    session.add_all([p1, p2_similar, p3_dissimilar])
    session.commit()
    session.refresh(p1)
    session.refresh(p2_similar)
    session.refresh(p3_dissimilar)

    sesi_id = "user-browser-session-xyz"

    # User interacts with p1 (VIEW and ADD_TO_CART)
    e1 = EventInteraksi(
        store_id=sample_store.id,
        product_id=p1.id,
        sesi_id=sesi_id,
        jenis=EventType.VIEW,
    )
    e2 = EventInteraksi(
        store_id=sample_store.id,
        product_id=p1.id,
        sesi_id=sesi_id,
        jenis=EventType.ADD_TO_CART,
    )
    session.add_all([e1, e2])
    session.commit()

    # Provide mock cosine similarity artifact
    # p1 and p2 have high similarity (0.92), p1 and p3 have low similarity (0.10)
    pids = [p1.id, p2_similar.id, p3_dissimilar.id]
    matrix = np.array([
        [1.0, 0.92, 0.10],
        [0.92, 1.0, 0.05],
        [0.10, 0.05, 1.0],
    ], dtype=np.float32)

    app.state.rec_artifacts = {
        "cosine_similarity": {
            "product_ids": pids,
            "product_indices": {pid: i for i, pid in enumerate(pids)},
            "matrix": matrix,
        },
        "svd_model": None,
    }

    res = client.get(
        f"/api/v1/recommendations/{sample_store.id}?k=2",
        headers={"X-Session-ID": sesi_id},
    )
    assert res.status_code == 200
    data = res.json()

    assert data["strategy_used"] == "ITEM_BASED_COSINE"
    recs = data["recommendations"]
    assert len(recs) <= 2
    rec_ids = [r["id"] for r in recs]
    # Similar coffee should be ranked top
    assert rec_ids[0] == p2_similar.id
    assert recs[0]["score"] == pytest.approx(0.92, rel=1e-2)


def test_recommendation_excludes_purchased_products(
    client: TestClient,
    session: Session,
    sample_store: Store,
):
    """
    Test 3: Produk yang sudah dibeli dikeluarkan dari rekomendasi.
    """
    p_bought = Product(
        store_id=sample_store.id,
        name="Produk Sudah Dibeli",
        price=30000,
        category="Minuman",
        is_active=True,
    )
    p_other = Product(
        store_id=sample_store.id,
        name="Produk Lain Belum Dibeli",
        price=25000,
        category="Minuman",
        is_active=True,
    )
    session.add_all([p_bought, p_other])
    session.commit()
    session.refresh(p_bought)
    session.refresh(p_other)

    sesi_id = "session-with-purchase-789"

    # User purchased p_bought in an earlier order
    order = Order(
        store_id=sample_store.id,
        sesi_id=sesi_id,
        customer_name="Returning Customer",
        customer_phone="0819999999",
        customer_address="Jl. Pembeli",
        total_amount=30000,
        status=OrderStatus.SELESAI,
    )
    session.add(order)
    session.commit()
    session.refresh(order)

    oi = OrderItem(
        order_id=order.id,
        product_id=p_bought.id,
        product_name=p_bought.name,
        price_at_purchase=30000,
        quantity=5,
        subtotal=150000,
    )
    session.add(oi)
    session.commit()

    # User also viewed p_bought
    ev = EventInteraksi(
        store_id=sample_store.id,
        product_id=p_bought.id,
        sesi_id=sesi_id,
        jenis=EventType.VIEW,
    )
    session.add(ev)
    session.commit()

    app.state.rec_artifacts = None  # test with popularity fallback

    res = client.get(
        f"/api/v1/recommendations/{sample_store.id}?k=10",
        headers={"X-Session-ID": sesi_id},
    )
    assert res.status_code == 200
    data = res.json()

    rec_ids = [r["id"] for r in data["recommendations"]]
    # p_bought must NOT be in recommendations
    assert p_bought.id not in rec_ids
    assert p_other.id in rec_ids


def test_recommendation_store_isolation(
    client: TestClient,
    session: Session,
    sample_seller: User,
    sample_store: Store,
    sample_product: Product,
):
    """
    Test 4: Isolasi toko terjaga (hanya produk toko terkait yang direkomendasikan).
    """
    # Create store B
    store_b = Store(
        user_id=sample_seller.id,
        name="Toko B Lain",
        slug="toko-b-lain",
        phone="0822222222",
    )
    session.add(store_b)
    session.commit()
    session.refresh(store_b)

    # Product in store B
    p_b = Product(
        store_id=store_b.id,
        name="Produk Milik Toko B",
        price=99000,
        category="Spesial Toko B",
        is_active=True,
    )
    session.add(p_b)
    session.commit()
    session.refresh(p_b)

    app.state.rec_artifacts = None

    # Request recommendations for sample_store
    res_a = client.get(f"/api/v1/recommendations/{sample_store.id}?k=10")
    assert res_a.status_code == 200
    recs_a = res_a.json()["recommendations"]
    recs_a_ids = [r["id"] for r in recs_a]

    assert p_b.id not in recs_a_ids
    assert sample_product.id in recs_a_ids

    # Request recommendations for store_b
    res_b = client.get(f"/api/v1/recommendations/{store_b.id}?k=10")
    assert res_b.status_code == 200
    recs_b = res_b.json()["recommendations"]
    recs_b_ids = [r["id"] for r in recs_b]

    assert sample_product.id not in recs_b_ids
    assert p_b.id in recs_b_ids


def test_recommendation_inactive_products_excluded(
    client: TestClient,
    session: Session,
    sample_store: Store,
):
    """
    Test 5: Produk tidak aktif (is_active == False) tidak boleh direkomendasikan.
    """
    p_inactive = Product(
        store_id=sample_store.id,
        name="Produk Tidak Aktif",
        price=10000,
        category="Minuman",
        is_active=False,
    )
    p_active = Product(
        store_id=sample_store.id,
        name="Produk Aktif",
        price=10000,
        category="Minuman",
        is_active=True,
    )
    session.add_all([p_inactive, p_active])
    session.commit()
    session.refresh(p_inactive)
    session.refresh(p_active)

    app.state.rec_artifacts = None

    res = client.get(f"/api/v1/recommendations/{sample_store.id}?k=10")
    assert res.status_code == 200
    recs = res.json()["recommendations"]
    rec_ids = [r["id"] for r in recs]

    assert p_inactive.id not in rec_ids
    assert p_active.id in rec_ids


def test_recommendation_collaborative_svd(
    client: TestClient,
    session: Session,
    sample_store: Store,
):
    """
    Test 6: Rekomendasi SVD berjalan jika strategy=TRUNCATED_SVD dipilih dan artefak tersedia.
    """
    p1 = Product(
        store_id=sample_store.id,
        name="Produk A",
        price=10000,
        category="Makanan",
        is_active=True,
    )
    p2 = Product(
        store_id=sample_store.id,
        name="Produk B",
        price=12000,
        category="Makanan",
        is_active=True,
    )
    session.add_all([p1, p2])
    session.commit()
    session.refresh(p1)
    session.refresh(p2)

    sesi_id = "svd-session-user"
    ev = EventInteraksi(
        store_id=sample_store.id,
        product_id=p1.id,
        sesi_id=sesi_id,
        jenis=EventType.ADD_TO_CART,
    )
    session.add(ev)
    session.commit()

    # Mock SVD model
    class MockSVD:
        def __init__(self):
            self.components_ = np.array([[0.5, 0.9]], dtype=np.float32)

        def transform(self, X):
            return np.array([[1.0]], dtype=np.float32)

    app.state.rec_artifacts = {
        "cosine_similarity": None,
        "svd_model": {
            "model": MockSVD(),
            "product_ids": [p1.id, p2.id],
            "product_indices": {p1.id: 0, p2.id: 1},
            "components": np.array([[0.5, 0.9]], dtype=np.float32),
        },
    }

    res = client.get(
        f"/api/v1/recommendations/{sample_store.id}?k=4&strategy=TRUNCATED_SVD",
        headers={"X-Session-ID": sesi_id},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["strategy_used"] == "TRUNCATED_SVD"
    recs = data["recommendations"]
    assert len(recs) >= 1
    # Product B should have higher score (0.9 vs 0.5)
    assert recs[0]["id"] == p2.id


def test_recommendation_handles_corrupt_artifact_gracefully(
    client: TestClient,
    session: Session,
    sample_store: Store,
    sample_product: Product,
):
    """
    Test 7: Exception saat rekomendasi otomatis fallback ke POPULARITY_FALLBACK tanpa crash.
    """
    app.state.rec_artifacts = {
        "cosine_similarity": "corrupted-object",
        "svd_model": None,
    }

    res = client.get(
        f"/api/v1/recommendations/{sample_store.id}?k=4",
        headers={"X-Session-ID": "some-session"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["strategy_used"] == "POPULARITY_FALLBACK"
    assert len(data["recommendations"]) >= 1


def test_recommendation_with_real_trained_artifacts(
    client: TestClient,
    session: Session,
    sample_store: Store,
):
    """
    Test 8: Menggunakan artefak nyata yang baru dilatih di disk melalui lifespan loader.
    """
    cosine_art = getattr(app.state, "rec_artifacts", {}).get("cosine_similarity")
    if not cosine_art:
        pytest.skip("Artefak disk belum dimuat")

    prod_ids = cosine_art["product_ids"]
    assert len(prod_ids) >= 2

    pid1 = prod_ids[0]
    pid2 = prod_ids[1]

    p1 = Product(
        id=pid1,
        store_id=sample_store.id,
        name="Real Model Pizza 1",
        price=70000,
        category="Pizza",
        is_active=True,
    )
    p2 = Product(
        id=pid2,
        store_id=sample_store.id,
        name="Real Model Pizza 2",
        price=75000,
        category="Pizza",
        is_active=True,
    )
    session.add_all([p1, p2])
    session.commit()

    sesi_id = "real-artifact-session"
    ev = EventInteraksi(
        store_id=sample_store.id,
        product_id=pid1,
        sesi_id=sesi_id,
        jenis=EventType.VIEW,
    )
    session.add(ev)
    session.commit()

    res = client.get(
        f"/api/v1/recommendations/{sample_store.id}?k=4",
        headers={"X-Session-ID": sesi_id},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["strategy_used"] == "ITEM_BASED_COSINE"
    assert len(data["recommendations"]) >= 1
    assert data["recommendations"][0]["id"] == pid2



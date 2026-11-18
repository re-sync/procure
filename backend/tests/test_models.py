from datetime import datetime
import pytest
from sqlmodel import Session, select, SQLModel
from sqlalchemy.exc import IntegrityError

from app.models import (
    User,
    Store,
    Product,
    Order,
    OrderItem,
    EventInteraksi,
    Promotion,
    UserRole,
    OrderStatus,
    EventType,
    PromoChannel,
)
from scripts.init_db import init_db


def test_create_order_with_sesi_id_and_items(session: Session):
    user = User(
        email="seller@pizzagaza.com",
        password_hash="hash_secret",
        full_name="Owner Pizza Gaza",
        phone="08123456789",
    )
    session.add(user)
    session.commit()

    store = Store(
        user_id=user.id,
        name="Pizza Gaza",
        slug="pizza-gaza",
        phone="08123456789",
        address="Jl. Kaliurang KM 5, Sleman",
    )
    session.add(store)
    session.commit()

    prod = Product(
        store_id=store.id,
        name="Meat Lovers",
        price=50000,
        stock=10,
        category="Pizza",
        taste_profile="Gurih dan Berdaging",
    )
    session.add(prod)
    session.commit()

    order = Order(
        store_id=store.id,
        sesi_id="sess-uuid-1234",
        customer_name="Guest Customer",
        customer_phone="089988776655",
        customer_address="Sleman, Yogyakarta",
        total_amount=50000,
    )
    session.add(order)
    session.commit()

    item = OrderItem(
        order_id=order.id,
        product_id=prod.id,
        product_name=prod.name,
        price_at_purchase=50000,
        quantity=1,
        subtotal=50000,
    )
    session.add(item)
    session.commit()

    saved_order = session.get(Order, order.id)
    assert saved_order is not None
    assert saved_order.sesi_id == "sess-uuid-1234"
    assert len(saved_order.items) == 1
    assert saved_order.items[0].subtotal == 50000
    assert saved_order.items[0].product.name == "Meat Lovers"
    assert saved_order.store.slug == "pizza-gaza"
    assert saved_order.status == OrderStatus.MENUNGGU_KONFIRMASI


def test_all_seven_entities_and_relationships(session: Session):
    # 1. User
    user = User(
        email="admin@procura.id",
        password_hash="secret_hashed",
        full_name="Admin Procura",
        phone="0811111111",
        role=UserRole.ADMIN,
    )
    session.add(user)
    session.commit()

    assert user.id is not None
    assert user.role == UserRole.ADMIN
    assert isinstance(user.created_at, datetime)

    # 2. Store
    store = Store(
        user_id=user.id,
        name="Warung Kopi Senja",
        slug="warung-kopi-senja",
        phone="0812222222",
        address="Jl. Malioboro",
    )
    session.add(store)
    session.commit()

    assert store.user.email == "admin@procura.id"
    assert len(user.stores) == 1

    # 3. Product
    product = Product(
        store_id=store.id,
        name="Kopi Susu Gula Aren",
        description="Espresso dengan susu dan gula aren murni",
        price=18000,
        stock=50,
        category="Minuman",
        taste_profile="Manis Legit",
        main_ingredients="Kopi, Susu, Gula Aren",
        image_url="https://example.com/kopi.jpg",
    )
    session.add(product)
    session.commit()

    assert product.is_active is True
    assert product.store.name == "Warung Kopi Senja"
    assert len(store.products) == 1

    # 4. Order & 5. OrderItem
    order = Order(
        store_id=store.id,
        sesi_id="session-user-999",
        customer_name="Budi Santoso",
        customer_phone="0813333333",
        customer_address="Jl. Palagan No. 10",
        total_amount=36000,
        notes="Less sugar please",
    )
    session.add(order)
    session.commit()

    order_item = OrderItem(
        order_id=order.id,
        product_id=product.id,
        product_name=product.name,
        price_at_purchase=18000,
        quantity=2,
        subtotal=36000,
    )
    session.add(order_item)
    session.commit()

    assert order.items[0].product_id == product.id
    assert order.items[0].order.sesi_id == "session-user-999"
    assert len(product.order_items) == 1

    # 6. EventInteraksi
    event_view = EventInteraksi(
        store_id=store.id,
        product_id=product.id,
        sesi_id="session-user-999",
        jenis=EventType.VIEW,
    )
    event_cart = EventInteraksi(
        store_id=store.id,
        product_id=product.id,
        sesi_id="session-user-999",
        jenis=EventType.ADD_TO_CART,
    )
    session.add(event_view)
    session.add(event_cart)
    session.commit()

    assert len(store.events) == 2
    assert len(product.events) == 2
    assert event_view.jenis == EventType.VIEW
    assert event_cart.jenis == EventType.ADD_TO_CART

    # 7. Promotion
    promo = Promotion(
        store_id=store.id,
        product_id=product.id,
        channel=PromoChannel.WHATSAPP_STATUS,
        generated_text="Promo Spesial Kopi Susu Aren hanya 18rb!",
    )
    session.add(promo)
    session.commit()

    assert len(store.promotions) == 1
    assert len(product.promotions) == 1
    assert promo.channel == PromoChannel.WHATSAPP_STATUS
    assert promo.store.slug == "warung-kopi-senja"


def test_unique_email_constraint(session: Session):
    u1 = User(
        email="unique@procura.id",
        password_hash="p1",
        full_name="User One",
        phone="081",
    )
    session.add(u1)
    session.commit()

    u2 = User(
        email="unique@procura.id",
        password_hash="p2",
        full_name="User Two",
        phone="082",
    )
    session.add(u2)
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


def test_unique_slug_constraint(session: Session):
    user = User(
        email="seller2@procura.id",
        password_hash="p1",
        full_name="Seller Two",
        phone="081",
    )
    session.add(user)
    session.commit()

    s1 = Store(
        user_id=user.id,
        name="Kedai 1",
        slug="kedai-serba-ada",
        phone="081",
    )
    session.add(s1)
    session.commit()

    s2 = Store(
        user_id=user.id,
        name="Kedai 2",
        slug="kedai-serba-ada",
        phone="082",
    )
    session.add(s2)
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()


def test_sesi_id_indexing():
    from app.models.entities import Order, EventInteraksi

    order_sesi_col = Order.__table__.columns["sesi_id"]
    assert order_sesi_col.index is True

    event_sesi_col = EventInteraksi.__table__.columns["sesi_id"]
    assert event_sesi_col.index is True


def test_model_defaults(session: Session):
    user = User(
        email="default_test@procura.id",
        password_hash="hash",
        full_name="Default Tester",
        phone="0899",
    )
    assert user.role == UserRole.SELLER

    store = Store(
        user_id=user.id,
        name="Default Store",
        slug="default-store",
        phone="0899",
    )
    assert store.address is None

    prod = Product(
        store_id=store.id,
        name="Default Product",
        price=10000,
        category="General",
    )
    assert prod.stock == 0
    assert prod.is_active is True
    assert prod.description is None
    assert prod.taste_profile is None
    assert prod.main_ingredients is None
    assert prod.image_url is None

    order = Order(
        store_id=store.id,
        sesi_id="default-sess",
        customer_name="Customer",
        customer_phone="089",
        customer_address="Address",
        total_amount=10000,
    )
    assert order.status == OrderStatus.MENUNGGU_KONFIRMASI
    assert order.notes is None

    item = OrderItem(
        order_id=order.id,
        product_id=prod.id,
        product_name=prod.name,
        price_at_purchase=10000,
        subtotal=10000,
    )
    assert item.quantity == 1

    promo = Promotion(
        store_id=store.id,
        channel=PromoChannel.INSTAGRAM_CAPTION,
        generated_text="Promo default caption",
    )
    assert promo.product_id is None


def test_init_db_creates_metadata_tables():
    init_db()
    table_names = set(SQLModel.metadata.tables.keys())
    expected_tables = {
        "users",
        "stores",
        "products",
        "orders",
        "order_items",
        "event_interaksi",
        "promotions",
    }
    assert expected_tables.issubset(table_names)

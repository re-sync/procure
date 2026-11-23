import json
from pathlib import Path
import pytest
from sqlmodel import Session, select

from app.models.entities import User, Store, Product, Order, OrderItem, EventInteraksi


def test_menu_pizza_gaza_file_content():
    menu_path = Path(__file__).resolve().parent.parent.parent / "analytics" / "data" / "menu_pizza_gaza.json"
    assert menu_path.exists(), f"Menu file not found at {menu_path}"

    with open(menu_path, "r", encoding="utf-8") as f:
        menu_items = json.load(f)

    assert isinstance(menu_items, list)
    assert len(menu_items) >= 100, f"Expected at least 100 menu items, got {len(menu_items)}"

    categories = set()
    for item in menu_items:
        assert "name" in item and item["name"]
        assert "category" in item and item["category"]
        assert "price" in item and 15000 <= item["price"] <= 95000
        assert "taste_profile" in item and item["taste_profile"]
        assert "main_ingredients" in item and item["main_ingredients"]
        categories.add(item["category"])

    expected_categories = {"Pizza", "Calzone", "Frozen Food", "Pasta", "Sides", "Beverages"}
    assert expected_categories.issubset(categories), f"Missing categories: {expected_categories - categories}"


def test_synthetic_data_structure():
    from analytics.scripts.generate_synthetic_data import generate_dataset

    data = generate_dataset(num_orders=50, num_events=200, seed=42)

    assert "users" in data
    assert "stores" in data
    assert "products" in data
    assert "orders" in data
    assert "order_items" in data
    assert "events" in data

    assert len(data["users"]) == 2
    assert len(data["stores"]) == 2
    assert len(data["products"]) >= 100
    assert len(data["orders"]) == 50
    assert len(data["events"]) == 200
    assert len(data["order_items"]) >= 50

    assert "sesi_id" in data["orders"][0]
    assert "sesi_id" in data["events"][0]
    assert "total_amount" in data["orders"][0]

    views_count = sum(1 for e in data["events"] if e["jenis"] == "VIEW")
    carts_count = sum(1 for e in data["events"] if e["jenis"] == "ADD_TO_CART")
    assert carts_count > 0, "Expected at least 1 ADD_TO_CART event"
    ratio = views_count / carts_count
    assert 3.0 <= ratio <= 5.0, f"Expected VIEW:ADD_TO_CART ratio between 3.0 and 5.0, got {ratio:.2f}"


def test_view_to_cart_ratio():
    from analytics.scripts.generate_synthetic_data import generate_dataset

    data = generate_dataset(num_orders=300, num_events=1500, seed=42)
    views_count = sum(1 for e in data["events"] if e["jenis"] == "VIEW")
    carts_count = sum(1 for e in data["events"] if e["jenis"] == "ADD_TO_CART")

    assert carts_count > 0
    ratio = views_count / carts_count
    assert 3.0 <= ratio <= 5.0, (
        f"Expected VIEW:ADD_TO_CART ratio between 3.0 and 5.0 (~4:1), got {ratio:.2f} ({views_count}:{carts_count})"
    )


def test_synthetic_data_sesi_id_linking():
    from analytics.scripts.generate_synthetic_data import generate_dataset

    data = generate_dataset(num_orders=100, num_events=500, seed=42)

    event_sessions = {e["sesi_id"] for e in data["events"]}
    linked_orders = [o for o in data["orders"] if o["sesi_id"] in event_sessions]

    # At least 70% of orders must link their sesi_id to earlier interaction events
    link_rate = len(linked_orders) / len(data["orders"])
    assert link_rate >= 0.70, f"Expected link rate >= 0.70, got {link_rate:.2f}"

    # For linked orders, verify the event happened before or at order creation
    events_by_session = {}
    for ev in data["events"]:
        events_by_session.setdefault(ev["sesi_id"], []).append(ev["created_at"])

    for o in linked_orders:
        earliest_event_time = min(events_by_session[o["sesi_id"]])
        assert earliest_event_time <= o["created_at"], (
            f"Event time {earliest_event_time} should be <= order time {o['created_at']}"
        )


def test_order_total_calculation():
    from analytics.scripts.generate_synthetic_data import generate_dataset

    data = generate_dataset(num_orders=30, num_events=100, seed=42)

    items_by_order = {}
    for item in data["order_items"]:
        assert item["subtotal"] == item["price_at_purchase"] * item["quantity"]
        items_by_order.setdefault(item["order_id"], []).append(item)

    for order in data["orders"]:
        items = items_by_order.get(order["id"], [])
        assert len(items) > 0, f"Order {order['id']} has no items"
        calculated_total = sum(i["subtotal"] for i in items)
        assert order["total_amount"] == calculated_total, (
            f"Order total {order['total_amount']} != items sum {calculated_total}"
        )


def test_database_seeder_execution(session: Session):
    from analytics.scripts.generate_synthetic_data import generate_dataset
    from analytics.scripts.seed_database import seed_data

    dataset = generate_dataset(num_orders=20, num_events=80, seed=42)

    # Test dry-run first
    dry_result = seed_data(session=session, dataset=dataset, dry_run=True)
    assert dry_result["dry_run"] is True
    # In dry run, DB should remain empty
    assert len(session.exec(select(User)).all()) == 0
    assert len(session.exec(select(Order)).all()) == 0

    # Test actual seeding
    seed_result = seed_data(session=session, dataset=dataset, dry_run=False)
    assert seed_result["dry_run"] is False
    assert seed_result["users"] == 2
    assert seed_result["stores"] == 2
    assert seed_result["products"] >= 100
    assert seed_result["orders"] == 20
    assert seed_result["events"] == 80

    # Verify directly from database session
    db_users = session.exec(select(User)).all()
    db_stores = session.exec(select(Store)).all()
    db_products = session.exec(select(Product)).all()
    db_orders = session.exec(select(Order)).all()
    db_items = session.exec(select(OrderItem)).all()
    db_events = session.exec(select(EventInteraksi)).all()

    assert len(db_users) == 2
    assert len(db_stores) == 2
    assert len(db_products) == len(dataset["products"])
    assert len(db_orders) == 20
    assert len(db_items) == len(dataset["order_items"])
    assert len(db_events) == 80


def test_seed_store_3months_idempotent_and_realistic(session: Session, sample_store: Store):
    from scripts.seed_realistic_3months import seed_store_3months

    first = seed_store_3months(session=session, store=sample_store, num_orders=60, days_back=90)
    assert first["products_added"] == 8
    assert first["orders_added"] == 60
    assert first["events_added"] > 100

    # Second run without force is idempotent
    second = seed_store_3months(session=session, store=sample_store, num_orders=60, days_back=90)
    assert second["orders_added"] == 0

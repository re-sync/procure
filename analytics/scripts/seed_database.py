import argparse
import json
import logging
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

# Ensure project root and backend are in sys.path
root_dir = Path(__file__).resolve().parent.parent.parent
backend_dir = root_dir / "backend"
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from sqlmodel import Session, SQLModel, select

from app.database import engine
from app.models.entities import EventInteraksi, Order, OrderItem, Product, Store, User
from app.models.enums import EventType, OrderStatus, UserRole
from analytics.scripts.generate_synthetic_data import generate_dataset, save_dataset_to_file

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


def _parse_datetime(val: Any) -> datetime:
    if isinstance(val, datetime):
        return val
    if isinstance(val, str):
        return datetime.fromisoformat(val)
    raise ValueError(f"Cannot parse datetime from {val}")


def seed_data(
    session: Session,
    dataset: Optional[Dict[str, Any]] = None,
    dry_run: bool = False
) -> Dict[str, Any]:
    """
    Seeds database with dataset using SQLModel Session.
    If dry_run is True, validates and counts records without persisting.
    """
    if dataset is None:
        dataset_file = root_dir / "analytics" / "data" / "synthetic_dataset.json"
        if dataset_file.exists():
            logger.info("Loading existing dataset from %s", dataset_file)
            with open(dataset_file, "r", encoding="utf-8") as f:
                dataset = json.load(f)
        else:
            logger.info("Generating new synthetic dataset (1500 orders, 7500 events)...")
            dataset = generate_dataset(num_orders=1500, num_events=7500, seed=42)

    user_objs: List[User] = []
    for u in dataset.get("users", []):
        user_objs.append(
            User(
                id=u["id"],
                email=u["email"],
                password_hash=u["password_hash"],
                full_name=u["full_name"],
                phone=u["phone"],
                role=UserRole(u["role"]),
                created_at=_parse_datetime(u["created_at"])
            )
        )

    store_objs: List[Store] = []
    for s in dataset.get("stores", []):
        store_objs.append(
            Store(
                id=s["id"],
                user_id=s["user_id"],
                name=s["name"],
                slug=s["slug"],
                phone=s["phone"],
                address=s.get("address"),
                created_at=_parse_datetime(s["created_at"])
            )
        )

    product_objs: List[Product] = []
    for p in dataset.get("products", []):
        product_objs.append(
            Product(
                id=p["id"],
                store_id=p["store_id"],
                name=p["name"],
                description=p.get("description"),
                price=p["price"],
                stock=p.get("stock", 0),
                category=p["category"],
                taste_profile=p.get("taste_profile"),
                main_ingredients=p.get("main_ingredients"),
                image_url=p.get("image_url"),
                is_active=p.get("is_active", True),
                created_at=_parse_datetime(p["created_at"])
            )
        )

    order_objs: List[Order] = []
    for o in dataset.get("orders", []):
        order_objs.append(
            Order(
                id=o["id"],
                store_id=o["store_id"],
                sesi_id=o["sesi_id"],
                customer_name=o["customer_name"],
                customer_phone=o["customer_phone"],
                customer_address=o["customer_address"],
                total_amount=o["total_amount"],
                status=OrderStatus(o["status"]),
                notes=o.get("notes"),
                created_at=_parse_datetime(o["created_at"])
            )
        )

    item_objs: List[OrderItem] = []
    for it in dataset.get("order_items", []):
        item_objs.append(
            OrderItem(
                id=it["id"],
                order_id=it["order_id"],
                product_id=it["product_id"],
                product_name=it["product_name"],
                price_at_purchase=it["price_at_purchase"],
                quantity=it["quantity"],
                subtotal=it["subtotal"]
            )
        )

    event_objs: List[EventInteraksi] = []
    for ev in dataset.get("events", []):
        event_objs.append(
            EventInteraksi(
                id=ev["id"],
                store_id=ev["store_id"],
                product_id=ev["product_id"],
                sesi_id=ev["sesi_id"],
                jenis=EventType(ev["jenis"]),
                created_at=_parse_datetime(ev["created_at"])
            )
        )

    summary = {
        "dry_run": dry_run,
        "users": len(user_objs),
        "stores": len(store_objs),
        "products": len(product_objs),
        "orders": len(order_objs),
        "order_items": len(item_objs),
        "events": len(event_objs)
    }

    if dry_run:
        logger.info("[DRY RUN] Would seed: %s", summary)
        return summary

    logger.info("Seeding database: %s", summary)

    # Clean existing data if present or check to avoid PK collisions
    # In order of foreign keys: Users -> Stores -> Products -> Orders -> Items & Events
    session.add_all(user_objs)
    session.flush()

    session.add_all(store_objs)
    session.flush()

    session.add_all(product_objs)
    session.flush()

    session.add_all(order_objs)
    session.flush()

    session.add_all(item_objs)
    session.add_all(event_objs)

    session.commit()
    logger.info("Seeding completed and committed successfully!")
    return summary


def main():
    parser = argparse.ArgumentParser(description="Seed database with synthetic dataset for Pizza Gaza and comparison store.")
    parser.add_argument("--dry-run", action="store_true", help="Simulate seeding without committing to database.")
    parser.add_argument("--orders", type=int, default=1500, help="Number of orders to generate if no file specified.")
    parser.add_argument("--events", type=int, default=7500, help="Number of events to generate if no file specified.")
    parser.add_argument("--file", type=str, default=None, help="Path to synthetic dataset JSON file.")
    parser.add_argument("--save-json", action="store_true", help="Save generated dataset to analytics/data/synthetic_dataset.json")

    args = parser.parse_args()

    dataset = None
    if args.file:
        filepath = Path(args.file)
        if not filepath.exists():
            logger.error("Specified dataset file not found: %s", filepath)
            sys.exit(1)
        with open(filepath, "r", encoding="utf-8") as f:
            dataset = json.load(f)
    else:
        logger.info("Generating synthetic dataset (%d orders, %d events)...", args.orders, args.events)
        dataset = generate_dataset(num_orders=args.orders, num_events=args.events, seed=42)
        if args.save_json:
            save_path = save_dataset_to_file(dataset)
            logger.info("Saved generated dataset to %s", save_path)

    # Ensure tables exist
    SQLModel.metadata.create_all(engine)

    with Session(engine) as session:
        result = seed_data(session=session, dataset=dataset, dry_run=args.dry_run)

    print("--- Database Seeding Result ---")
    for key, val in result.items():
        print(f"  {key}: {val}")


if __name__ == "__main__":
    main()

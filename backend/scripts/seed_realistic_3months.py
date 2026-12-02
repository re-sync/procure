import argparse
from datetime import datetime, timedelta, timezone
import random
import sys
from pathlib import Path
import uuid

from sqlmodel import Session, select

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.common.security import hash_password
from app.database import engine
from app.models.entities import EventInteraksi, Order, OrderItem, Product, Promotion, Store, User
from app.models.enums import EventType, OrderStatus, PromoChannel, UserRole

SAMPLE_MENU = [
    {
        "name": "Pizza Meat Lovers",
        "category": "Pizza",
        "price": 55000,
        "stock": 25,
        "description": "Pizza topping daging sapi cincang, sosis, dan keju mozzarella lumer.",
        "taste_profile": "Gurih, Keju",
        "main_ingredients": "Daging sapi, sosis, mozzarella",
    },
    {
        "name": "Pizza Pepperoni Crispy",
        "category": "Pizza",
        "price": 52000,
        "stock": 20,
        "description": "Pepperoni panggang renyah dengan saus tomat basil rumahan.",
        "taste_profile": "Gurih, Sedikit Pedas",
        "main_ingredients": "Pepperoni sapi, saus tomat, mozzarella",
    },
    {
        "name": "Ayam Geprek Sambal Matah",
        "category": "Makanan",
        "price": 24000,
        "stock": 35,
        "description": "Ayam goreng tepung renyah dengan sambal matah segar khas Bali.",
        "taste_profile": "Pedas, Gurih",
        "main_ingredients": "Dada ayam, bawang merah, serai, cabai rawit",
    },
    {
        "name": "Tahu Walik Crispy",
        "category": "Camilan",
        "price": 15000,
        "stock": 40,
        "description": "Tahu goreng isi aci gurih dengan cocolan sambal kecap.",
        "taste_profile": "Gurih, Renyah",
        "main_ingredients": "Tahu pong, tepung tapioka, daun bawang",
    },
    {
        "name": "Kentang Goreng Keju",
        "category": "Camilan",
        "price": 18000,
        "stock": 30,
        "description": "Kentang goreng renyah disiram saus keju hangat.",
        "taste_profile": "Gurih, Creamy",
        "main_ingredients": "Kentang, saus keju cheddar",
    },
    {
        "name": "Es Kopi Susu Gula Aren",
        "category": "Minuman",
        "price": 18000,
        "stock": 50,
        "description": "Espresso robusta dengan susu segar dan gula aren murni.",
        "taste_profile": "Manis, Creamy",
        "main_ingredients": "Kopi robusta, susu segar, gula aren",
    },
    {
        "name": "Es Teh Lemon Segar",
        "category": "Minuman",
        "price": 10000,
        "stock": 60,
        "description": "Teh melati dingin dengan perasan lemon asli.",
        "taste_profile": "Manis, Segar",
        "main_ingredients": "Teh melati, lemon, gula tebu",
    },
    {
        "name": "Dimsum Ayam Mentai",
        "category": "Camilan",
        "price": 28000,
        "stock": 22,
        "description": "4 pcs dimsum ayam udang dengan saus mentai bakar.",
        "taste_profile": "Gurih, Creamy",
        "main_ingredients": "Daging ayam, udang, saus mentai",
    },
]

CUSTOMER_NAMES = [
    "Budi Santoso",
    "Siti Rahmawati",
    "Andi Wijaya",
    "Dewi Lestari",
    "Rizky Pratama",
    "Nadia Putri",
    "Fajar Nugroho",
    "Rina Kusuma",
    "Dimas Saputra",
    "Aulia Sari",
]

ADDRESSES = [
    "Jl. Kaliurang KM 6, Sleman",
    "Jl. Gejayan No. 18, Depok",
    "Jl. Malioboro No. 42, Yogyakarta",
    "Jl. Seturan Raya No. 9, Sleman",
    "Jl. Parangtritis KM 4, Bantul",
    "Jl. Solo No. 115, Gondokusuman",
]


# Jam makan ditentukan dalam WIB (UTC+7), lalu disimpan sebagai UTC seperti pesanan asli aplikasi.
WIB = timezone(timedelta(hours=7), "WIB")


def _pick_realistic_timestamp(rng: random.Random, now: datetime, days_back: int) -> datetime:
    # Weight recent days & weekends slightly higher, and concentrate around lunch (11-14) and dinner (18-22) WIB
    now_wib = now.astimezone(WIB)
    day_offset = rng.randint(0, days_back - 1)
    base_date = (now_wib - timedelta(days=day_offset)).date()
    if base_date.weekday() in (4, 5, 6) or rng.random() < 0.7:
        pass
    else:
        # Shift half of quiet weekday orders toward Fri/Sat/Sun for clear heatmap peaks
        shift = (4 - base_date.weekday()) % 7
        base_date = min(now_wib.date(), base_date + timedelta(days=shift))

    hour_bucket = rng.choices(
        [9, 12, 13, 16, 19, 20, 21, 23],
        weights=[8, 18, 16, 10, 22, 24, 15, 5],
        k=1,
    )[0]
    minute = rng.randint(0, 59)
    created_wib = datetime(
        base_date.year,
        base_date.month,
        base_date.day,
        hour_bucket,
        minute,
        tzinfo=WIB,
    )
    # Jam makan hari ini yang belum terjadi dipindah ke hari sebelumnya (jam WIB tetap),
    # agar tidak ada pesanan bertanggal di masa depan
    if created_wib > now_wib:
        created_wib -= timedelta(days=1)
    return created_wib.astimezone(timezone.utc)


def seed_store_3months(
    session: Session,
    store: Store,
    num_orders: int = 180,
    days_back: int = 90,
    seed: int = 42,
    force: bool = False,
) -> dict[str, int]:
    """Populate 90 days of realistic orders, basket pairs, events, and promos for a store."""
    existing_orders = session.exec(select(Order.id).where(Order.store_id == store.id)).all()
    if len(existing_orders) >= 50 and not force:
        return {"products_added": 0, "orders_added": 0, "events_added": 0, "promotions_added": 0}

    rng = random.Random(seed)
    now = datetime.now(timezone.utc)

    existing_products = list(
        session.exec(select(Product).where(Product.store_id == store.id)).all()
    )
    existing_names = {p.name.lower() for p in existing_products}
    products_added = 0
    for item in SAMPLE_MENU:
        if item["name"].lower() not in existing_names:
            prod = Product(store_id=store.id, is_active=True, **item)
            session.add(prod)
            existing_products.append(prod)
            products_added += 1
    session.flush()

    active_products = [p for p in existing_products if p.is_active]
    if len(active_products) < 2:
        return {"products_added": products_added, "orders_added": 0, "events_added": 0, "promotions_added": 0}

    # Build natural combo pairs from available products
    by_name = {p.name: p for p in active_products}
    combo_pairs = [
        (by_name.get("Pizza Meat Lovers"), by_name.get("Es Kopi Susu Gula Aren")),
        (by_name.get("Ayam Geprek Sambal Matah"), by_name.get("Es Teh Lemon Segar")),
        (by_name.get("Tahu Walik Crispy"), by_name.get("Kentang Goreng Keju")),
    ]
    combo_pairs = [(a, b) for a, b in combo_pairs if a and b]

    orders_added = 0
    events_added = 0

    for idx in range(num_orders):
        created_at = _pick_realistic_timestamp(rng, now, days_back)
        sesi_id = str(uuid.uuid4())
        age_days = (now - created_at).days

        if age_days <= 1:
            order_status = rng.choices(
                [OrderStatus.MENUNGGU_KONFIRMASI, OrderStatus.DIKONFIRMASI, OrderStatus.SELESAI],
                weights=[50, 30, 20],
                k=1,
            )[0]
        else:
            order_status = rng.choices(
                [OrderStatus.SELESAI, OrderStatus.DIKONFIRMASI, OrderStatus.DITOLAK],
                weights=[78, 12, 10],
                k=1,
            )[0]

        # 55% multi-item orders so Market Basket Analysis has strong real patterns
        if combo_pairs and rng.random() < 0.45:
            a, b = rng.choice(combo_pairs)
            chosen = [a, b]
            if rng.random() < 0.3 and len(active_products) > 2:
                extra = rng.choice(active_products)
                if extra.id not in {a.id, b.id}:
                    chosen.append(extra)
        else:
            k = rng.choices([1, 2, 3], weights=[45, 38, 17], k=1)[0]
            chosen = rng.sample(active_products, min(k, len(active_products)))

        line_items = []
        total_amount = 0
        for prod in chosen:
            qty = rng.choices([1, 2, 3], weights=[65, 25, 10], k=1)[0]
            subtotal = prod.price * qty
            total_amount += subtotal
            line_items.append((prod, qty, subtotal))

        order = Order(
            store_id=store.id,
            sesi_id=sesi_id,
            customer_name=rng.choice(CUSTOMER_NAMES),
            customer_phone=f"0812{rng.randint(10000000, 99999999)}",
            customer_address=rng.choice(ADDRESSES),
            total_amount=total_amount,
            status=order_status,
            notes="Sambal dipisah" if rng.random() < 0.25 else None,
            created_at=created_at,
        )
        session.add(order)
        session.flush()
        orders_added += 1

        for prod, qty, subtotal in line_items:
            session.add(
                OrderItem(
                    order_id=order.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    price_at_purchase=prod.price,
                    quantity=qty,
                    subtotal=subtotal,
                )
            )
            # Record realistic funnel events leading to the order
            session.add(
                EventInteraksi(
                    store_id=store.id,
                    product_id=prod.id,
                    sesi_id=sesi_id,
                    jenis=EventType.VIEW,
                    created_at=created_at - timedelta(minutes=8),
                )
            )
            session.add(
                EventInteraksi(
                    store_id=store.id,
                    product_id=prod.id,
                    sesi_id=sesi_id,
                    jenis=EventType.ADD_TO_CART,
                    created_at=created_at - timedelta(minutes=3),
                )
            )
            events_added += 2

        # Add extra browse-only VIEW events
        browse_prod = rng.choice(active_products)
        session.add(
            EventInteraksi(
                store_id=store.id,
                product_id=browse_prod.id,
                sesi_id=sesi_id,
                jenis=EventType.VIEW,
                created_at=created_at - timedelta(minutes=10),
            )
        )
        events_added += 1

    existing_promos = session.exec(select(Promotion.id).where(Promotion.store_id == store.id)).all()
    promotions_added = 0
    if len(existing_promos) < 2 and active_products:
        sample_p = active_products[0]
        session.add(
            Promotion(
                store_id=store.id,
                product_id=sample_p.id,
                channel=PromoChannel.WHATSAPP_STATUS,
                generated_text=f"Lapar malam ini? Cobain {sample_p.name} cuma Rp {sample_p.price:,} di {store.name}!",
                created_at=now - timedelta(days=5),
            )
        )
        promotions_added += 1

    session.commit()
    return {
        "products_added": products_added,
        "orders_added": orders_added,
        "events_added": events_added,
        "promotions_added": promotions_added,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed 3 months of realistic Procura data")
    parser.add_argument("--store-slug", default=None, help="Target store slug (default: all stores)")
    parser.add_argument("--orders", type=int, default=180, help="Number of orders over 90 days")
    parser.add_argument("--force", action="store_true", help="Seed even if store already has >=50 orders")
    args = parser.parse_args()

    with Session(engine) as session:
        stmt = select(Store)
        if args.store_slug:
            stmt = stmt.where(Store.slug == args.store_slug)
        stores = list(session.exec(stmt).all())

        if not stores:
            demo_user = User(
                email="seller@pizzagaza.id",
                password_hash=hash_password("password123"),
                full_name="Pemilik Toko Contoh",
                phone="081234567890",
                role=UserRole.SELLER,
            )
            session.add(demo_user)
            session.flush()
            demo_store = Store(
                user_id=demo_user.id,
                name="Reseller Contoh Sleman",
                slug=args.store_slug or "reseller-contoh",
                phone="081234567890",
                address="Jl. Kaliurang KM 6, Sleman",
            )
            session.add(demo_store)
            session.commit()
            session.refresh(demo_store)
            stores = [demo_store]

        for store in stores:
            stats = seed_store_3months(
                session=session,
                store=store,
                num_orders=args.orders,
                force=args.force,
            )
            print(f"[{store.slug}] seeded -> {stats}")


if __name__ == "__main__":
    main()

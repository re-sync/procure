import json
import random
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

# Ensure project root is in sys.path
root_dir = Path(__file__).resolve().parent.parent.parent
backend_dir = root_dir / "backend"
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.models.enums import EventType, OrderStatus, UserRole

# Jam makan ditentukan dalam WIB (UTC+7). Semua waktu dikonversi ke UTC sebelum dikembalikan,
# sama seperti aplikasi menyimpan created_at dalam UTC.
WIB = timezone(timedelta(hours=7), "WIB")

# Default weights for hours of day in WIB (peaks at lunch 12-14 and dinner 18-21)
HOUR_WEIGHTS = {
    0: 0.5, 1: 0.2, 2: 0.1, 3: 0.1, 4: 0.2, 5: 0.5,
    6: 1.0, 7: 1.5, 8: 2.0, 9: 3.0, 10: 4.5, 11: 7.0,
    12: 12.0, 13: 11.0, 14: 6.0, 15: 4.5, 16: 5.5, 17: 7.0,
    18: 12.5, 19: 13.0, 20: 10.5, 21: 5.5, 22: 3.0, 23: 1.5
}

CUSTOMER_NAMES = [
    "Budi Santoso", "Siti Rahmawati", "Ahmad Fauzi", "Dewi Lestari", "Rizky Pratama",
    "Nadia Putri", "Agus Setiawan", "Rina Marlina", "Hendra Gunawan", "Eka Saputra",
    "Putri Utami", "Fajar Nugraha", "Mega Wulandari", "Aditya Perkasa", "Intan Permata",
    "Bambang Wijaya", "Sri Wahyuni", "Dimas Anggara", "Nurul Hidayah", "Bayu Wicaksono",
    "Tri Susanti", "Doni Prasetyo", "Maya Safitri", "Wahyu Ramadhan", "Dian Sastro"
]

CUSTOMER_ADDRESSES = [
    "Jl. Soekarno Hatta No. 45, Lowokwaru, Malang",
    "Jl. MT Haryono No. 12, Dinoyo, Malang",
    "Jl. Bendungan Sigura-gura No. 18, Sumbersari, Malang",
    "Jl. Veteran No. 22, Ketawanggede, Malang",
    "Jl. Ijen No. 10, Klojen, Malang",
    "Jl. Borobudur No. 8, Mojolangu, Malang",
    "Jl. Candi Panggung No. 34, Mojolangu, Malang",
    "Jl. Danau Toba No. 56, Sawojajar, Malang",
    "Jl. Terusan Surabaya No. 14, Gading Kasri, Malang",
    "Jl. Kawi No. 29, Bareng, Malang"
]

CUSTOMER_NOTES = [
    "Tolong banyakin saus sambal ya",
    "Jangan terlalu pedas, untuk anak-anak",
    "Tolong pisahkan saus dan mayones",
    "Mohon diantar pas jam istirahat kantor",
    "Pintu pagar warna hitam, ketuk saja",
    "Bungkus rapi untuk acara kumpul keluarga",
    None,
    None,
    None,
    None
]

DAPUR_FROZEN_MENU = [
    {
        "name": "Frozen Dimsum Ayam Jamur Premium (Pack Isi 10)",
        "category": "Frozen Food",
        "price": 38000,
        "taste_profile": "Gurih Lembut Daging Ayam",
        "main_ingredients": "Dada ayam cincang, jamur kuping, kulit dimsum gandum, minyak wijen, saus chili oil",
        "description": "Dimsum ayam kenyal gurih dengan cincangan jamur kuping, lengkap dengan saus sambal khas."
    },
    {
        "name": "Frozen Bakso Sapi Urat Malang (Pack 500gr)",
        "category": "Frozen Food",
        "price": 55000,
        "taste_profile": "Gurih Daging Mantap Kenyal",
        "main_ingredients": "Daging sapi lokal segar, urat sapi cincang, bumbu kaldu rempah, bawang goreng, biang kuah",
        "description": "Bakso urat khas Malang dengan tekstur kenyal alami dan kuah kaldu sapi pekat gurih."
    },
    {
        "name": "Frozen Siomay Bandung Ikan Tenggiri Asli (Isi 10)",
        "category": "Frozen Food",
        "price": 45000,
        "taste_profile": "Gurih Ikan Manis Kacang",
        "main_ingredients": "Daging ikan tenggiri murni, labu siam, bumbu kacang kental sangrai, kecap manis, jeruk limau",
        "description": "Siomay ikan tenggiri lembut tanpa amis disajikan dengan bumbu kacang sangrai medok."
    },
    {
        "name": "Frozen Pempek Palembang Campur Cuko Asli (Isi 10)",
        "category": "Frozen Food",
        "price": 50000,
        "taste_profile": "Gurih Ikan Asam Pedas Cuko",
        "main_ingredients": "Ikan tenggiri, sagu tani super, gula batok linggau, asam jawa, cabai rawit hijau, ebi",
        "description": "Aneka pempek kapal selam mini, lenjer, dan adaan dengan kuah cuko pedas asam manis kental."
    },
    {
        "name": "Frozen Kebab Daging Sapi Mini (Pack Isi 10)",
        "category": "Frozen Food",
        "price": 42000,
        "taste_profile": "Gurih Smoky Rempah Manis",
        "main_ingredients": "Tortilla gandum krispi, irisan daging kebab panggang, saus keju manis, mayones, saus tomat",
        "description": "Kebab mini isi daging sapi empuk praktis dipanggang teflon untuk camilan anak."
    },
    {
        "name": "Frozen Donat Kentang Lembut Kampung (Pack Isi 10)",
        "category": "Frozen Food",
        "price": 28000,
        "taste_profile": "Manis Lembut Empuk",
        "main_ingredients": "Kentang kukus murni, tepung terigu protein tinggi, ragi, mentega, gula halus terpisah",
        "description": "Donat kentang tradisional super menul yang tahan empuk berhari-hari dengan taburan gula halus."
    },
    {
        "name": "Frozen Roti Maryam Coklat Lumer (Isi 5 Pcs)",
        "category": "Frozen Food",
        "price": 30000,
        "taste_profile": "Gurih Manis Coklat Meleleh",
        "main_ingredients": "Adonan canai gandum berlapis, mentega samin, pasta coklat pekat, susu murni",
        "description": "Roti canai lembut berserat dengan isian pasta coklat manis yang melimpah."
    },
    {
        "name": "Frozen Sosis Solo Ayam Suwir Bumbu Basah (Isi 10)",
        "category": "Frozen Food",
        "price": 32000,
        "taste_profile": "Manis Gurih Rempah Opor",
        "main_ingredients": "Kulit dadar telur tipis, suwiran dada ayam bumbu opor ketumbar, santan kelapa, daun salam",
        "description": "Kudapan legendaris Solo dengan isian ayam suwir gurih manis berselimut dadar telur lembut."
    },
    {
        "name": "Frozen Lumpia Semarang Rebung & Ayam (Isi 5 Pcs)",
        "category": "Frozen Food",
        "price": 35000,
        "taste_profile": "Manis Gurih Renyah Khas",
        "main_ingredients": "Kulit lumpia renyah, tumisan rebung muda wangi, daging ayam cincang, saus bawang manis kental",
        "description": "Lumpia Semarang rebung muda segar tidak berbau apek dengan saus manis bawang putih khas."
    },
    {
        "name": "Frozen Cireng Salju Bumbu Rujak Pedas (Isi 20)",
        "category": "Frozen Food",
        "price": 20000,
        "taste_profile": "Gurih Renyah Kenyal & Pedas Manis",
        "main_ingredients": "Tapioka super, bawang putih, daun kucai, sambal rujak gula merah asem pedas",
        "description": "Cireng salju renyah di luar kenyal lembut di dalam dengan cocolan sambal rujak legit."
    },
    {
        "name": "Frozen Tahu Bakso Sapi Khas Ungaran (Isi 10)",
        "category": "Frozen Food",
        "price": 36000,
        "taste_profile": "Gurih Daging Padat Mantap",
        "main_ingredients": "Tahu pong goreng pilihan, isian adonan bakso daging sapi cincang, bawang putih goreng",
        "description": "Tahu goreng cokelat berkulit padat terisi adonan bakso sapi gurih kenyal."
    },
    {
        "name": "Frozen Otak-Otak Ikan Tenggiri Goreng (Pack 500gr)",
        "category": "Frozen Food",
        "price": 34000,
        "taste_profile": "Gurih Ikan Aromatik Daun Bawang",
        "main_ingredients": "Daging ikan tenggiri giling, santan kental, irisan daun bawang, rempah lada putih, saus kacang",
        "description": "Otak-otak ikan goreng gurih wangi daun bawang, sangat cocok dicocol saus asam pedas."
    },
    {
        "name": "Frozen Rolade Daging Sapi Wortel (Pack 400gr)",
        "category": "Frozen Food",
        "price": 42000,
        "taste_profile": "Gurih Halus Bergizi",
        "main_ingredients": "Daging sapi cincang halus, parutan wortel manis, telur dadar pembungkus, pala bubuk, merica",
        "description": "Rolade sapi padat bergizi siap potong dan goreng untuk lauk sehat keluarga."
    },
    {
        "name": "Frozen Martabak Telur Daging Mini (Isi 8 Pcs)",
        "category": "Frozen Food",
        "price": 37000,
        "taste_profile": "Renyah Gurih Daun Bawang Daging",
        "main_ingredients": "Kulit martabak renyah, daging sapi cincang kari, irisan melimpah daun bawang, telur bebek",
        "description": "Martabak telur mini renyah berkulit garing berpadu gurih bumbu kari daging harum."
    },
    {
        "name": "Frozen Risoles Smoked Beef Mayo Keju (Isi 8 Pcs)",
        "category": "Frozen Food",
        "price": 38000,
        "taste_profile": "Creamy Gurih Lumer di Mulut",
        "main_ingredients": "Kulit risol lembut, irisan smoked beef, telur rebus, keju cheddar melt, saus mayones spesial",
        "description": "Risoles isi smoked beef dan mayones melimpah yang lumer gurih saat digigit hangat."
    }
]


def _sample_hour(rng: random.Random) -> int:
    hours = list(HOUR_WEIGHTS.keys())
    weights = list(HOUR_WEIGHTS.values())
    return rng.choices(hours, weights=weights, k=1)[0]


def _sample_timestamp(base_time: datetime, rng: random.Random, max_days_ago: int = 30) -> datetime:
    days_ago = rng.randint(0, max_days_ago)
    hour = _sample_hour(rng)
    minute = rng.randint(0, 59)
    second = rng.randint(0, 59)
    dt = base_time - timedelta(days=days_ago)
    return dt.replace(hour=hour, minute=minute, second=second, microsecond=0)


def generate_dataset(
    num_orders: int = 300,
    num_events: int = 1500,
    seed: Optional[int] = None
) -> Dict[str, Any]:
    """
    Generate synthetic data for Pizza Gaza UMKM and comparison store (Dapur Frozen Mitra).
    Includes stores, products, orders, order_items, and interaction events.
    """
    rng = random.Random(seed)
    # Tanggal acuan dalam WIB; jam pesanan dari HOUR_WEIGHTS ikut WIB
    base_time = datetime(2026, 11, 18, 12, 0, 0, tzinfo=WIB)

    # 1. Users
    user_pizza_gaza = {
        "id": str(uuid.UUID("11111111-1111-4111-8111-111111111111")),
        "email": "kiki@pizzagaza.com",
        "password_hash": "pbkdf2:sha256:600000$dummyhash$pizzagaza12345",
        "full_name": "Kiki Gaza",
        "phone": "081234567890",
        "role": UserRole.SELLER.value,
        "created_at": base_time - timedelta(days=90)
    }

    user_dapur_frozen = {
        "id": str(uuid.UUID("22222222-2222-4222-8222-222222222222")),
        "email": "mitra@dapurfrozen.com",
        "password_hash": "pbkdf2:sha256:600000$dummyhash$dapurfrozen12345",
        "full_name": "Mitra Frozen",
        "phone": "081298765432",
        "role": UserRole.SELLER.value,
        "created_at": base_time - timedelta(days=90)
    }

    users = [user_pizza_gaza, user_dapur_frozen]

    # 2. Stores
    store_pizza_gaza = {
        "id": str(uuid.UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")),
        "user_id": user_pizza_gaza["id"],
        "name": "Pizza Gaza",
        "slug": "pizza-gaza",
        "phone": "081234567890",
        "address": "Jl. Mayjen Panjaitan No. 88, Malang, Jawa Timur",
        "created_at": base_time - timedelta(days=90)
    }

    store_dapur_frozen = {
        "id": str(uuid.UUID("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")),
        "user_id": user_dapur_frozen["id"],
        "name": "Dapur Frozen Mitra",
        "slug": "dapur-frozen",
        "phone": "081298765432",
        "address": "Jl. Soekarno Hatta No. 12, Malang, Jawa Timur",
        "created_at": base_time - timedelta(days=90)
    }

    stores = [store_pizza_gaza, store_dapur_frozen]

    # 3. Products
    menu_path = root_dir / "analytics" / "data" / "menu_pizza_gaza.json"
    if not menu_path.exists():
        raise FileNotFoundError(f"Menu file not found: {menu_path}")

    with open(menu_path, "r", encoding="utf-8") as f:
        pizza_gaza_raw = json.load(f)

    products = []
    # Pizza Gaza products
    for idx, item in enumerate(pizza_gaza_raw):
        # Deterministic UUID if seed is set or sequential
        prod_uuid = str(uuid.UUID(f"00000001-0000-4000-8000-{idx:012d}"))
        products.append({
            "id": prod_uuid,
            "store_id": store_pizza_gaza["id"],
            "name": item["name"],
            "category": item["category"],
            "price": item["price"],
            "taste_profile": item.get("taste_profile"),
            "main_ingredients": item.get("main_ingredients"),
            "description": item.get("description"),
            "image_url": f"/images/products/{item['category'].lower().replace(' ', '_')}_{idx+1}.jpg",
            "stock": rng.randint(25, 100),
            "is_active": True,
            "created_at": base_time - timedelta(days=60)
        })

    # Dapur Frozen products
    for idx, item in enumerate(DAPUR_FROZEN_MENU):
        prod_uuid = str(uuid.UUID(f"00000002-0000-4000-8000-{idx:012d}"))
        products.append({
            "id": prod_uuid,
            "store_id": store_dapur_frozen["id"],
            "name": item["name"],
            "category": item["category"],
            "price": item["price"],
            "taste_profile": item.get("taste_profile"),
            "main_ingredients": item.get("main_ingredients"),
            "description": item.get("description"),
            "image_url": f"/images/products/frozen_mitra_{idx+1}.jpg",
            "stock": rng.randint(20, 80),
            "is_active": True,
            "created_at": base_time - timedelta(days=60)
        })

    products_by_store = {
        store_pizza_gaza["id"]: [p for p in products if p["store_id"] == store_pizza_gaza["id"]],
        store_dapur_frozen["id"]: [p for p in products if p["store_id"] == store_dapur_frozen["id"]]
    }

    # 4. Orders and OrderItems
    orders = []
    order_items = []
    events = []

    # Number of orders to link to sessions (75% to comfortably exceed the 70% threshold)
    num_linked_orders = int(num_orders * 0.75) if num_orders > 0 else 0

    order_status_pool = (
        [OrderStatus.SELESAI.value] * 14 +
        [OrderStatus.DIKONFIRMASI.value] * 3 +
        [OrderStatus.MENUNGGU_KONFIRMASI.value] * 2 +
        [OrderStatus.DITOLAK.value] * 1
    )

    for i in range(num_orders):
        order_id = str(uuid.uuid4())
        sesi_id = str(uuid.uuid4())
        is_linked = i < num_linked_orders

        # Pick store (~80% Pizza Gaza, ~20% Dapur Frozen)
        store_id = store_pizza_gaza["id"] if rng.random() < 0.8 else store_dapur_frozen["id"]
        store_prods = products_by_store[store_id]

        order_time = _sample_timestamp(base_time, rng, max_days_ago=30)
        status = rng.choice(order_status_pool)

        # 1 to 3 items per order
        num_items = rng.randint(1, 3)
        chosen_products = rng.sample(store_prods, k=min(num_items, len(store_prods)))

        current_items = []
        total_amount = 0

        for prod in chosen_products:
            qty = rng.randint(1, 2) if prod["price"] > 60000 else rng.randint(1, 3)
            subtotal = prod["price"] * qty
            total_amount += subtotal

            current_items.append({
                "id": str(uuid.uuid4()),
                "order_id": order_id,
                "product_id": prod["id"],
                "product_name": prod["name"],
                "price_at_purchase": prod["price"],
                "quantity": qty,
                "subtotal": subtotal
            })

        order_items.extend(current_items)

        orders.append({
            "id": order_id,
            "store_id": store_id,
            "sesi_id": sesi_id,
            "customer_name": rng.choice(CUSTOMER_NAMES),
            "customer_phone": f"081{rng.randint(10000000, 99999999)}",
            "customer_address": rng.choice(CUSTOMER_ADDRESSES),
            "total_amount": total_amount,
            "status": status,
            "notes": rng.choice(CUSTOMER_NOTES),
            "created_at": order_time
        })

        # If this order is in the linked cohort, create prior interaction events in this session
        if is_linked:
            # A realistic customer browses 2-4 other products before viewing & adding the purchased product(s)
            other_prods = [p for p in store_prods if p["id"] not in {cp["id"] for cp in chosen_products}]
            num_browse_prods = min(rng.randint(2, 4), len(other_prods))
            browsed_others = rng.sample(other_prods, k=num_browse_prods) if other_prods else []

            # 1. VIEW events for other browsed products (earlier browsing)
            for other_p in browsed_others:
                browse_delay = rng.randint(25, 55)
                browse_time = order_time - timedelta(minutes=browse_delay, seconds=rng.randint(0, 59))
                events.append({
                    "id": str(uuid.uuid4()),
                    "store_id": store_id,
                    "product_id": other_p["id"],
                    "sesi_id": sesi_id,
                    "jenis": EventType.VIEW.value,
                    "created_at": browse_time
                })

            # 2. VIEW for each purchased product
            for prod in chosen_products:
                view_delay = rng.randint(10, 24)
                view_time = order_time - timedelta(minutes=view_delay, seconds=rng.randint(0, 59))
                events.append({
                    "id": str(uuid.uuid4()),
                    "store_id": store_id,
                    "product_id": prod["id"],
                    "sesi_id": sesi_id,
                    "jenis": EventType.VIEW.value,
                    "created_at": view_time
                })

            # 3. ADD_TO_CART for primary purchased product (and occasionally secondary) to maintain ~4:1 VIEW:CART ratio
            target_carts = max(1, int(num_events / 5.0))
            cart_delay = rng.randint(1, 9)
            cart_time = order_time - timedelta(minutes=cart_delay, seconds=rng.randint(0, 59))
            events.append({
                "id": str(uuid.uuid4()),
                "store_id": store_id,
                "product_id": chosen_products[0]["id"],
                "sesi_id": sesi_id,
                "jenis": EventType.ADD_TO_CART.value,
                "created_at": cart_time
            })

            # If multi-item order, optionally add second product if cart count is below target budget
            if len(chosen_products) > 1 and rng.random() < 0.25:
                current_carts = sum(1 for e in events if e["jenis"] == EventType.ADD_TO_CART.value)
                if current_carts < target_carts:
                    cart2_delay = rng.randint(1, cart_delay)
                    cart2_time = order_time - timedelta(minutes=cart2_delay, seconds=rng.randint(0, 59))
                    events.append({
                        "id": str(uuid.uuid4()),
                        "store_id": store_id,
                        "product_id": chosen_products[1]["id"],
                        "sesi_id": sesi_id,
                        "jenis": EventType.ADD_TO_CART.value,
                        "created_at": cart2_time
                    })

    # Sort orders by created_at
    orders.sort(key=lambda x: x["created_at"])

    # Map events by sesi_id
    session_to_events: Dict[str, List[dict]] = {}
    for ev in events:
        session_to_events.setdefault(ev["sesi_id"], []).append(ev)

    # Explicitly filter linked orders by session ID to avoid sort-index mismatch
    linked_orders = [o for o in orders if o["sesi_id"] in session_to_events]

    # Now adjust events to match requested `num_events`
    # If events from linked orders exceed num_events, trim while maintaining link rate and ~4:1 ratio
    if len(events) > num_events:
        trimmed_events = []
        trimmed_ids = set()

        # Priority: Ensure each linked order has at least 1 VIEW event
        for o in linked_orders:
            if len(trimmed_events) >= num_events:
                break
            evs = session_to_events.get(o["sesi_id"], [])
            if evs:
                trimmed_events.append(evs[0])
                trimmed_ids.add(evs[0]["id"])

        # Maintain ~4:1 ratio among remaining slots
        target_carts = max(1, int(num_events / 5.0))
        current_carts = sum(1 for e in trimmed_events if e["jenis"] == EventType.ADD_TO_CART.value)
        needed_carts = max(0, target_carts - current_carts)

        remaining_carts = [
            e for e in events
            if e["id"] not in trimmed_ids and e["jenis"] == EventType.ADD_TO_CART.value
        ]
        for c in remaining_carts[:needed_carts]:
            if len(trimmed_events) >= num_events:
                break
            trimmed_events.append(c)
            trimmed_ids.add(c["id"])

        remaining_other = [e for e in events if e["id"] not in trimmed_ids]
        for e in remaining_other:
            if len(trimmed_events) >= num_events:
                break
            trimmed_events.append(e)
            trimmed_ids.add(e["id"])

        events = trimmed_events

    elif len(events) < num_events:
        # Generate independent visitor browsing sessions targeting ~4:1 VIEW:ADD_TO_CART ratio
        target_carts = max(1, int(num_events / 5.0))
        while len(events) < num_events:
            browse_sesi_id = str(uuid.uuid4())
            session_time = _sample_timestamp(base_time, rng, max_days_ago=30)
            target_store = store_pizza_gaza["id"] if rng.random() < 0.8 else store_dapur_frozen["id"]
            avail_prods = products_by_store[target_store]

            num_session_prods = rng.randint(2, 5)
            sampled_prods = rng.sample(avail_prods, k=min(num_session_prods, len(avail_prods)))

            for p_idx, prod in enumerate(sampled_prods):
                if len(events) >= num_events:
                    break
                ev_time = session_time + timedelta(minutes=p_idx * 3, seconds=rng.randint(0, 45))
                events.append({
                    "id": str(uuid.uuid4()),
                    "store_id": target_store,
                    "product_id": prod["id"],
                    "sesi_id": browse_sesi_id,
                    "jenis": EventType.VIEW.value,
                    "created_at": ev_time
                })

            # Add an unpurchased cart item if below target_carts
            current_carts = sum(1 for e in events if e["jenis"] == EventType.ADD_TO_CART.value)
            if len(events) < num_events and current_carts < target_carts and rng.random() < 0.35:
                cart_prod = rng.choice(sampled_prods)
                cart_time = session_time + timedelta(minutes=len(sampled_prods) * 3 + 1, seconds=rng.randint(5, 30))
                events.append({
                    "id": str(uuid.uuid4()),
                    "store_id": target_store,
                    "product_id": cart_prod["id"],
                    "sesi_id": browse_sesi_id,
                    "jenis": EventType.ADD_TO_CART.value,
                    "created_at": cart_time
                })

    # Sort events by created_at
    events.sort(key=lambda x: x["created_at"])

    # Simpan semua waktu dalam UTC (jam makan tetap sesuai WIB setelah dikonversi balik)
    for rows in (users, stores, products, orders, order_items, events):
        for row in rows:
            if isinstance(row.get("created_at"), datetime):
                row["created_at"] = row["created_at"].astimezone(timezone.utc)

    return {
        "users": users,
        "stores": stores,
        "products": products,
        "orders": orders,
        "order_items": order_items,
        "events": events
    }


def save_dataset_to_file(data: Dict[str, Any], filepath: Optional[Path] = None) -> Path:
    """
    Serializes dataset to JSON file (converts datetimes to ISO format).
    """
    if filepath is None:
        filepath = root_dir / "analytics" / "data" / "synthetic_dataset.json"

    filepath = Path(filepath)
    filepath.parent.mkdir(parents=True, exist_ok=True)

    def _json_serializer(obj):
        if isinstance(obj, (datetime,)):
            return obj.isoformat()
        return str(obj)

    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, default=_json_serializer, ensure_ascii=False)

    return filepath


if __name__ == "__main__":
    print("Generating synthetic dataset (300 orders, 1500 events)...")
    dataset = generate_dataset(num_orders=300, num_events=1500, seed=42)
    saved_path = save_dataset_to_file(dataset)
    print(f"Dataset generated successfully:")
    print(f"- Users: {len(dataset['users'])}")
    print(f"- Stores: {len(dataset['stores'])}")
    print(f"- Products: {len(dataset['products'])}")
    print(f"- Orders: {len(dataset['orders'])}")
    print(f"- Order Items: {len(dataset['order_items'])}")
    print(f"- Events: {len(dataset['events'])}")
    print(f"Saved to: {saved_path}")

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


# ---------------------------------------------------------------------------
# Mode berpola (dataset v2)
# Permintaan tim AI: v1 memilih produk acak seragam, sehingga model rekomendasi tidak
# punya pola untuk dipelajari. v2 menanam pola yang SENGAJA dan TERDOKUMENTASI:
# kombo yang sering dibeli bareng, produk laris yang tidak seragam, dan sisa noise.
# Skor model di v2 hanya membuktikan pipeline mampu menemukan pola yang ditanam ini,
# bukan perkiraan kinerja pada data operasional Pizza Gaza.
# Semua parameter di bawah dicatat juga di kamus data (analytics/README.md).
# ---------------------------------------------------------------------------
STORE_PIZZA_GAZA_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
STORE_DAPUR_FROZEN_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

# Porsi jenis pesanan
V2_ORDER_TYPE_WEIGHTS = {"kombo": 0.30, "laris": 0.55, "noise": 0.15}
V2_COMBO_EXTRA_PROB = 0.30      # peluang pesanan kombo ditambah 1 produk lain (menurut bobot laris)
V2_RELATED_BROWSE_PROB = 0.50   # peluang produk "lain" yang dilihat sebelum membeli adalah produk terkait

# Bobot tingkat produk: laris 5, sedang 2, sisanya (biasa) 1
V2_TIER_WEIGHTS = {"laris": 5, "sedang": 2, "biasa": 1}
V2_TIERS = {
    STORE_PIZZA_GAZA_ID: {
        "laris": [
            "Pizza Gaza Special Meat Lovers", "Es Kopi Susu Gula Aren Gaza",
            "Pizza Pepperoni Supreme", "Lemon Tea Segar Jeruk Nipis Dingin",
            "Pizza BBQ Smoked Chicken", "Crispy Chicken Wings BBQ Asap (Isi 6)",
            "Spaghetti Bolognaise Daging Sapi Cincang", "Garlic Bread Keju Panggang Crispy",
            "Pizza Margherita Klasik", "Frozen Pizza Meat Lovers Ready-to-Bake",
        ],
        "sedang": [
            "Fettuccine Carbonara Smoked Beef Klasik", "Lychee Iced Tea Buah Leci Manis",
            "Frozen Mozzarella Cheese Sticks (Pack Isi 10)", "Frozen Shoestring French Fries Beku (1 Kg)",
            "Pizza Super Supreme Gaza", "Pizza Tuna Melt Spesial", "Pizza Sambal Matah Ayam Geprek",
            "Pizza Hawaiian Tropical Chicken", "Pizza Sosis Keju Melted Double",
            "Pizza Double Cheeseburger Sensation",
            "Calzone Gaza Beef Melt Pocket", "Calzone Cheesy Chicken Delight", "Calzone Double Cheese Fold",
            "Frozen Pizza Pepperoni Supreme Pack", "Frozen Calzone Beef Pocket (Isi 2 Pcs)",
            "Frozen Crispy Chicken Wings Marinated (500gr)",
            "Spaghetti Aglio Olio Smoked Tuna & Cabai Rawit", "Macaroni Schotel Keju Panggang Oven",
            "Spaghetti Meatballs Tomato Sauce",
            "Mozzarella Cheese Sticks Lumer (Isi 5)", "French Fries Shoestring Renyah Gurih",
            "Potato Wedges Garlic Herb Spesial", "Chicken Popcorn Bites Renyah Gurih",
            "Es Cokelat Belgia Klasik Creamy", "Teh Manis Melati Dingin Tradisional",
            "Es Americano Arabika Double Shot", "Soda Gembira Nostalgia Gaza",
            "Air Mineral Prima Botol Dingin 600ml", "Creamy Matcha Green Tea Latte Dingin",
            "Virgin Mojito Mint & Lime Bersoda",
        ],
    },
    STORE_DAPUR_FROZEN_ID: {
        "laris": [
            "Frozen Dimsum Ayam Jamur Premium (Pack Isi 10)",
            "Frozen Siomay Bandung Ikan Tenggiri Asli (Isi 10)",
            "Frozen Bakso Sapi Urat Malang (Pack 500gr)",
        ],
        "sedang": [
            "Frozen Tahu Bakso Sapi Khas Ungaran (Isi 10)",
            "Frozen Pempek Palembang Campur Cuko Asli (Isi 10)",
            "Frozen Cireng Salju Bumbu Rujak Pedas (Isi 20)",
            "Frozen Risoles Smoked Beef Mayo Keju (Isi 8 Pcs)",
            "Frozen Kebab Daging Sapi Mini (Pack Isi 10)",
        ],
    },
}

# Kombo: (kode, toko, produk utama, pilihan pasangan, bobot relatif dipilih di dalam tokonya).
# Pesanan kombo = produk utama + SATU pasangan yang diundi seragam dari pilihannya.
# Pasangan sengaja dibuat bervariasi (pola tingkat kategori, mis. "pizza + salah satu minuman"),
# karena pasangan tetap membuat tebakan model nyaris pasti dan skornya menyesatkan.
V2_COMBOS = [
    ("K1", STORE_PIZZA_GAZA_ID, "Pizza Gaza Special Meat Lovers",
     ["Es Kopi Susu Gula Aren Gaza", "Es Americano Arabika Double Shot", "Es Cokelat Belgia Klasik Creamy"], 3),
    ("K2", STORE_PIZZA_GAZA_ID, "Pizza Pepperoni Supreme",
     ["Lemon Tea Segar Jeruk Nipis Dingin", "Lychee Iced Tea Buah Leci Manis",
      "Teh Manis Melati Dingin Tradisional"], 2),
    ("K3", STORE_PIZZA_GAZA_ID, "Pizza BBQ Smoked Chicken",
     ["Crispy Chicken Wings BBQ Asap (Isi 6)", "Buffalo Hot Wings Pedas Asam (Isi 6)",
      "Potato Wedges Garlic Herb Spesial"], 2),
    ("K4", STORE_PIZZA_GAZA_ID, "Spaghetti Bolognaise Daging Sapi Cincang",
     ["Garlic Bread Keju Panggang Crispy", "Garlic Butter Bread Knots Panggang"], 2),
    ("K5", STORE_PIZZA_GAZA_ID, "Frozen Pizza Meat Lovers Ready-to-Bake",
     ["Frozen Mozzarella Cheese Sticks (Pack Isi 10)", "Frozen Shoestring French Fries Beku (1 Kg)",
      "Frozen Crispy Chicken Wings Marinated (500gr)"], 1),
    ("K6", STORE_PIZZA_GAZA_ID, "Fettuccine Carbonara Smoked Beef Klasik",
     ["Lychee Iced Tea Buah Leci Manis", "Virgin Mojito Mint & Lime Bersoda"], 1),
    ("K7", STORE_DAPUR_FROZEN_ID, "Frozen Dimsum Ayam Jamur Premium (Pack Isi 10)",
     ["Frozen Siomay Bandung Ikan Tenggiri Asli (Isi 10)", "Frozen Lumpia Semarang Rebung & Ayam (Isi 5 Pcs)"], 2),
    ("K8", STORE_DAPUR_FROZEN_ID, "Frozen Bakso Sapi Urat Malang (Pack 500gr)",
     ["Frozen Tahu Bakso Sapi Khas Ungaran (Isi 10)", "Frozen Otak-Otak Ikan Tenggiri Goreng (Pack 500gr)"], 1),
]


def _rng_uuid(rng: random.Random) -> str:
    """UUID dari rng ber-seed, supaya file bisa dibuat ulang identik (v1 memakai uuid4)."""
    return str(uuid.UUID(int=rng.getrandbits(128), version=4))


def _weighted_sample(rng: random.Random, items: List[dict], weights: List[float], k: int) -> List[dict]:
    """Ambil k item berbobot tanpa pengembalian."""
    pool, w = list(items), list(weights)
    chosen = []
    for _ in range(min(k, len(pool))):
        idx = rng.choices(range(len(pool)), weights=w, k=1)[0]
        chosen.append(pool.pop(idx))
        w.pop(idx)
    return chosen


def _product_weights(products: List[dict], store_id: str) -> Dict[str, int]:
    """Bobot laris per product_id; nama di V2_TIERS wajib ada di katalog."""
    by_name = {p["name"]: p for p in products if p["store_id"] == store_id}
    weights = {p["id"]: V2_TIER_WEIGHTS["biasa"] for p in by_name.values()}
    for tier in ("laris", "sedang"):
        for name in V2_TIERS[store_id][tier]:
            if name not in by_name:
                raise ValueError(f"produk tier '{tier}' tidak ada di katalog: {name}")
            weights[by_name[name]["id"]] = V2_TIER_WEIGHTS[tier]
    return weights


def generate_dataset_v2(
    num_orders: int = 1500,
    num_events: int = 7500,
    days: int = 90,
    seed: int = 42,
) -> Dict[str, Any]:
    """
    Dataset sintetis berpola (v2). users/stores/products sama dengan v1 (ID, nama, harga, stok);
    hanya created_at produk dimundurkan ke tanggal toko dibuat agar tidak ada pesanan
    sebelum produknya ada. Struktur orders/order_items/events dan nama kolom sama dengan v1.
    """
    # Katalog diambil dari mode v1 dengan seed yang sama -> identik dengan v1
    catalog = generate_dataset(num_orders=0, num_events=0, seed=seed)
    users, stores, products = catalog["users"], catalog["stores"], catalog["products"]
    store_created = {s["id"]: s["created_at"] for s in stores}
    for p in products:
        p["created_at"] = store_created[p["store_id"]]

    rng = random.Random(seed)
    base_time = datetime(2026, 11, 18, 12, 0, 0, tzinfo=WIB)
    max_days_ago = days - 1                       # 0..89 hari ke belakang = 90 hari kalender

    products_by_store: Dict[str, List[dict]] = {}
    for p in products:
        products_by_store.setdefault(p["store_id"], []).append(p)
    weights_by_store = {sid: _product_weights(products, sid) for sid in products_by_store}
    by_name = {(p["store_id"], p["name"]): p for p in products}
    for code, sid, anchor_name, option_names, _ in V2_COMBOS:
        for n in [anchor_name, *option_names]:
            if (sid, n) not in by_name:
                raise ValueError(f"produk kombo {code} tidak ada di katalog: {n}")
    combos_by_store: Dict[str, List[tuple]] = {}
    partners: Dict[str, set] = {}                  # product_id -> produk yang berpasangan dalam kombo
    for code, sid, anchor_name, option_names, weight in V2_COMBOS:
        anchor = by_name[(sid, anchor_name)]
        options = [by_name[(sid, n)] for n in option_names]
        combos_by_store.setdefault(sid, []).append((code, anchor, options, weight))
        for opt in options:
            partners.setdefault(anchor["id"], set()).add(opt["id"])
            partners.setdefault(opt["id"], set()).add(anchor["id"])

    def popular_pick(sid: str, k: int, exclude: set) -> List[dict]:
        cands = [p for p in products_by_store[sid] if p["id"] not in exclude]
        return _weighted_sample(rng, cands, [weights_by_store[sid][p["id"]] for p in cands], k)

    def make_event(sid: str, pid: str, sesi: str, jenis: str, t: datetime) -> dict:
        return {"id": _rng_uuid(rng), "store_id": sid, "product_id": pid,
                "sesi_id": sesi, "jenis": jenis, "created_at": t}

    status_pool = (
        [OrderStatus.SELESAI.value] * 14 + [OrderStatus.DIKONFIRMASI.value] * 3 +
        [OrderStatus.MENUNGGU_KONFIRMASI.value] * 2 + [OrderStatus.DITOLAK.value] * 1
    )
    order_types = list(V2_ORDER_TYPE_WEIGHTS)
    num_linked = int(num_orders * 0.75)            # sama dengan v1: 75% pesanan punya event sebelumnya

    orders, order_items, events = [], [], []
    for i in range(num_orders):
        order_id, sesi_id = _rng_uuid(rng), _rng_uuid(rng)
        store_id = STORE_PIZZA_GAZA_ID if rng.random() < 0.8 else STORE_DAPUR_FROZEN_ID
        order_time = _sample_timestamp(base_time, rng, max_days_ago=max_days_ago)
        status = rng.choice(status_pool)
        otype = rng.choices(order_types, weights=list(V2_ORDER_TYPE_WEIGHTS.values()), k=1)[0]

        if otype == "kombo":
            combos = combos_by_store[store_id]
            _, anchor, options, _ = rng.choices(combos, weights=[c[3] for c in combos], k=1)[0]
            chosen = [anchor, rng.choice(options)]
            if rng.random() < V2_COMBO_EXTRA_PROB:
                chosen += popular_pick(store_id, 1, {p["id"] for p in chosen})
        elif otype == "laris":
            chosen = popular_pick(store_id, rng.randint(1, 3), set())
        else:  # noise: acak seragam seperti v1
            store_prods = products_by_store[store_id]
            chosen = rng.sample(store_prods, k=min(rng.randint(1, 3), len(store_prods)))

        total_amount = 0
        for prod in chosen:
            qty = rng.randint(1, 2) if prod["price"] > 60000 else rng.randint(1, 3)
            subtotal = prod["price"] * qty
            total_amount += subtotal
            order_items.append({
                "id": _rng_uuid(rng), "order_id": order_id, "product_id": prod["id"],
                "product_name": prod["name"], "price_at_purchase": prod["price"],
                "quantity": qty, "subtotal": subtotal,
            })

        orders.append({
            "id": order_id, "store_id": store_id, "sesi_id": sesi_id,
            "customer_name": rng.choice(CUSTOMER_NAMES),
            "customer_phone": f"081{rng.randint(10000000, 99999999)}",
            "customer_address": rng.choice(CUSTOMER_ADDRESSES),
            "total_amount": total_amount, "status": status,
            "notes": rng.choice(CUSTOMER_NOTES), "created_at": order_time,
        })

        if i >= num_linked:
            continue

        # Event sebelum memesan, struktur sama dengan v1:
        # lihat 2-4 produk lain -> lihat produk yang dibeli -> masukkan produk utama ke keranjang.
        bought = {p["id"] for p in chosen}
        bought_cats = {p["category"] for p in chosen}
        seen: set = set(bought)
        browsed: List[dict] = []
        for _ in range(rng.randint(2, 4)):
            pick = None
            if rng.random() < V2_RELATED_BROWSE_PROB:
                # produk terkait: pasangan kombo dari produk yang dibeli, kalau tidak ada -> satu kategori
                related_ids = set().union(*(partners.get(pid, set()) for pid in bought)) - seen
                related = [p for p in products_by_store[store_id] if p["id"] in related_ids]
                if not related:
                    related = [p for p in products_by_store[store_id]
                               if p["category"] in bought_cats and p["id"] not in seen]
                if related:
                    pick = rng.choice(related)
            if pick is None:
                got = popular_pick(store_id, 1, seen)
                pick = got[0] if got else None
            if pick is None:
                break
            seen.add(pick["id"])
            browsed.append(pick)

        for other_p in browsed:
            t = order_time - timedelta(minutes=rng.randint(25, 55), seconds=rng.randint(0, 59))
            events.append(make_event(store_id, other_p["id"], sesi_id, EventType.VIEW.value, t))
        for prod in chosen:
            t = order_time - timedelta(minutes=rng.randint(10, 24), seconds=rng.randint(0, 59))
            events.append(make_event(store_id, prod["id"], sesi_id, EventType.VIEW.value, t))
        cart_delay = rng.randint(1, 9)
        t = order_time - timedelta(minutes=cart_delay, seconds=rng.randint(0, 59))
        events.append(make_event(store_id, chosen[0]["id"], sesi_id, EventType.ADD_TO_CART.value, t))
        if len(chosen) > 1 and rng.random() < 0.25:
            t = order_time - timedelta(minutes=rng.randint(1, cart_delay), seconds=rng.randint(0, 59))
            events.append(make_event(store_id, chosen[1]["id"], sesi_id, EventType.ADD_TO_CART.value, t))

    # Sesi hanya melihat (tanpa pesanan) untuk mengisi sisa target event; produk menurut bobot laris.
    # Kalau event pesanan sudah melebihi target, tidak dipangkas (supaya struktur sesi utuh).
    target_carts = max(1, int(num_events / 5.0))
    n_carts = sum(1 for e in events if e["jenis"] == EventType.ADD_TO_CART.value)
    while len(events) < num_events:
        sesi = _rng_uuid(rng)
        session_time = _sample_timestamp(base_time, rng, max_days_ago=max_days_ago)
        sid = STORE_PIZZA_GAZA_ID if rng.random() < 0.8 else STORE_DAPUR_FROZEN_ID
        viewed = popular_pick(sid, rng.randint(2, 5), set())
        for p_idx, prod in enumerate(viewed):
            if len(events) >= num_events:
                break
            t = session_time + timedelta(minutes=p_idx * 3, seconds=rng.randint(0, 45))
            events.append(make_event(sid, prod["id"], sesi, EventType.VIEW.value, t))
        if len(events) < num_events and n_carts < target_carts and rng.random() < 0.35:
            t = session_time + timedelta(minutes=len(viewed) * 3 + 1, seconds=rng.randint(5, 30))
            events.append(make_event(sid, rng.choice(viewed)["id"], sesi, EventType.ADD_TO_CART.value, t))
            n_carts += 1

    orders.sort(key=lambda x: x["created_at"])
    events.sort(key=lambda x: x["created_at"])
    for rows in (orders, events):
        for row in rows:
            row["created_at"] = row["created_at"].astimezone(timezone.utc)

    return {"users": users, "stores": stores, "products": products,
            "orders": orders, "order_items": order_items, "events": events}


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
    if "--v2" in sys.argv:
        # Dataset berpola untuk evaluasi rekomendasi; tidak menimpa synthetic_dataset.json (v1)
        print("Generating synthetic dataset v2 berpola (1500 orders, 90 hari)...")
        dataset = generate_dataset_v2(num_orders=1500, num_events=7500, days=90, seed=42)
        saved_path = save_dataset_to_file(
            dataset, root_dir / "analytics" / "data" / "synthetic_dataset_v2.json"
        )
    else:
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

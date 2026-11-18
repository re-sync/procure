# Procura Multi-Seller MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun platform katalog produk & pencatatan pesanan multi-seller mandiri untuk UMKM Pizza Gaza dengan arsitektur Monorepo (React SPA + Modular Monolith FastAPI + Supabase PostgreSQL + Streamlit DS), dilengkapi rekomendasi produk AI dan generator promosi Gemini.

**Architecture:** Frontend React (Vite + Tailwind CSS) melayani etalase publik (guest checkout) dan portal seller. Backend FastAPI monolith mengorganisir domain modular (`auth`, `stores`, `products`, `orders`, `events`, `recommendations`, `promotions`, `analytics`), berinteraksi dengan Supabase PostgreSQL melalui SQLModel. Model rekomendasi AI (Cosine Similarity, TruncatedSVD) dilatih offline dan dimuat saat startup via lifespan dengan fallback SQL terpopuler, sedangkan LLM Gemini melayani pembuatan konten promosi. Streamlit terisolasi di folder `analytics/` untuk kebutuhan eksplorasi data science & evaluasi Precision@K.

**Tech Stack:** 
- Frontend: React 18, Vite, Tailwind CSS, Lucide React, Axios, Recharts
- Backend: Python 3.11+, FastAPI, SQLModel (SQLAlchemy 2.0), Pydantic v2, PyJWT, Passlib (Bcrypt), scikit-learn, pandas, joblib, google-genai
- Database: PostgreSQL (Supabase) dengan connection pooling (`pool_pre_ping=True`)
- Analytics/DS: Streamlit, Plotly, NumPy, SciPy

**Spec:**
- Design Blueprint: `docs/superpowers/plans/blueprint_arsitektur_procura.md` (dan [blueprint_arsitektur_procura.md](file:///home/lordshadow/.gemini/antigravity/brain/371c291a-fe87-40a0-8421-0b855f2a7094/blueprint_arsitektur_procura.md))
- Project Plan Capstone: `[Asah 2026] Project Plan - A26-CS051`
- Database Specification: `Skema_Database_Etalase_Reseller.docx` (versi 1.1)

---

## Global Constraints

- **Python Version:** Python 3.11+
- **Node.js Version:** Node.js 18+ atau 20+ LTS
- **Database Engine:** PostgreSQL (Supabase) via SQLModel; seluruh primary key menggunakan UUID v4 string (max length 64)
- **Multi-Tenant Isolation:** Semua tabel transaksional dan operasional (`products`, `orders`, `event_interaksi`, `promotions`) wajib memiliki `store_id` dan diverifikasi kepemilikannya terhadap seller yang login
- **Guest Tracking:** Konsumen tidak memiliki akun login; identifikasi dilakukan via UUID `sesi_id` (panjang max 128) yang dibuat di client dan disimpan di `localStorage`
- **Checkout Hand-off:** Order berstatus awal `MENUNGGU_KONFIRMASI`, total harga dihitung ulang secara mutlak di backend, dan API mengembalikan tautan `wa.me` pre-filled
- **AI Lifespan & Fallback:** Pemuatan model rekomendasi tidak boleh menggagalkan booting backend; jika file `.joblib` tidak ditemukan, sistem otomatis mengembalikan daftar produk terpopuler
- **Gemini Fallback:** Generator promosi wajib memiliki fallback template rule-based jika koneksi/kuota API Google AI Studio habis (HTTP 429/500)

---

## Review Focus

1. **Race Condition Pengurangan Stok:** Dua pesanan guest masuk bersamaan untuk produk dengan sisa stok 1; verifikasi bahwa pesanan kedua ditolak dengan HTTP 400 tanpa menghasilkan stok negatif.
2. **Kebocoran Data Antar-Seller (IDOR / Multi-Tenant Leak):** Seller Toko A mencoba mengubah status pesanan atau mengedit produk milik Toko B melalui ID URL; verifikasi backend melempar HTTP 403/404.
3. **Kegagalan & Rate Limit Gemini API:** Endpoint promosi dipanggil saat API key kosong atau kuota habis; verifikasi backend tetap merespons HTTP 200 dengan materi promosi dari fallback template berbasis data katalog.
4. **Resiliensi Booting Tanpa Artefak Model:** Server FastAPI di-start saat folder `app/artifacts/` kosong; verifikasi server tetap hidup dan endpoint `/api/v1/recommendations/{store_id}` mengembalikan produk terpopuler secara mulus.
5. **Kalkulasi Ulang Harga Pesanan:** Konsumen memanipulasi `subtotal` atau `total_amount` di payload JSON checkout; verifikasi server mengabaikan nilai dari client dan menggunakan `price` asli dari database.

---

## Monorepo Directory Layout

```text
procura/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── dependencies.py
│   │   ├── artifacts/
│   │   │   └── .gitkeep
│   │   ├── common/
│   │   │   ├── __init__.py
│   │   │   ├── security.py
│   │   └── exceptions.py
│   │   └── modules/
│   │       ├── auth/
│   │       │   ├── __init__.py, models.py, schemas.py, service.py, router.py
│   │       ├── stores/
│   │       │   ├── __init__.py, models.py, schemas.py, service.py, router.py
│   │       ├── products/
│   │       │   ├── __init__.py, models.py, schemas.py, service.py, router.py
│   │       ├── orders/
│   │       │   ├── __init__.py, models.py, schemas.py, service.py, router.py
│   │       ├── events/
│   │       │   ├── __init__.py, models.py, schemas.py, service.py, router.py
│   │       ├── recommendations/
│   │       │   ├── __init__.py, schemas.py, service.py, router.py
│   │       ├── promotions/
│   │       │   ├── __init__.py, models.py, schemas.py, service.py, router.py
│   │       └── analytics/
│   │           ├── __init__.py, schemas.py, service.py, router.py
│   ├── tests/
│   │   ├── conftest.py
│   │   ├── test_auth.py
│   │   ├── test_catalog.py
│   │   ├── test_orders.py
│   │   ├── test_recommendations.py
│   │   └── test_promotions.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.js
│   │   │   ├── auth.js
│   │   │   ├── products.js
│   │   │   ├── orders.js
│   │   │   ├── events.js
│   │   │   ├── recommendations.js
│   │   │   └── promotions.js
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProductCard.jsx
│   │   │   ├── CartDrawer.jsx
│   │   │   ├── CheckoutModal.jsx
│   │   │   ├── RecommendationSection.jsx
│   │   │   ├── PromotionGeneratorModal.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   ├── AuthContext.jsx
│   │   │   └── CartContext.jsx
│   │   ├── pages/
│   │   │   ├── StoreCatalog.jsx
│   │   │   ├── OrderStatus.jsx
│   │   │   ├── seller/
│   │   │   │   ├── Login.jsx
│   │   │   │   ├── Register.jsx
│   │   │   │   ├── Dashboard.jsx
│   │   │   │   ├── ProductManagement.jsx
│   │   │   │   └── OrderManagement.jsx
│   │   ├── utils/
│   │   │   ├── session.js
│   │   │   └── formatters.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── postcss.config.js
└── analytics/
    ├── data/
    │   ├── raw/
    │   └── processed/
    ├── scripts/
    │   ├── generate_synthetic_data.py
    │   ├── seed_database.py
    │   ├── train_models.py
    │   └── evaluate_precision.py
    ├── dashboard.py
    └── requirements.txt
```

---

## Phase 0: Setup Monorepo & Skema 7 Tabel SQLModel

### Task 1: Inisialisasi Repositori Monorepo & Fondasi Backend FastAPI

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/requirements.txt`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/config.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/database.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/main.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/.env.example`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/conftest.py`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_health.py`

**Interfaces:**
- Consumes: Environment variables (`DATABASE_URL`, `JWT_SECRET`, `ENVIRONMENT`)
- Produces: `get_db()` FastAPI dependency, `engine` (SQLModel engine), `/api/v1/health` endpoint

- [ ] **Step 1: Tulis dependensi backend di `backend/requirements.txt`**
  Sertakan: `fastapi>=0.110.0`, `uvicorn[standard]>=0.28.0`, `sqlmodel>=0.0.16`, `psycopg2-binary>=2.9.9`, `pydantic-settings>=2.2.1`, `python-jose[cryptography]>=3.3.0`, `passlib[bcrypt]>=1.7.4`, `scikit-learn>=1.4.0`, `pandas>=2.2.0`, `joblib>=1.3.2`, `google-genai>=0.1.1`, `pytest>=8.0.0`, `httpx>=0.27.0`.

- [ ] **Step 2: Buat tes failing untuk health check di `backend/tests/test_health.py`**
```python
def test_health_check(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "procura-backend"}
```

- [ ] **Step 3: Setup test fixture di `backend/tests/conftest.py`**
  Gunakan SQLite in-memory untuk pengujian lokal (`sqlite:///:memory:`) dan `TestClient(app)`.

- [ ] **Step 4: Implementasikan `config.py`, `database.py`, dan `main.py`**
  - Di `backend/app/config.py`: Gunakan `pydantic_settings.BaseSettings` dengan validasi default.
  - Di `backend/app/database.py`: Buat `create_engine` dengan `pool_pre_ping=True`.
  - Di `backend/app/main.py`: Setup FastAPI, CORSMiddleware (allow Vercel & localhost), dan rute `/api/v1/health`.

- [ ] **Step 5: Jalankan tes verifikasi**
  Run: `pytest backend/tests/test_health.py -v`
  Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add backend/
git commit -m "feat(backend): setup monorepo foundation, config, and health check"
```

---

### Task 2: Implementasi 7 Tabel Skema Basis Data dengan SQLModel

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/app/models/enums.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/models/entities.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/models/__init__.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/scripts/init_db.py`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_models.py`

**Interfaces:**
- Consumes: `SQLModel`, `Field`, `Relationship` dari `sqlmodel`
- Produces: Entitas `User`, `Store`, `Product`, `Order`, `OrderItem`, `EventInteraksi`, `Promotion`

- [ ] **Step 1: Tulis tes skema database di `backend/tests/test_models.py`**
```python
def test_create_order_with_sesi_id_and_items(session):
    user = User(email="seller@pizzagaza.com", password_hash="hash", full_name="Owner", phone="0812")
    session.add(user); session.commit()
    store = Store(user_id=user.id, name="Pizza Gaza", slug="pizza-gaza", phone="0812")
    session.add(store); session.commit()
    prod = Product(store_id=store.id, name="Meat Lovers", price=50000, stock=10, category="Pizza")
    session.add(prod); session.commit()
    order = Order(
        store_id=store.id,
        sesi_id="sess-uuid-1234",
        customer_name="Guest",
        customer_phone="0899",
        customer_address="Sleman",
        total_amount=50000
    )
    session.add(order); session.commit()
    item = OrderItem(order_id=order.id, product_id=prod.id, product_name=prod.name, price_at_purchase=50000, quantity=1, subtotal=50000)
    session.add(item); session.commit()
    
    saved_order = session.get(Order, order.id)
    assert saved_order.sesi_id == "sess-uuid-1234"
    assert len(saved_order.items) == 1
    assert saved_order.items[0].subtotal == 50000
```

- [ ] **Step 2: Buat enum kelas di `backend/app/models/enums.py`**
  `UserRole` (SELLER, ADMIN), `OrderStatus` (MENUNGGU_KONFIRMASI, DIKONFIRMASI, DITOLAK, SELESAI), `EventType` (VIEW, ADD_TO_CART), `PromoChannel` (WHATSAPP_STATUS, INSTAGRAM_CAPTION).

- [ ] **Step 3: Implementasikan model entitas di `backend/app/models/entities.py`**
  Sesuai blueprint teknis (termasuk foreign keys, indexing pada `store_id`, `sesi_id`, `slug`, dan relasi dua arah `Relationship`).

- [ ] **Step 4: Buat helper pembuatan skema di `backend/scripts/init_db.py`**
  Fungsi `init_db()` memanggil `SQLModel.metadata.create_all(engine)`.

- [ ] **Step 5: Jalankan tes verifikasi**
  Run: `pytest backend/tests/test_models.py -v`
  Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add backend/app/models/ backend/scripts/init_db.py backend/tests/test_models.py
git commit -m "feat(database): implement 7 sqlmodel entities with indexed sesi_id"
```

---

## Phase 1: Synthetic Data Generator & Database Seeding

### Task 3: Script Generator Data Dummy UMKM Pizza Gaza & Database Seeder

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/analytics/scripts/generate_synthetic_data.py`
- Create: `/home/lordshadow/applications/asah/procura/analytics/scripts/seed_database.py`
- Create: `/home/lordshadow/applications/asah/procura/analytics/data/menu_pizza_gaza.json`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_seeder.py`

**Interfaces:**
- Consumes: Menu kuliner Pizza Gaza (Pizza, Calzone, Frozen Food, Pasta, Minuman)
- Produces: Data CSV/JSON di `analytics/data/` dan populasi data langsung ke Supabase PostgreSQL

- [ ] **Step 1: Buat katalog dasar 100+ menu Pizza Gaza di `analytics/data/menu_pizza_gaza.json`**
  Daftar menu dengan atribut: `name`, `category`, `price` (Rp15.000 - Rp95.000), `taste_profile` (Gurih, Pedas, Keju Manis, Asin Gurih, Smoked BBQ), `main_ingredients`.

- [ ] **Step 2: Tulis tes verifikasi generator data di `backend/tests/test_seeder.py`**
```python
def test_synthetic_data_structure():
    from analytics.scripts.generate_synthetic_data import generate_dataset
    data = generate_dataset(num_orders=50, num_events=200)
    assert len(data["products"]) >= 30
    assert len(data["orders"]) == 50
    assert len(data["events"]) == 200
    assert "sesi_id" in data["orders"][0]
    assert "sesi_id" in data["events"][0]
```

- [ ] **Step 3: Implementasikan logika sintesis di `analytics/scripts/generate_synthetic_data.py`**
  - Buat 2 seller: Toko Utama ("Pizza Gaza", slug: `pizza-gaza`) dan Toko Pembanding ("Dapur Frozen Mitra", slug: `dapur-frozen`).
  - Generate 300+ transaksi pesanan dummy dengan pola waktu realistis (jam ramai 12:00-14:00 dan 18:00-21:00).
  - Generate 1.500+ log `event_interaksi` (rasio VIEW : ADD_TO_CART sekitar 4 : 1).
  - Hubungkan 70% `sesi_id` dari pesanan ke log interaksi beberapa menit sebelumnya untuk membentuk ground truth evaluasi rekomendasi.

- [ ] **Step 4: Implementasikan `analytics/scripts/seed_database.py`**
  Skrip membaca output generator dan melakukan *batch insert* ke database target PostgreSQL/Supabase via Session SQLModel.

- [ ] **Step 5: Eksekusi tes & verifikasi seeding**
  Run: `pytest backend/tests/test_seeder.py -v`
  Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add analytics/ backend/tests/test_seeder.py
git commit -m "feat(analytics): add synthetic data generator and db seeder for pizza gaza"
```

---

## Phase 2: Backend Auth & Manajemen Katalog Multi-Seller

### Task 4: Modul Autentikasi Seller (Bcrypt & JWT)

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/app/common/security.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/dependencies.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/auth/schemas.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/auth/service.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/auth/router.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/main.py`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_auth.py`

**Interfaces:**
- Consumes: `User` model, `JWT_SECRET`
- Produces: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, dependency `get_current_seller`

- [ ] **Step 1: Tulis tes endpoint autentikasi di `backend/tests/test_auth.py`**
```python
def test_seller_register_and_login_flow(client):
    reg_payload = {
        "email": "kiki@pizzagaza.com",
        "password": "secretpassword123",
        "full_name": "Kiki Barkiah",
        "phone": "081298765432",
        "store_name": "Pizza Gaza Yogyakarta",
        "store_slug": "pizza-gaza-jogja"
    }
    res_reg = client.post("/api/v1/auth/register", json=reg_payload)
    assert res_reg.status_code == 201
    assert "token" in res_reg.json()
    assert res_reg.json()["store"]["slug"] == "pizza-gaza-jogja"

    res_login = client.post("/api/v1/auth/login", json={"email": "kiki@pizzagaza.com", "password": "secretpassword123"})
    assert res_login.status_code == 200
    assert "access_token" in res_login.json()
```

- [ ] **Step 2: Implementasikan hash kata sandi dan JWT di `backend/app/common/security.py`**
  Gunakan `passlib.context.CryptContext` (bcrypt) dan `jose.jwt` (HS256).

- [ ] **Step 3: Buat skema Pydantic di `backend/app/modules/auth/schemas.py`**
  `RegisterRequest`, `LoginRequest`, `TokenResponse`, `AuthSellerOut`.

- [ ] **Step 4: Implementasikan `service.py` & `router.py`**
  Pendaftaran membuat akun `User` sekaligus record `Store` secara atomik dalam 1 transaksi DB.
  Buat dependency `get_current_seller` di `backend/app/dependencies.py` yang membaca header `Authorization: Bearer <token>`.

- [ ] **Step 5: Daftarkan router di `backend/app/main.py` dan uji**
  Run: `pytest backend/tests/test_auth.py -v`
  Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add backend/app/common/security.py backend/app/dependencies.py backend/app/modules/auth/ backend/tests/test_auth.py backend/app/main.py
git commit -m "feat(auth): implement seller registration, login, and jwt dependency"
```

---

### Task 5: Modul Toko & CRUD Katalog Produk (Dengan Isolasi Multi-Seller)

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/stores/schemas.py`, `router.py`, `service.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/products/schemas.py`, `router.py`, `service.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/main.py`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_products.py`

**Interfaces:**
- Consumes: `Store`, `Product`, `get_current_seller`
- Produces: 
  - Publik: `GET /api/v1/stores/{slug}`, `GET /api/v1/stores/{slug}/products`
  - Seller: `POST /api/v1/products`, `PUT /api/v1/products/{id}`, `DELETE /api/v1/products/{id}`

- [ ] **Step 1: Tulis tes keamanan isolasi multi-seller di `backend/tests/test_products.py`**
```python
def test_seller_cannot_modify_other_store_product(client, seller_a_token, store_b_product_id):
    headers = {"Authorization": f"Bearer {seller_a_token}"}
    payload = {"name": "Hacked Pizza", "price": 1000, "stock": 50, "category": "Pizza"}
    res = client.put(f"/api/v1/products/{store_b_product_id}", json=payload, headers=headers)
    assert res.status_code == 404 # Atau 403 Forbidden
```

- [ ] **Step 2: Implementasikan skema validasi Pydantic**
  `ProductCreate` (validasi: `price > 0`, `stock >= 0`, `category` tidak kosong), `ProductUpdate`, `ProductOut`.

- [ ] **Step 3: Implementasikan logika produk dengan filter `store_id`**
  Setiap operasi mutasi seller memfilter: `where(Product.id == id, Product.store_id == current_seller.store_id)`.
  Endpoint publik `GET /api/v1/stores/{slug}/products` hanya mengambil produk yang `is_active == True`.

- [ ] **Step 4: Daftarkan router ke `backend/app/main.py` dan jalankan pengujian**
  Run: `pytest backend/tests/test_products.py -v`
  Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add backend/app/modules/stores/ backend/app/modules/products/ backend/tests/test_products.py backend/app/main.py
git commit -m "feat(catalog): implement store info and multi-tenant isolated product crud"
```

---

## Phase 3: Guest Checkout, Kalkulasi Total, Stok & Event Tracking

### Task 6: Modul Pencatatan Log Interaksi Konsumen (`event_interaksi`)

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/events/schemas.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/events/service.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/events/router.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/main.py`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_events.py`

**Interfaces:**
- Consumes: Header `X-Session-ID`, `store_id`, `product_id`, `jenis` (VIEW / ADD_TO_CART)
- Produces: `POST /api/v1/events`

- [ ] **Step 1: Tulis tes pencatatan event di `backend/tests/test_events.py`**
```python
def test_record_interaction_event(client, sample_store, sample_product):
    headers = {"X-Session-ID": "test-session-uuid-999"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "jenis": "VIEW"
    }
    res = client.post("/api/v1/events", json=payload, headers=headers)
    assert res.status_code == 201
    assert res.json()["sesi_id"] == "test-session-uuid-999"
```

- [ ] **Step 2: Implementasikan `schemas.py`, `service.py`, dan `router.py`**
  Pastikan jika `X-Session-ID` tidak ada di header, nilai dapat diambil dari field `sesi_id` di body request. Simpan log secara efisien.

- [ ] **Step 3: Jalankan verifikasi tes**
  Run: `pytest backend/tests/test_events.py -v`
  Expected: PASS

- [ ] **Step 4: Commit**
```bash
git add backend/app/modules/events/ backend/tests/test_events.py backend/app/main.py
git commit -m "feat(events): add guest interaction logging endpoint with sesi_id"
```

---

### Task 7: Modul Guest Checkout, Perhitungan Total Harga & Hand-off WhatsApp

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/orders/schemas.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/orders/service.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/orders/router.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/main.py`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_orders.py`

**Interfaces:**
- Consumes: `OrderCreate` payload, header `X-Session-ID`
- Produces: 
  - Guest: `POST /api/v1/orders/checkout`, `GET /api/v1/orders/{id}`
  - Seller: `GET /api/v1/orders` (filter toko seller), `PATCH /api/v1/orders/{id}/status`

- [ ] **Step 1: Tulis tes checkout, pengurangan stok, dan proteksi manipulasi harga di `backend/tests/test_orders.py`**
```python
def test_checkout_calculates_server_price_and_deducts_stock(client, sample_store, sample_product):
    initial_stock = sample_product.stock
    headers = {"X-Session-ID": "guest-checkout-session"}
    payload = {
        "store_id": sample_store.id,
        "customer_name": "Pak Budi",
        "customer_phone": "08123456789",
        "customer_address": "Jl. Kaliurang KM 7",
        "items": [{"product_id": sample_product.id, "quantity": 2}]
    }
    res = client.post("/api/v1/orders/checkout", json=payload, headers=headers)
    assert res.status_code == 201
    data = res.json()
    assert data["total_amount"] == sample_product.price * 2
    assert "https://wa.me/" in data["whatsapp_redirect_url"]
```

- [ ] **Step 2: Buat tes kegagalan saat stok tidak mencukupi**
```python
def test_checkout_fails_when_stock_exceeded(client, sample_store, sample_product):
    headers = {"X-Session-ID": "guest-session"}
    payload = {
        "store_id": sample_store.id,
        "customer_name": "Anto",
        "customer_phone": "0811",
        "customer_address": "Sleman",
        "items": [{"product_id": sample_product.id, "quantity": sample_product.stock + 10}]
    }
    res = client.post("/api/v1/orders/checkout", json=payload, headers=headers)
    assert res.status_code == 400
    assert "stok tidak mencukupi" in res.json()["detail"].lower()
```

- [ ] **Step 3: Implementasikan logika checkout transaksi atomik di `service.py`**
  1. Validasi keberadaan toko & produk.
  2. Periksa kecukupan stok; kurangi stok (`product.stock -= item.quantity`).
  3. Hitung total harga murni dari database: `price_at_purchase = product.price`.
  4. Simpan record `Order` dan `OrderItem`.
  5. Format URL WhatsApp:
     `https://wa.me/{clean_phone}?text={encoded_message}`
     Pesan berisi: Salam, Order ID, Nama Pemesan, Alamat, Rincian Item (nama x qty = subtotal), Total Bayar, Catatan.

- [ ] **Step 4: Implementasikan endpoint seller untuk update status (`PATCH /api/v1/orders/{id}/status`)**
  Validasi transisi status: `MENUNGGU_KONFIRMASI` -> `DIKONFIRMASI` / `DITOLAK` -> `SELESAI`.

- [ ] **Step 5: Jalankan pengujian pesanan**
  Run: `pytest backend/tests/test_orders.py -v`
  Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add backend/app/modules/orders/ backend/tests/test_orders.py backend/app/main.py
git commit -m "feat(orders): implement guest checkout, stock deduction, and seller order status workflow"
```

---

## Phase 4: Modul AI di FastAPI (Rekomendasi & Generator Promosi Gemini)

### Task 8: Model Rekomendasi (Item-Based Cosine, TruncatedSVD, & Popularity Fallback)

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/analytics/scripts/train_models.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/recommendations/schemas.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/recommendations/service.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/recommendations/router.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/main.py` (FastAPI lifespan loader)
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_recommendations.py`

**Interfaces:**
- Consumes: Artefak di `backend/app/artifacts/` (jika ada), tabel `event_interaksi`, `order_items`, `products`
- Produces: `GET /api/v1/recommendations/{store_id}?k=4`

- [ ] **Step 1: Tulis skrip offline training di `analytics/scripts/train_models.py`**
  - **Model 1 (Item-Based Cosine Similarity):** TF-IDF / One-Hot Encoding dari atribut produk (`category`, `taste_profile`, `main_ingredients`) + matriks interaksi produk. Hitung cosine similarity antar-item dan simpan matriks ke `backend/app/artifacts/cosine_similarity.joblib`.
  - **Model 2 (Collaborative TruncatedSVD):** Buat matriks User-Item dari log `event_interaksi` (bobot: VIEW=1, ADD_TO_CART=3) dan pembelian (bobot=5). Lakukan dekomposisi TruncatedSVD (n_components=8) dan simpan ke `backend/app/artifacts/svd_model.joblib`.

- [ ] **Step 2: Tulis tes unit untuk router rekomendasi di `backend/tests/test_recommendations.py`**
```python
def test_recommendation_graceful_fallback_without_artifacts(client, sample_store, sample_product):
    # Pastikan jika artifacts tidak ada, tetap mengembalikan status 200 produk terpopuler
    res = client.get(f"/api/v1/recommendations/{sample_store.id}?k=4")
    assert res.status_code == 200
    data = res.json()
    assert "recommendations" in data
    assert len(data["recommendations"]) <= 4
```

- [ ] **Step 3: Implementasikan Lifespan Loader di `backend/app/main.py`**
  Gunakan `@asynccontextmanager async def lifespan(app: FastAPI)`:
  Coba load artefak joblib ke `app.state.rec_artifacts`. Jika file tidak ditemukan, isi dengan `None` dan log info.

- [ ] **Step 4: Implementasikan inferensi rekomendasi di `service.py`**
  - Jika `sesi_id` memiliki riwayat interaksi: ambil item yang paling sering dilihat/ditambahkan ke keranjang, cari kemiripan tertinggi dari matriks Cosine Similarity, buang produk yang sudah pernah dibeli.
  - Jika pengguna baru (tanpa riwayat) atau artefak model `None`: eksekusi kueri agregasi SQL produk dengan jumlah pembelian terbanyak di toko tersebut (`Popularity Fallback`).

- [ ] **Step 5: Daftarkan router dan jalankan tes**
  Run: `pytest backend/tests/test_recommendations.py -v`
  Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add analytics/scripts/train_models.py backend/app/modules/recommendations/ backend/tests/test_recommendations.py backend/app/main.py
git commit -m "feat(ai-rec): implement item-based cosine and svd recommendations with popularity fallback"
```

---

### Task 9: Generator Promosi Google Gemini API dengan Validasi Katalog & Rule-Based Fallback

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/promotions/schemas.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/promotions/service.py`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/promotions/router.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/main.py`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_promotions.py`

**Interfaces:**
- Consumes: `GEMINI_API_KEY`, data katalog produk terdaftar
- Produces: `POST /api/v1/promotions/generate`, riwayat di tabel `promotions`

- [ ] **Step 1: Tulis tes generator promosi dan fallback di `backend/tests/test_promotions.py`**
```python
def test_promo_generator_fallback_on_empty_api_key(client, seller_token, sample_store, sample_product):
    headers = {"Authorization": f"Bearer {seller_token}"}
    payload = {
        "store_id": sample_store.id,
        "product_id": sample_product.id,
        "channel": "WHATSAPP_STATUS",
        "custom_note": "Promo gajian akhir bulan"
    }
    res = client.post("/api/v1/promotions/generate", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert sample_product.name in data["generated_text"]
    assert str(sample_product.price) in data["generated_text"] or "Rp" in data["generated_text"]
    assert data["source"] in ["GEMINI_LLM", "RULE_BASED_FALLBACK"]
```

- [ ] **Step 2: Buat template prompt terstruktur (few-shot) dan fallback generator**
  - **Prompt Template:** Menyediakan contoh copywriting WhatsApp Status dan Instagram Caption yang santai, persuasif, dan menonjolkan kelezatan pizza/frozen food. Instruksikan model untuk wajib menyertakan nama menu dan harga persis sesuai database.
  - **Fallback Generator:** Fungsi Python berbasis aturan yang merangkai teks promosi menarik menggunakan format string teruji jika Gemini API mengembalikan error atau `GEMINI_API_KEY` tidak diatur.

- [ ] **Step 3: Implementasikan validasi hasil LLM di `service.py`**
  Pastikan nama produk dan harga pada teks keluaran sesuai dengan data di tabel `products`. Simpan hasilnya ke tabel `promotions`.

- [ ] **Step 4: Jalankan tes promosi**
  Run: `pytest backend/tests/test_promotions.py -v`
  Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add backend/app/modules/promotions/ backend/tests/test_promotions.py backend/app/main.py
git commit -m "feat(ai-promo): implement gemini promo copy generator with catalog validation and fallback"
```

---

## Phase 5: Frontend React SPA (Etalase Konsumen, Checkout, & Dashboard Seller)

### Task 10: Inisialisasi Frontend React, Routing, Session Tracking & API Client

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/frontend/package.json`
- Create: `/home/lordshadow/applications/asah/procura/frontend/vite.config.js`
- Create: `/home/lordshadow/applications/asah/procura/frontend/tailwind.config.js`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/utils/session.js`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/api/client.js`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/context/AuthContext.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/context/CartContext.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/App.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/main.jsx`

**Interfaces:**
- Consumes: Backend REST API baseURL
- Produces: Persistent `sesi_id` UUID di localStorage, Keranjang belanja global (`CartContext`), Manajemen auth seller (`AuthContext`)

- [ ] **Step 1: Setup project React Vite + Tailwind CSS**
  Install paket: `react`, `react-dom`, `react-router-dom`, `axios`, `lucide-react`, `recharts`, `clsx`, `tailwind-merge`.

- [ ] **Step 2: Implementasikan `src/utils/session.js`**
  Fungsi `getOrCreateSessionId()`: Periksa `localStorage.getItem("procura_sesi_id")`. Jika kosong, generate UUID v4 baru, simpan, dan kembalikan.

- [ ] **Step 3: Konfigurasi Axios Client di `src/api/client.js`**
  - Request Interceptor: Otomatis sematkan header `X-Session-ID: getOrCreateSessionId()`.
  - Jika token seller tersimpan di `localStorage`, sematkan header `Authorization: Bearer <token>`.
  - Response Interceptor: Tangani cold-start timeout dengan pesan loading informatif.

- [ ] **Step 4: Buat `CartContext.jsx`**
  Kelola state keranjang belanja (`items`, `addToCart`, `removeFromCart`, `updateQuantity`, `clearCart`, `totalAmount`). Setiap kali item ditambah, picu pemanggilan API `POST /api/v1/events` (`jenis: ADD_TO_CART`).

- [ ] **Step 5: Setup rute aplikasi di `src/App.jsx`**
  Rute publik: `/:slug` (Etalase Toko), `/order/:orderId` (Status Pesanan).
  Rute seller: `/seller/login`, `/seller/register`, `/seller/dashboard`, `/seller/products`, `/seller/orders`.

- [ ] **Step 6: Jalankan build test frontend**
  Run: `cd frontend && npm run build`
  Expected: Build sukses tanpa error kompilasi.

- [ ] **Step 7: Commit**
```bash
git add frontend/
git commit -m "feat(frontend): setup vite react, tailwind, session tracking, and global contexts"
```

---

### Task 11: Etalase Publik Konsumen, Filter Menu & Rekomendasi AI

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/pages/StoreCatalog.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/components/Navbar.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/components/ProductCard.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/components/RecommendationSection.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/components/CartDrawer.jsx`
- Modify: `/home/lordshadow/applications/asah/procura/frontend/src/App.jsx`

**Interfaces:**
- Consumes: `GET /api/v1/stores/{slug}`, `GET /api/v1/stores/{slug}/products`, `GET /api/v1/recommendations/{store_id}`
- Produces: Tampilan visual katalog Pizza Gaza, filter kategori, drawer keranjang belanja

- [ ] **Step 1: Implementasikan `RecommendationSection.jsx`**
  Panggil endpoint rekomendasi berbasis `sesi_id`. Tampilkan 4 kartu produk rekomendasi dengan badge visual "Rekomendasi Spesial Untuk Anda".

- [ ] **Step 2: Implementasikan `ProductCard.jsx`**
  Tampilkan foto menu, nama, profil rasa, harga Rupiah, dan tombol "Tambah ke Keranjang".
  Saat kartu produk masuk viewport atau diklik, kirim log event `POST /api/v1/events` (`jenis: VIEW`).

- [ ] **Step 3: Implementasikan `StoreCatalog.jsx`**
  Header toko (Nama toko, alamat, kontak), filter kategori (Semua, Pizza, Frozen Food, Sides, Beverage), search bar instan, daftar grid produk, dan floating button keranjang.

- [ ] **Step 4: Implementasikan `CartDrawer.jsx`**
  Sidebar geser ringkasan pesanan, penyesuaian kuantitas, kalkulasi total sementara, dan tombol CTA "Lanjut ke Pembayaran".

- [ ] **Step 5: Verifikasi tampilan di browser**
  Pastikan navigasi katalog dan penambahan produk ke keranjang berjalan mulus secara visual.

- [ ] **Step 6: Commit**
```bash
git add frontend/src/pages/StoreCatalog.jsx frontend/src/components/
git commit -m "feat(frontend): implement consumer storefront, recommendation carousel, and cart drawer"
```

---

### Task 12: Checkout Modal & Hand-off WhatsApp

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/components/CheckoutModal.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/pages/OrderStatus.jsx`
- Modify: `/home/lordshadow/applications/asah/procura/frontend/src/pages/StoreCatalog.jsx`

**Interfaces:**
- Consumes: State `CartContext`, `POST /api/v1/orders/checkout`
- Produces: Modal form pembeli guest, modal sukses dengan tombol CTA `wa.me`

- [ ] **Step 1: Implementasikan form input di `CheckoutModal.jsx`**
  Form fields: Nama Lengkap, Nomor WhatsApp, Alamat Lengkap Pengiriman, Catatan Tambahan.
  Validasi client: Nomor telepon wajib format Indonesia (08... / 628...), nama dan alamat tidak boleh kosong.

- [ ] **Step 2: Implementasikan submission pesanan ke API**
  Kirim payload ke `POST /api/v1/orders/checkout`.
  Setelah sukses, kosongkan keranjang belanja (`clearCart()`), dan ubah tampilan modal menjadi **"Pesanan Berhasil Dibuat!"**.

- [ ] **Step 3: Tombol CTA Konfirmasi WhatsApp**
  Tampilkan tombol mencolok berwarna hijau: **"Konfirmasi Pesanan via WhatsApp 💬"**.
  Saat diklik, buka URL `whatsapp_redirect_url` dari respons API di tab baru (`window.open(url, '_blank')`). Berikan juga tombol alternatif untuk melihat halaman invoice status pesanan (`/order/:orderId`).

- [ ] **Step 4: Buat halaman `OrderStatus.jsx`**
  Halaman publik sederhana bagi konsumen untuk mengecek status terkini pesanan mereka (`MENUNGGU_KONFIRMASI`, `DIKONFIRMASI`, dll).

- [ ] **Step 5: Verifikasi alur checkout hulu ke hilir**
  Uji checkout lokal dan verifikasi URL WhatsApp yang dihasilkan memuat Order ID dan rincian produk secara rapi.

- [ ] **Step 6: Commit**
```bash
git add frontend/src/components/CheckoutModal.jsx frontend/src/pages/OrderStatus.jsx
git commit -m "feat(frontend): implement guest checkout modal with direct whatsapp redirection"
```

---

### Task 13: Dashboard Seller: Manajemen Pesanan, Generator Promosi & Grafik Recharts

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/pages/seller/Dashboard.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/pages/seller/OrderManagement.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/pages/seller/ProductManagement.jsx`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/components/PromotionGeneratorModal.jsx`
- Create: `/home/lordshadow/applications/asah/procura/backend/app/modules/analytics/router.py`, `service.py`, `schemas.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/main.py`
- Modify: `/home/lordshadow/applications/asah/procura/frontend/src/App.jsx`

**Interfaces:**
- Consumes: Endpoint analitik `GET /api/v1/analytics/seller/summary`, `GET /api/v1/orders`, `POST /api/v1/promotions/generate`
- Produces: Dashboard analitik interaktif native (Recharts), tabel update status pesanan, modal AI promo copywriter

- [ ] **Step 1: Implementasikan endpoint ringkasan analitik di Backend FastAPI**
  Di `backend/app/modules/analytics/service.py`: Tulis kueri agregasi SQL untuk menghitung total omzet toko, jumlah pesanan, tingkat penolakan, tren penjualan 7 hari terakhir, dan distribusi jam ramai pesanan.

- [ ] **Step 2: Implementasikan halaman `Dashboard.jsx` di Frontend dengan Recharts**
  - **KPI Cards:** Total Omzet (Rp), Pesanan Masuk, Pesanan Selesai, Menu Terlaris.
  - **Grafik Tren Penjualan:** `LineChart` / `BarChart` omzet harian.
  - **Grafik Jam Ramai:** `BarChart` distribusi jam pesanan (membantu dapur bersiap).
  - **Actionable Insight Card:** Kotak rekomendasi strategi bisnis dari hasil analisis pola pesanan.

- [ ] **Step 3: Implementasikan `OrderManagement.jsx`**
  Tabel pesanan masuk dengan badge status berwarna. Tombol aksi cepat: "Konfirmasi Pesanan" (ubah ke `DIKONFIRMASI`), "Tolak", dan "Selesaikan".

- [ ] **Step 4: Implementasikan `PromotionGeneratorModal.jsx`**
  Pilih menu dari katalog, pilih kanal (Status WhatsApp / Caption Instagram), klik "Generate Materi Promosi".
  Tampilkan hasil teks copywriting LLM Gemini dalam textarea yang bisa diedit dan dilengkapi tombol "Salin Teks (Copy to Clipboard)".

- [ ] **Step 5: Uji dashboard seller secara menyeluruh**
  Pastikan pergantian status pesanan langsung memperbarui metrik pada dasbor analitik.

- [ ] **Step 6: Commit**
```bash
git add backend/app/modules/analytics/ frontend/src/pages/seller/ frontend/src/components/PromotionGeneratorModal.jsx
git commit -m "feat(seller): implement native recharts analytics, order management, and ai promo modal"
```

---

## Phase 6: Dasbor Analitik Streamlit & Pengujian E2E Sesuai Project Plan

### Task 14: Integrasi Analitik Data Science (Evaluasi Precision@K & Deep-dive) ke Frontend React

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/analytics/scripts/evaluate_precision.py`
- Create: `/home/lordshadow/applications/asah/procura/analytics/data/evaluation_metrics.json`
- Create: `/home/lordshadow/applications/asah/procura/analytics/README.md`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/modules/analytics/schemas.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/modules/analytics/service.py`
- Modify: `/home/lordshadow/applications/asah/procura/backend/app/modules/analytics/router.py`
- Create: `/home/lordshadow/applications/asah/procura/frontend/src/pages/seller/AnalyticsDeepDivePage.jsx`
- Modify: `/home/lordshadow/applications/asah/procura/frontend/src/components/SellerNavbar.jsx`
- Modify: `/home/lordshadow/applications/asah/procura/frontend/src/App.jsx`
- Test: `/home/lordshadow/applications/asah/procura/backend/tests/test_analytics_deepdive.py`
- Test: `/home/lordshadow/applications/asah/procura/frontend/tests/analytics_deepdive.test.js`

**Interfaces:**
- Consumes: Seed database orders, events, dan evaluation output
- Produces: 
  - `GET /api/v1/analytics/seller/deep-dive`
  - Tampilan Tab "Eksplorasi Data Science" di Frontend React (`/seller/analytics`) dengan:
    1. Visualisasi Heatmap Aktivitas Pesanan Hari x Jam.
    2. Analisis Ko-okurensi Keranjang Belanja (Market Basket Analysis - Menu yang paling sering dipesan bersamaan).
    3. Kartu Evaluasi Model Rekomendasi (Precision@2, Precision@4, Hit Rate untuk Popularitas, Cosine Similarity, dan TruncatedSVD).

- [ ] **Step 1: Implementasikan skrip evaluasi metrik di `analytics/scripts/evaluate_precision.py`**
  Hitung metrik `Precision@K` (K=2, K=4) dan `Hit Rate` untuk Baseline Popularitas, Item-Based Cosine Similarity, dan TruncatedSVD menggunakan holdout purchase per session/customer sebagai *test set* tanpa data leakage. Simpan metrik ke `analytics/data/evaluation_metrics.json` dan dokumentasikan ke `analytics/README.md`.

- [ ] **Step 2: Tambahkan endpoint analitik mendalam di Backend FastAPI**
  Di `backend/app/modules/analytics/service.py`, buat fungsi `get_seller_deep_dive(session, store_id)` yang mengembalikan:
  - `heatmap_matrix`: matriks hari (Senin - Minggu) x blok jam pemesanan.
  - `basket_cooccurrence`: daftar pasangan produk teratas yang sering dibeli bersamaan beserta skor frekuensi.
  - `recommendation_metrics`: metrik dari `evaluation_metrics.json` (atau kalkulasi dinamis).
  Ekspos melalui `GET /api/v1/analytics/seller/deep-dive`.

- [ ] **Step 3: Implementasikan `AnalyticsDeepDivePage.jsx` di Frontend React**
  Tampilkan dasbor visual terpadu dalam portal seller dengan Recharts dan Tailwind:
  - Grid Heatmap jam & hari pemesanan.
  - Tabel/Daftar Pasangan Produk Terlaris (Co-occurrence Bundling Insights).
  - Kartu Komparasi Evaluasi Model Rekomendasi (Precision@2, Precision@4, Hit Rate).

- [ ] **Step 4: Jalankan verifikasi pengujian backend & frontend**
  - Backend: `pytest backend/tests/test_analytics_deepdive.py -v`
  - Frontend: `npm test` dan `npm run build`

- [ ] **Step 5: Commit**
```bash
git add analytics/ backend/app/modules/analytics/ frontend/
git commit -m "feat(analytics): integrate data science deep-dive, basket co-occurrence, and precision@k into frontend"
```

---

### Task 15: Pengujian End-to-End Sistem (Sesuai 11 Skenario Validasi Project Plan)

**Files:**
- Create: `/home/lordshadow/applications/asah/procura/backend/tests/test_e2e_scenarios.py`
- Create: `/home/lordshadow/applications/asah/procura/docs/test_reports/scenario_matrix.md`

**Interfaces:**
- Consumes: Seluruh endpoint backend dan skenario pengujian Project Plan

- [ ] **Step 1: Tulis automated test suite untuk 11 skenario di `backend/tests/test_e2e_scenarios.py`**
  1. *Autentikasi akun (seller):* Login valid vs password salah/kosong.
  2. *Pengelolaan katalog:* Tambah/edit harga Rp35.000, stok, validasi harga negatif/nama kosong.
  3. *Pemesanan & kalkulasi:* Akurasi perhitungan total harga, penolakan kuantitas 0/melebihi stok.
  4. *Pemisahan data antarseller:* Pesanan di Toko A tidak bocor di akun Toko B.
  5. *Konfirmasi pesanan:* Transisi status pesanan dan pencatatan riwayat.
  6. *AI Promosi:* Teks memuat nama/harga katalog, penolakan input produk tidak lengkap.
  7. *Ringkasan pola pesanan & pencarian:* Kueri pencarian cocok, pesan informatif jika kata kunci kosong.
  8. *Model rekomendasi:* Konsumen lama dapat rekomendasi personal, konsumen baru dapat rekomendasi populer.
  9. *Layanan AI REST API:* Error handling saat kuota habis / fallback berjalan.
  10. *Dasbor bisnis seller:* Indikator omzet dan jam ramai cocok dengan kueri database.
  11. *Alur demonstrasi hulu ke hilir:* Dari buka katalog -> klik produk -> keranjang -> checkout -> redirect WA -> seller konfirmasi -> metrik terupdate.

- [ ] **Step 2: Jalankan seluruh test suite backend**
  Run: `pytest backend/tests/ -v --tb=short`
  Expected: Seluruh unit dan integrasi test PASS (100%).

- [ ] **Step 3: Dokumentasikan matriks hasil pengujian di `docs/test_reports/scenario_matrix.md`**
  Sertakan status Lulus/Gagal, waktu eksekusi, dan catatan verifikasi untuk laporan akhir Dicoding/GoTo.

- [ ] **Step 4: Commit**
```bash
git add backend/tests/test_e2e_scenarios.py docs/test_reports/
git commit -m "test(e2e): implement automated validation suite for 11 project plan scenarios"
```

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-11-18-procura-multi-seller-mvp.md`. Please review the plan. Which execution approach would you prefer?

- **Subagent-driven** - A fresh subagent implements each task and a fresh reviewer checks it before the next one starts, then a whole-branch review at the end. Most thorough; costs a fresh context per task and per review.
- **Native** - I implement every task myself in this session, the way this harness runs work, then one fresh reviewer on the most capable model checks the whole branch. Cheapest and fastest; no independent review until the end. Runs well with a mid-tier session model, since the plan carries the design.

For this plan I recommend **Subagent-driven**, because this project spans 3 distinct disciplines (Frontend React SPA, Backend FastAPI Modular, and Data Science/Streamlit) with 15 highly modular tasks where independent subagents can focus cleanly on each phase without context bloat. Does the plan capture what you want, and which approach should we use?

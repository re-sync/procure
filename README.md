<div align="center">

# 🍕 Procura

**Platform Etalase Digital Multi-Seller, Rekomendasi Menu Cerdas, dan Manajemen Pesanan Terintegrasi WhatsApp untuk UMKM Kuliner**

*Capstone Project Asah 2026 — Tim A26-CS051 (Studi Kasus: UMKM Kuliner Pizza Gaza)*

---

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18.x-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4+-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://supabase.com)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.5_Flash-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)
[![Tests Passing](https://img.shields.io/badge/Tests-100%25_Passing-success?style=for-the-badge&logo=pytest&logoColor=white)](#-pengujian-sistem--verifikasi)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

</div>

---

## 📌 Ringkasan Masalah & Solusi

Banyak pelaku UMKM kuliner lokal (seperti studi kasus **Pizza Gaza**) menghadapi kendala biaya komisi tinggi pada platform pesan-antar makanan online (*food delivery apps*) yang mencapai 20–30%, keterbatasan pencatatan pesanan manual via obrolan WhatsApp, ketiadaan personalisasi rekomendasi menu bagi konsumen, dan sulitnya merangkai copywriting promosi yang persuasif secara konsisten.

**Procura** hadir sebagai solusi web monorepo modular berkinerja tinggi yang menyediakan:
1. **Etalase Digital Tanpa Potongan Komisi**: Konsumen dapat menelusuri menu, memfilter kategori, mencari rasa spesifik, dan memesan langsung via hand-off WhatsApp terstruktur.
2. **Mesin Rekomendasi Menu Personalisasi**: Memanfaatkan *Item-Based Cosine Similarity* (analisis profil rasa & bahan baku) dan *Collaborative Filtering* (TruncatedSVD) untuk meningkatkan ukuran keranjang belanja (*basket size*).
3. **Generator Promosi Otomatis Google Gemini**: Membantu pedagang menghasilkan materi promosi instan untuk WhatsApp Status dan Instagram Caption yang terikat secara valid dengan harga dan nama menu riil di katalog toko.
4. **Dasbor Analitik Bisnis Terpadu**: Memberikan wawasan omzet bersih, visualisasi jam ramai, matriks ko-okurensi menu (Market Basket Analysis), dan analisis pola belanja konsumen secara *real-time*.

---

## 🛠️ Tech Stack Arsitektur

| Lapisan Sistem | Teknologi / Pustaka | Peran & Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend SPA** | React 18, Vite, Tailwind CSS, Recharts, Lucide Icons | Arsitektur Atomic Design (`atoms`, `molecules`, `organisms`) + custom hooks, antarmuka responsif ramah seluler, interaksi 60 FPS, dan navigasi instan. |
| **Backend API** | FastAPI (Python 3.12), SQLModel, Pydantic v2, Alembic | Arsitektur monolith modular, migrasi skema Alembic, rate limiting, structured JSON logging, dan dokumentasi OpenAPI/Swagger bawaan. |
| **Keamanan & Auth** | Native Bcrypt, PyJWT (HS256) | Hashing sandi terproteksi dan otentikasi token JWT berbasis klaim peran (*role-based seller access*). |
| **Basis Data & Storage** | PostgreSQL (Supabase) / SQLite (Dev & Test), Supabase Storage | Skema relasional ACID dengan pengindeksan performa tinggi (`sesi_id`, `store_id`, `created_at`) serta upload gambar menu ke Supabase Storage dengan fallback lokal. |
| **Rekomendasi AI** | Scikit-learn (TF-IDF, Cosine Similarity, TruncatedSVD), Pandas, Joblib | Model inferensi offline berbasis matriks atribut menu dan interaksi keranjang, dimuat saat startup via lifespan FastAPI. |
| **AI Copywriter** | Google Gemini API (`google-genai` gemini-2.5-flash) | Penyusunan draf copywriting persuasif terpandu prompt engineering (few-shot) dengan rule-based catalog fallback. |
| **Analitik & Evaluasi** | Market Basket Analysis, Holdout Evaluator | Perhitungan metrik evaluasi `Precision@K` (K=2, K=4), `Hit Rate`, matriks jam ramai, dan pasangan menu favorit. |

---

## ✨ Fitur Utama Sistem

### 1. Etalase Konsumen Digital (Storefront)
- **Katalog Publik Responsif**: Mengakses menu toko spesifik melalui slug URL dinamis (misal `/:slug` seperti `/reseller-contoh`).
- **Pencarian Live & Filter Kategori**: Filter instan lintas kategori (*Pizza, Frozen Food, Minuman, Sides*) serta pencarian berbasis nama, bahan baku, dan profil rasa.
- **Rekomendasi Menu Personalisasi**: Bagian khusus *"Rekomendasi Spesial Untuk Anda"* yang menyesuaikan rekomendasi berdasarkan interaksi sesi konsumen.
- **Tracking Interaksi Non-Blocking**: Pencatatan log event interaksi konsumen (`VIEW` dan `ADD_TO_CART`) berbasis `X-Session-ID` tanpa memblokir antarmuka.

### 2. Guest Checkout & Hand-off WhatsApp
- **Checkout Guest Cepat**: Konsumen tidak diwajibkan mendaftar akun; cukup mengisi nama, nomor WhatsApp Indonesia valid, dan alamat pengiriman.
- **Server Price Guard**: Harga barang dan total belanja dihitung murni di server dari basis data untuk mencegah manipulasi harga dari sisi klien.
- **Pengurangan Stok Otomatis**: Stok produk langsung terpotong secara atomik saat pesanan berhasil dibuat dalam status `MENUNGGU_KONFIRMASI`.
- **Pengalihan WhatsApp Langsung**: Mengarahkan pembeli langsung ke tautan obrolan WhatsApp seller (`https://wa.me/{phone}?text=...`) dengan draf rincian pesanan yang rapi.
- **Halaman Status Pesanan**: Konsumen dapat memantau status pesanan terkini secara transparan melalui tautan invoice unik (`/order/:orderId`).

### 3. Portal Dashboard & Manajemen Pedagang (Seller)
- **Isolasi Multi-Tenant Mutlak**: Seller hanya dapat mengakses, mengubah, dan melihat pesanan serta produk milik tokonya sendiri (`store_id`).
- **Alur Kerja Status Pesanan & Stock Rollback**:
  - Konfirmasi pesanan (`DIKONFIRMASI`) dan penyelesaian (`SELESAI`).
  - **Auto-Restorasi Stok**: Jika pesanan ditolak (`DITOLAK`), sistem secara otomatis mengembalikan (*rollback*) kuantitas stok produk ke basis data.
- **Pengelolaan Katalog Produk**: Tambah menu baru, edit harga, sesuaikan stok, lihat detail, serta aktifkan/nonaktifkan status tayang produk (menu yang sudah memiliki riwayat pesanan dilindungi dari penghapusan permanen demi integritas data).
- **Metrik Bisnis Akurat**: Total omzet bersih dan produk terlaris dihitung murni dari pesanan valid (pesanan berstatus `DITOLAK` otomatis dikecualikan).
- **Grafik Tren Penjualan & Jam Sibuk**: Visualisasi tren penjualan sesuai filter periode (bawaan 7 hari) dan pola jam ramai pemesanan dalam WIB menggunakan Recharts.

### 4. Generator Promosi AI (Google Gemini)
- **Pilihan Kanal Promosi**: Mendukung pembuatan copywriting khusus Status WhatsApp (ringkas, to-the-point) dan Caption Instagram (menarik, estetik, ber-hashtag).
- **Validasi Katalog Riil**: Hasil keluaran teks diverifikasi wajib mencantumkan nama menu dan harga sesuai data katalog toko.
- **Graceful Fallback**: Jika kuota API habis (Error 429) atau API key tidak diatur, sistem otomatis beralih ke mesin pembuat promosi berbasis aturan (*rule-based fallback*) tanpa menimbulkan error HTTP 500.

### 5. Analitik Mendalam & Insight-First Data Science
- **Ringkasan Insight Otomatis**: Kartu insight bahasa natural untuk pelaku UMKM (*Waktu Paling Ramai*, *Peluang Paket Combo*, dan *Saran Menu AI di Etalase*).
- **Market Basket Analysis (Ko-okurensi Produk)**: Tabel berpaginasi (*3 pasangan per halaman*, maksimal 10 pasangan) yang menampilkan menu yang paling sering dibeli bersamaan. Tombol **Salin Promo WA** tersedia untuk pasangan yang dipesan bersama minimal 3 kali.
- **Heatmap Jadwal Ramai**: Visualisasi pola transaksi 7 hari x blok waktu (WIB). Hasil evaluasi offline model rekomendasi (`Precision@2`, `Precision@4`, `Hit Rate`) tidak ditampilkan di halaman seller; penjelasannya ada di [`analytics/README.md`](analytics/README.md).

---

## 📁 Struktur Direktori Monorepo

```text
procura/
├── analytics/                      # Modul Data Science & Evaluasi AI
│   ├── data/                       # Data sintetis & file metrik evaluasi
│   │   ├── evaluation_metrics.json # Hasil evaluasi Precision@K & Hit Rate
│   │   └── menu_pizza_gaza.json    # Metadata 106 menu otentik Pizza Gaza
│   ├── scripts/                    # Skrip pengolahan data & machine learning
│   │   ├── evaluate_precision.py   # Skrip evaluasi offline Precision@K
│   │   ├── generate_synthetic_data.py # Generator transaksi sintetis
│   │   ├── seed_database.py        # Seeding basis data awal
│   │   └── train_models.py         # Skrip pelatihan model Cosine & SVD (.joblib)
│   └── README.md                   # Dokumentasi metodologi data science
│
├── backend/                        # Layanan Backend FastAPI & AI Service
│   ├── alembic/                    # Skrip migrasi skema database Alembic
│   ├── alembic.ini                 # Konfigurasi migrasi Alembic
│   ├── app/
│   │   ├── artifacts/              # Artefak model terlatih (.joblib)
│   │   ├── common/                 # Logging JSON, rate limit, security & storage
│   │   ├── models/                 # Definisi entitas SQLModel & enum status
│   │   ├── modules/                # Modul modular monolith
│   │   │   ├── analytics/          # Layanan KPI, grafik tren & deep-dive DS
│   │   │   ├── auth/               # Registrasi & Login seller JWT
│   │   │   ├── events/             # Tracking log interaksi (VIEW, ADD_TO_CART)
│   │   │   ├── orders/             # Checkout guest, price guard & status pesanan
│   │   │   ├── products/           # Manajemen katalog produk multi-seller
│   │   │   ├── promotions/         # Integrasi Google Gemini & fallback promosi
│   │   │   └── recommendations/    # Mesin inferensi rekomendasi menu
│   │   ├── config.py               # Konfigurasi environment & CORS
│   │   ├── database.py             # Engine SQLModel & session dependency
│   │   └── main.py                 # Entrypoint FastAPI, error handler & lifespan
│   ├── scripts/                    # Skrip utilitas database & seeding
│   │   ├── init_db.py              # Inisialisasi tabel database
│   │   └── seed_realistic_3months.py # Seeder data realistis 3 bulan untuk demo
│   ├── tests/                      # Rangkaian pengujian otomatis pytest (102 tests)
│   │   ├── conftest.py             # Fixture SQLite in-memory, client & auth
│   │   ├── test_analytics.py       # Uji KPI analitik & isolasi omzet
│   │   ├── test_analytics_deepdive.py # Uji endpoint deep-dive analitik
│   │   ├── test_auth.py            # Uji otentikasi seller JWT
│   │   ├── test_e2e_scenarios.py   # Uji 11 skenario validasi inti Capstone
│   │   ├── test_events.py          # Uji tracking interaksi sesi
│   │   ├── test_health.py          # Uji health check endpoint
│   │   ├── test_migrations.py      # Uji migrasi Alembic
│   │   ├── test_models.py          # Uji integritas model & enum
│   │   ├── test_orders.py          # Uji checkout atomik & rollback stok
│   │   ├── test_products.py        # Uji CRUD produk, proteksi delete & filter
│   │   ├── test_promotions.py      # Uji promosi Gemini & validator katalog
│   │   ├── test_recommendations.py # Uji rekomendasi personal & fallback
│   │   ├── test_refactoring_backend.py # Uji storage, rate limit & global handler
│   │   └── test_seeder.py          # Uji idempotensi seeder 3 bulan
│   ├── .env.example                # Template variabel lingkungan backend
│   └── requirements.txt            # Daftar pustaka Python backend
│
├── frontend/                       # Antarmuka Pengguna SPA (React + Vite)
│   ├── src/
│   │   ├── api/                    # Konfigurasi Axios & interseptor 401/session
│   │   ├── components/             # Pragmatic Atomic Design UI
│   │   │   ├── atoms/              # AlertBanner, Badge, Button, ErrorBoundary
│   │   │   ├── molecules/          # ConfirmModal, ModalShell, Pagination, dll.
│   │   │   └── organisms/          # CartDrawer, CheckoutModal, Navbar, Modals
│   │   ├── context/                # Global State (AuthContext, CartContext)
│   │   ├── hooks/                  # Custom hooks logika halaman & modal
│   │   ├── pages/                  # Halaman etalase konsumen & portal seller
│   │   │   ├── seller/             # Dashboard, Pesanan, Produk, Analitik DS
│   │   │   ├── LandingPage.jsx     # Halaman landing utama
│   │   │   ├── OrderStatusPage.jsx # Halaman pelacakan status pesanan publik
│   │   │   └── StoreCatalog.jsx    # Halaman etalase katalog menu toko
│   │   ├── utils/                  # Utilitas format Rupiah, session UUID & validasi
│   │   ├── App.jsx                 # Konfigurasi routing React Router
│   │   └── main.jsx                # Entrypoint ReactDOM
│   ├── tests/                      # Pengujian unit & integrasi frontend (59 tests)
│   ├── package.json                # Dependensi JavaScript & skrip build
│   ├── tailwind.config.js          # Konfigurasi tema Tailwind CSS
│   └── vite.config.js              # Konfigurasi bundler Vite
│
├── docs/                           # Dokumentasi & Laporan Pengujian
│   ├── superpowers/plans/          # Dokumen rencana implementasi SDD 15 task
│   └── test_reports/               # Matriks pengujian skenario Project Plan
└── README.md                       # Dokumentasi utama proyek
```

---

## 📊 Sumber Data & Label Data Dummy

Procura masih berupa prototype/MVP. **Semua data transaksi di aplikasi demo dan di folder `analytics/` adalah data dummy**, bukan data penjualan nyata Pizza Gaza atau reseller mana pun. Angka di dasbor (omzet, jumlah pesanan, jam ramai) hanya menggambarkan data dummy tersebut.

| Data | Jenis | Sumber / cara pembuatan | Dipakai untuk |
|---|---|---|---|
| `analytics/data/menu_pizza_gaza.json` | Katalog produk (106 produk, 6 kategori) | Katalog produk Pizza Gaza. Disiapkan sebagai dasar menu reseller agar tidak perlu diketik dari nol (belum menjadi fitur impor di aplikasi) | Produk pada dataset sintetis dan pelatihan model rekomendasi |
| `analytics/data/synthetic_dataset.json` | Dummy | `analytics/scripts/generate_synthetic_data.py` (`seed=42`): 2 toko, 300 pesanan, 1.500 event dalam 30 hari s.d. 18 Nov 2026 | Arsip (versi pertama). Masih dipakai angka di dokumen DS dan artefak model aplikasi sampai diperbarui ke v2 |
| `analytics/data/synthetic_dataset_v2.json` | Dummy berpola | Skrip yang sama dengan opsi `--v2` (`seed=42`): 2 toko dan katalog yang sama dengan v1, 1.500 pesanan dan 7.500 event dalam 90 hari s.d. 18 Nov 2026, dengan pola kombo dan produk laris yang sengaja ditanam (rincian di `analytics/README.md`) | **Dataset utama**: analisis pola pesanan dan evaluasi model rekomendasi |
| Database demo (`backend/scripts/seed_realistic_3months.py`) | Dummy | 1 toko contoh ("Reseller Contoh Sleman"), 8 produk contoh, 180 pesanan dan event selama 90 hari mundur dari hari seeder dijalankan (`seed=42`) | Demo etalase, pesanan, dasbor, dan analitik |

**Keterbatasan:**
- Pola jam ramai dan pasangan menu yang sering dibeli bersama dibentuk oleh aturan generator/seeder, bukan perilaku pembeli nyata. Hasil analitik dan skor model tidak boleh dibaca sebagai bukti dampak bisnis.
- Nama, nomor HP, dan alamat pelanggan pada data dummy adalah fiktif.
- Waktu disimpan dalam UTC; jam makan pada data dummy dan seluruh analitik memakai WIB.

Rincian kamus data, cara pembuatan, dan hasil evaluasi model ada di [`analytics/README.md`](analytics/README.md) dan [`docs/pertanyaan_bisnis.md`](docs/pertanyaan_bisnis.md).

---

## 🚀 Panduan Instalasi & Menjalankan Proyek

### Prasyarat Sistem
- **Python**: Versi 3.12 atau lebih baru
- **Node.js**: Versi 18.x atau lebih baru (direkomendasikan v20+ / v26)
- **NPM**: Versi 9.x atau lebih baru
- **Git**

---

### Langkah 1: Kloning Repositori
```bash
git clone https://github.com/MRizqiAbdilah/procure.git
cd procure
```

---

### Langkah 2: Konfigurasi & Jalankan Backend

1. **Buat dan aktifkan lingkungan virtual Python**:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

2. **Pasang seluruh dependensi backend**:
   ```bash
   pip install --upgrade pip
   pip install -r backend/requirements.txt
   ```

3. **Konfigurasi Variabel Lingkungan Backend**:
   Salin file `.env.example` menjadi `.env` di dalam folder `backend/`:
   ```bash
   cp backend/.env.example backend/.env
   ```
   *Sesuaikan konfigurasi pada `backend/.env` (opsional jika menggunakan default SQLite lokal):*
   ```ini
   ENVIRONMENT=development
   DATABASE_URL=sqlite:///./procura.db
   JWT_SECRET=supersecretjwtkeyforprocuracapstone2026
   JWT_ALGORITHM=HS256
   ACCESS_TOKEN_EXPIRE_MINUTES=1440
   GEMINI_API_KEY=your-gemini-api-key-here # Biarkan kosong jika ingin menggunakan rule-based fallback
   # Opsional: Supabase Storage untuk gambar menu (jika kosong otomatis disimpan di backend/uploads/products/)
   SUPABASE_URL=
   SUPABASE_SERVICE_ROLE_KEY=
   SUPABASE_STORAGE_BUCKET=products
   ```

4. **Migrasi Skema Tabel & Seeding Data**:
   ```bash
   # Jalankan migrasi skema database via Alembic dari folder backend/
   cd backend && ../.venv/bin/alembic upgrade head

   # (Opsional) Isi data realistis selama 3 bulan untuk simulasi analitik
   cd backend && ../.venv/bin/python scripts/seed_realistic_3months.py

   # Atau jalankan seeding dataset Pizza Gaza & latih model rekomendasi
   python analytics/scripts/seed_database.py
   python analytics/scripts/train_models.py
   ```

5. **Jalankan Server Backend FastAPI**:
   ```bash
   cd backend && ../.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   *Layanan backend akan aktif pada `http://localhost:8000`.*
   *Dokumentasi interaktif Swagger UI tersedia di `http://localhost:8000/docs`.*

---

### Langkah 3: Konfigurasi & Jalankan Frontend

1. **Buka terminal baru dan masuk ke folder `frontend`**:
   ```bash
   cd frontend
   ```

2. **Pasang paket dependensi JavaScript**:
   ```bash
   npm install
   ```

3. **Konfigurasi Variabel Lingkungan Frontend**:
   Salin file `.env.example` menjadi `.env` di dalam folder `frontend/`:
   ```bash
   cp .env.example .env
   ```
   *Pastikan nilai endpoint API terhubung ke backend:*
   ```ini
   VITE_API_BASE_URL=http://localhost:8000/api/v1
   ```

4. **Jalankan Server Pengembang Frontend**:
   ```bash
   npm run dev
   ```
   *Aplikasi web akan aktif pada `http://localhost:5173`.*

---

## 🖥️ Alur Penggunaan Aplikasi

```mermaid
flowchart TD
    subgraph Konsumen ["🛍️ Jalur Konsumen (Guest)"]
        A["Buka Etalase Toko<br/>localhost:5173/reseller-contoh"] --> B["Cari Menu & Lihat Rekomendasi AI"]
        B --> C["Tambah Menu ke Keranjang Belanja"]
        C --> D["Isi Form Checkout Guest"]
        D --> E["Klik 'Konfirmasi via WhatsApp'"]
        E --> F["Tautan WhatsApp wa.me Terbuka<br/>dengan Rincian Pesanan Rapi"]
    end

    subgraph Backend ["⚙️ FastAPI Core Engine"]
        D -->|POST /api/v1/orders/checkout| G["Validasi Stok & Kalkulasi Total Murni di Server"]
        G --> H["Potong Stok Produk Secara Atomik"]
        H --> I["Kaitkan Transaksi dengan sesi_id"]
    end

    subgraph Seller ["💼 Jalur Pedagang (Seller)"]
        J["Login ke Portal Seller<br/>localhost:5173/seller/login"] --> K["Lihat Pesanan Masuk di Dashboard"]
        K --> L{"Aksi Seller"}
        L -->|Konfirmasi| M["Status: DIKONFIRMASI"]
        L -->|Tolak Pesanan| N["Status: DITOLAK<br/>(Stok Dipulihkan Otomatis!)"]
        M --> O["Selesaikan Pesanan<br/>(Omzet Bersih Terupdate)"]
        J --> P["Buka Generator Promosi AI<br/>(Gemini Flash Copywriter)"]
        J --> Q["Eksplorasi Analitik Data Science<br/>(Heatmap & Basket Analysis)"]
    end
```

### Akses Cepat Halaman:
- **Etalase Toko Contoh (reseller)**: [http://localhost:5173/reseller-contoh](http://localhost:5173/reseller-contoh)
- **Portal Login Seller**: [http://localhost:5173/seller/login](http://localhost:5173/seller/login)
  - *Kredensial Default Hasil Seeding:*
    - **Email**: `seller@pizzagaza.com`
    - **Password**: `pizzagaza123`
- **Dashboard Analitik Seller**: [http://localhost:5173/seller/dashboard](http://localhost:5173/seller/dashboard)
- **Eksplorasi Analitik Data Science**: [http://localhost:5173/seller/analytics](http://localhost:5173/seller/analytics)
- **Dokumentasi REST API (Swagger UI)**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 🧪 Pengujian Sistem & Verifikasi

Procura mengadopsi standar rekayasa perangkat lunak ketat berbasis **Test-Driven Development (TDD)** dan **Prinsip Arsitektur Lean (Ponytail Principle)** tanpa *bloatware*. Seluruh fungsionalitas memiliki cakupan pengujian otomatis (*automated test coverage*).

### Ringkasan Hasil Pengujian

| Komponen Pengujian | Framework / Runner | Total Test | Status Kelulusan | Waktu Eksekusi |
| :--- | :--- | :---: | :---: | :---: |
| **Skenario Validasi E2E** | `pytest` (FastAPI TestClient) | **11** | **100% Lulus (11/11)** | — |
| **Backend Integration & Unit Tests** | `pytest` + `pytest-asyncio` | **102** | **100% Lulus (102/102)** | 13.70s |
| **Frontend Unit & Component Tests** | Built-in Node Test Runner (`node --test`) | **59** | **100% Lulus (59/59)** | — |
| **Frontend Production Build** | Vite Bundler (`npm run build`) | **1 build** | **Sukses (0 error)** | 3.38s |

### Menjalankan Pengujian Otomatis

1. **Jalankan Seluruh Test Suite Backend**:
   ```bash
   .venv/bin/pytest backend/tests/ -v
   ```

2. **Jalankan 11 Skenario Validasi Inti Capstone**:
   ```bash
   .venv/bin/pytest backend/tests/test_e2e_scenarios.py -v
   ```

3. **Jalankan Evaluasi Model Rekomendasi (Precision@K)**:
   ```bash
   .venv/bin/python analytics/scripts/evaluate_precision.py
   ```

4. **Jalankan Seluruh Test Suite Frontend**:
   ```bash
   cd frontend && npm test
   ```

5. **Uji Kompilasi Build Produksi Frontend**:
   ```bash
   cd frontend && npm run build
   ```

*Rincian matriks pengujian lengkap 11 skenario validasi dapat dilihat pada berkas [docs/test_reports/scenario_matrix.md](file:///home/lordshadow/applications/asah/procura/docs/test_reports/scenario_matrix.md).*

---

## 🤝 Panduan Kontribusi

Kami menyambut baik kontribusi untuk pengembangan Procura. Untuk menjaga kualitas kode dan kerapian monorepo:

1. **Fork Repositori** dan buat *feature branch* baru:
   ```bash
   git checkout -b feat/nama-fitur-baru
   ```
2. **Terapkan Standar Kode**:
   - Backend: Ikuti standar penulisan PEP 8 dan gunakan type hints Python.
   - Frontend: Manfaatkan utility class Tailwind CSS dan hindari penambahan pustaka UI pihak ketiga berat tanpa persetujuan tim.
3. **Pastikan Seluruh Test Hijau**:
   - Selalu jalankan `pytest` di backend dan `npm test` di frontend sebelum melakukan commit.
4. **Format Pesan Commit (Conventional Commits)**:
   - `feat(...)`: Penambahan fitur baru.
   - `fix(...)`: Perbaikan bug atau celah sistem.
   - `test(...)`: Penambahan atau pembaruan skrip pengujian.
   - `docs(...)`: Pembaruan dokumentasi atau panduan.
   - `refactor(...)`: Penyederhanaan kode tanpa mengubah fungsi bisnis.
5. **Kirimkan Pull Request** dengan menyertakan deskripsi perubahan serta bukti eksekusi pengujian.

---

## 📄 Lisensi & Kredit

### Lisensi
Proyek ini dilisensikan di bawah naungan **[MIT License](LICENSE)**. Kode sumber terbuka untuk digunakan, dimodifikasi, dan didistribusikan.

### Anggota Tim Pengembang (Tim A26-CS051 - Asah 2026)
- **Full Stack Engineer**: Arsitektur Monorepo, Database SQLModel, Autentikasi JWT, REST API, dan Antarmuka React SPA.
- **AI Engineer**: Rekomendasi Menu (Cosine Similarity & TruncatedSVD) dan Integrasi Generator Promosi Google Gemini.
- **Data Scientist**: Sintesis Dataset Transaksi, Evaluasi Metrik Precision@K, Analisis Pola Keranjang, dan Visualisasi Analitik.

### Ucapan Terima Kasih & Mitra
- **UMKM Pizza Gaza**: Atas ketersediaan data menu otentik dan studi kasus alur operasional bisnis UMKM.
- **Mentor & Tim Program Asah 2026**: Atas bimbingan teknis dan rubrik evaluasi Capstone Project.

---

<div align="center">
  <b>Dibangun dengan dedikasi untuk memajukan digitalisasi UMKM Indonesia 🇮🇩</b>
</div>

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
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-AI_Copywriter-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)

**Aplikasi daring:** [pakaiby.com](https://pakaiby.com) (di sana produk tampil dengan nama PakaiBy)

</div>

---

## 📌 Ringkasan Masalah & Solusi

Banyak pelaku UMKM kuliner lokal (seperti studi kasus **Pizza Gaza**) menghadapi kendala biaya komisi tinggi pada platform pesan-antar makanan online (*food delivery apps*) yang mencapai 20–30%, keterbatasan pencatatan pesanan manual via obrolan WhatsApp, ketiadaan personalisasi rekomendasi menu bagi konsumen, dan sulitnya merangkai copywriting promosi yang persuasif secara konsisten.

**Procura** hadir sebagai solusi web monorepo modular berkinerja tinggi yang menyediakan:
1. **Etalase Digital Tanpa Potongan Komisi**: Konsumen dapat menelusuri menu, memfilter kategori, mencari rasa spesifik, dan memesan langsung via hand-off WhatsApp terstruktur.
2. **Rekomendasi Menu**: Memakai *Item-Based Cosine Similarity* dari riwayat interaksi dan pesanan, supaya konsumen menemukan menu lain yang mungkin cocok. Sesi tanpa riwayat melihat menu terpopuler.
3. **Generator Teks Promosi (Google Gemini)**: Membantu pedagang menyusun teks untuk WhatsApp Status dan Instagram Caption berdasarkan nama dan harga menu di katalog toko.
4. **Dasbor dan Analisis Penjualan**: Omzet, saran untuk minggu ini, jadwal ramai, dan pasangan menu yang sering dibeli bersamaan, dihitung dari data pesanan toko.

---

## 🛠️ Tech Stack Arsitektur

| Lapisan Sistem | Teknologi / Pustaka | Peran |
| :--- | :--- | :--- |
| **Frontend SPA** | React 18, Vite 6, Tailwind CSS, Lucide Icons | Komponen disusun dengan Atomic Design (`atoms`, `molecules`, `organisms`) dan custom hooks. Grafik dibuat dengan komponen React sendiri. |
| **Backend API** | FastAPI (Python 3.12), SQLModel, Pydantic v2, Alembic | Monolit modular: migrasi skema, rate limiting, structured logging, dan Swagger bawaan. |
| **Keamanan & Auth** | bcrypt, JWT HS256 (`python-jose`) | Hashing sandi dan token login seller. |
| **Basis Data & Storage** | SQLite (lokal & tes) atau PostgreSQL lewat `DATABASE_URL`, Supabase Storage | Skema relasional. Gambar menu disimpan ke Supabase Storage, atau ke folder lokal bila tidak diatur. |
| **Layanan AI** | FastAPI terpisah (`ai-service/`), numpy, Google Gemini (`google-genai`) | Rekomendasi (Item-Based Cosine, artefak JSON) dan teks promosi. Backend memanggilnya lewat HTTP (`AI_SERVICE_URL`). |
| **Cadangan tanpa Layanan AI** | scikit-learn, joblib, template teks di backend | Artefak lokal atau popularitas untuk rekomendasi; template untuk promosi. |
| **Analitik** | Modul `analytics` di backend, notebook di `analytics/` | Omzet, jam ramai, pasangan menu, dan performa menu. |

---

## ✨ Fitur Utama Sistem

### 1. Etalase Konsumen Digital (Storefront)
- **Katalog Publik Responsif**: Mengakses menu toko spesifik melalui slug URL dinamis (misal `/:slug` seperti `/reseller-contoh`).
- **Pencarian Live & Filter Kategori**: Filter instan lintas kategori (*Pizza, Frozen Food, Minuman, Sides*) serta pencarian berbasis nama, bahan baku, dan profil rasa.
- **Rekomendasi Menu**: Bagian *"Rekomendasi untuk Anda"* muncul bila layanan rekomendasi punya sinyal dari interaksi sesi konsumen; bagian *"Terpopuler"* menampilkan menu terlaris. Di instalasi lokal dengan data demo baru, hanya *"Terpopuler"* yang tampil karena model belum dilatih pada toko tersebut.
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
- **Metrik Bisnis**: Total omzet dihitung dari pesanan berstatus `SELESAI` (sama dengan Riwayat Penjualan); produk terlaris dan jam ramai dihitung dari pesanan valid (pesanan berstatus `DITOLAK` dikecualikan).
- **Dasbor Ringkasan**: Omzet, status pesanan, perbandingan 7 hari penuh terakhir, dan sampai 3 saran untuk minggu ini (jam dalam WIB).
- **Tautan Toko**: Salin, bagikan, atau buka etalase toko langsung dari dasbor.
- **Verifikasi Email (opsional)**: Lewat Brevo; mati secara bawaan (`EMAIL_VERIFICATION_ENABLED=false`).

### 4. Generator Promosi AI (Google Gemini)
- **Pilihan Kanal Promosi**: Mendukung pembuatan copywriting khusus Status WhatsApp (ringkas, to-the-point) dan Caption Instagram (menarik, estetik, ber-hashtag).
- **Validasi Katalog Riil**: Hasil keluaran teks diverifikasi wajib mencantumkan nama menu dan harga sesuai data katalog toko.
- **Graceful Fallback**: Jika Gemini gagal atau API key tidak diatur, layanan AI memakai template. Jika layanan AI tidak tersedia, backend memakai template sendiri. Keduanya tanpa menampilkan error ke seller.

### 5. Analitik Mendalam & Insight-First Data Science

- **Kartu Ringkas**: *Waktu paling ramai*, *Hari tersibuk*, dan *Peluang paket combo*.
- **Market Basket Analysis**: Menu yang sering dibeli bersamaan (3 pasangan per halaman, maksimal 10). Tombol **Salin Promo WA** tersedia untuk pasangan yang dipesan bersama minimal 3 kali.
- **Performa Menu**: Menu terlaris dan menu yang perlu dicek, dibandingkan dengan jumlah dilihat.
- **Heatmap Jadwal Ramai**: Pola pesanan per hari dan blok waktu (WIB).

Hasil evaluasi model rekomendasi tidak ditampilkan di halaman seller; penjelasannya ada di [`ai-service/README.md`](ai-service/README.md).

---

## 📁 Struktur Direktori Monorepo

```text
procure/
├── ai-service/             # Layanan AI (FastAPI): rekomendasi & teks promosi
│   ├── app/                # Endpoint /health, /v1/recommend, /v1/promo
│   ├── recsys/             # Preprocessing, model, evaluasi, inferensi
│   ├── artifacts/          # Artefak model (JSON)
│   ├── docs/               # Kontrak API
│   ├── notebooks/          # Walkthrough model rekomendasi
│   ├── scripts/            # Uji & evaluasi generator promosi
│   └── tests/
├── analytics/              # Data Science
│   ├── data/               # Katalog menu & dataset sintetis
│   ├── notebooks/          # Notebook laporan analisis
│   └── scripts/            # Generator, seeding, pelatihan, uji dasbor
├── backend/                # API utama (FastAPI)
│   ├── alembic/            # Migrasi skema database
│   ├── app/
│   │   ├── artifacts/      # Artefak model cadangan (.joblib)
│   │   ├── common/         # Klien layanan AI, email, rate limit, security, storage
│   │   ├── models/         # Entitas SQLModel & enum
│   │   └── modules/        # analytics, auth, events, orders, products,
│   │                       # promotions, recommendations, stores
│   ├── scripts/            # Inisialisasi & seeding database
│   └── tests/              # Tes pytest
├── frontend/               # SPA React + Vite
│   ├── src/                # api, components, context, hooks, pages, utils
│   └── tests/              # Tes `node --test`
└── docs/                   # Dokumen data, laporan analisis & laporan uji
```

---

## 📊 Sumber Data & Label Data Dummy

Procura masih berupa prototype/MVP. **Semua data transaksi di aplikasi demo dan di folder `analytics/` adalah data dummy**, bukan data penjualan nyata Pizza Gaza atau reseller mana pun. Angka di dasbor (omzet, jumlah pesanan, jam ramai) hanya menggambarkan data dummy tersebut.

| Data | Jenis | Sumber / cara pembuatan | Dipakai untuk |
|---|---|---|---|
| `analytics/data/menu_pizza_gaza.json` | Katalog produk (106 produk, 6 kategori) | Katalog produk Pizza Gaza. Disiapkan sebagai dasar menu reseller agar tidak perlu diketik dari nol (belum menjadi fitur impor di aplikasi) | Produk pada dataset sintetis dan pelatihan model rekomendasi |
| `analytics/data/synthetic_dataset.json` | Dummy | `analytics/scripts/generate_synthetic_data.py` (`seed=42`): 2 toko, 300 pesanan, 1.500 event dalam 30 hari s.d. 18 Nov 2026 | Pelatihan dan evaluasi model rekomendasi |
| Database demo (`backend/scripts/seed_realistic_3months.py`) | Dummy | 1 toko contoh ("Reseller Contoh Sleman"), 8 produk contoh, 180 pesanan dan event selama 90 hari mundur dari hari seeder dijalankan (`seed=42`) | Demo etalase, pesanan, dasbor, dan analitik |

**Keterbatasan:**
- Pola jam ramai dan pasangan menu yang sering dibeli bersama dibentuk oleh aturan generator/seeder, bukan perilaku pembeli nyata. Hasil analitik dan skor model tidak boleh dibaca sebagai bukti dampak bisnis.
- Nama, nomor HP, dan alamat pelanggan pada data dummy adalah fiktif.
- Waktu disimpan dalam UTC; jam makan pada data dummy dan seluruh analitik memakai WIB.

Rincian kamus data dan cara pembuatan ada di [`analytics/README.md`](analytics/README.md) dan [`docs/pertanyaan_bisnis.md`](docs/pertanyaan_bisnis.md); hasil evaluasi model ada di [`ai-service/README.md`](ai-service/README.md).

---

## 🚀 Panduan Instalasi & Menjalankan Proyek

### Prasyarat Sistem
- **Python**: Versi 3.12
- **Node.js**: Versi 18 atau lebih baru (disarankan 22 atau lebih baru)
- **Git**

---

### Langkah 1: Kloning Repositori
```bash
git clone https://github.com/re-sync/procure.git
cd procure
```

---

### Langkah 2: Konfigurasi & Jalankan Backend

1. **Buat dan aktifkan lingkungan virtual Python** (dari root repo):
   ```bash
   python -m venv .venv
   source .venv/bin/activate        # macOS / Linux
   # .venv\Scripts\activate         # Windows
   ```

2. **Pasang dependensi backend**:
   ```bash
   pip install -r backend/requirements.txt
   ```

3. **Konfigurasi (opsional untuk lokal)**: tanpa file `.env`, backend memakai SQLite `backend/procura.db` dan pengaturan pengembangan. Bila perlu mengubahnya, salin `backend/.env.example` menjadi `backend/.env`, lalu **ganti `DATABASE_URL`** (isi contohnya alamat PostgreSQL yang belum ada):
   ```ini
   DATABASE_URL=sqlite:///./procura.db
   ```
   Daftar variabel lengkap ada di [`backend/.env.example`](backend/.env.example). Di production, backend menolak start bila `JWT_SECRET` masih nilai bawaan.

4. **Siapkan database dan data demo** (dari folder `backend`):
   ```bash
   cd backend
   alembic upgrade head
   python scripts/seed_realistic_3months.py
   ```

5. **Jalankan server backend** (masih di folder `backend`):
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   API aktif di `http://localhost:8000`, Swagger UI di `http://localhost:8000/docs`.

**Alternatif: dataset sintetis Data Science.** Untuk mengisi database dengan `analytics/data/synthetic_dataset.json`, jalankan `python ../analytics/scripts/seed_database.py` dari folder `backend` (setelah `alembic upgrade head`). Data ini tidak menyediakan akun yang bisa dipakai login, dan bila dijalankan sebelum seeder demo, akun demo tidak akan dibuat. Gunakan database terpisah.

**Opsional: layanan AI.** Tanpa layanan AI, aplikasi tetap berjalan: rekomendasi dan promosi memakai cadangan di backend. Untuk menjalankannya secara lokal, ikuti [`ai-service/README.md`](ai-service/README.md) dengan port 8001 (`uvicorn app.main:app --port 8001`), lalu isi `AI_SERVICE_URL=http://127.0.0.1:8001` di `backend/.env`. `GEMINI_API_KEY` diisi di `ai-service/.env`, bukan di backend. Artefak rekomendasi belum mengenal toko demo lokal (ID-nya dibuat baru setiap seeding), jadi *"Rekomendasi untuk Anda"* baru muncul setelah model dilatih ulang pada database itu (lihat bagian A8.5 di README layanan AI).

---

### Langkah 3: Konfigurasi & Jalankan Frontend

Buka terminal baru dari root repo:

```bash
cd frontend
npm ci
npm run dev
```

Aplikasi aktif di `http://localhost:5173`. Untuk pengembangan lokal tidak perlu file `.env`: permintaan `/api` diteruskan ke backend di port 8000.

---

## 🖥️ Alur Penggunaan Aplikasi

```mermaid
flowchart TD
    subgraph Konsumen ["🛍️ Jalur Konsumen (Guest)"]
        A["Buka Etalase Toko<br/>localhost:5173/reseller-contoh"] --> B["Cari Menu & Lihat Rekomendasi"]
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
        J --> P["Buka Generator Teks Promosi"]
        J --> Q["Buka Analisis Penjualan<br/>(Pasangan Menu & Jadwal Ramai)"]
    end
```

### Akses Cepat Halaman:
- **Etalase Toko Contoh (reseller)**: [http://localhost:5173/reseller-contoh](http://localhost:5173/reseller-contoh)
- **Portal Login Seller**: [http://localhost:5173/seller/login](http://localhost:5173/seller/login)
  - *Akun demo lokal* (dibuat `seed_realistic_3months.py` hanya bila database belum punya toko):
    - **Email**: `seller@pizzagaza.id`
    - **Password**: `password123`
    - Akun ini hanya untuk komputer sendiri; jangan dipakai di server publik.
- **Dasbor Seller**: [http://localhost:5173/seller/dashboard](http://localhost:5173/seller/dashboard)
- **Analisis Penjualan**: [http://localhost:5173/seller/analytics](http://localhost:5173/seller/analytics)
- **Dokumentasi REST API (Swagger UI)**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 🧪 Pengujian Sistem & Verifikasi

### Ringkasan Hasil Pengujian

Dijalankan 19 Desember 2026 pada commit `0b4192a` (`main`).

| Komponen Pengujian | Framework / Runner | Hasil |
| :--- | :--- | :---: |
| **Backend** (termasuk 11 skenario E2E) | `pytest` | 183 lulus |
| **Skenario Validasi E2E** | `pytest` (FastAPI TestClient) | 11 lulus |
| **Frontend** | `node --test` | 74 lulus |
| **Build produksi frontend** | Vite (`npm run build`) | Berhasil |

Tes layanan AI dijelaskan di [`ai-service/README.md`](ai-service/README.md).

### Menjalankan Pengujian Otomatis

Dengan environment Python aktif:

```bash
# Seluruh tes backend
cd backend && python -m pytest -q

# 11 skenario validasi inti Capstone (dari folder backend)
python -m pytest tests/test_e2e_scenarios.py -v
```

```bash
# Tes dan build frontend
cd frontend
npm test
npm run build
```

Laporan uji: [matriks skenario](docs/test_reports/scenario_matrix.md), [uji dasbor seller](docs/test_reports/uji_dasbor_seller.md), dan [uji isolasi dua toko](docs/test_reports/uji_isolasi_dua_toko.md).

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
Repositori ini belum memiliki file `LICENSE`; lisensi akan ditentukan bersama tim.

### Anggota Tim Pengembang (Tim A26-CS051 - Asah 2026)
- **Full Stack Engineer**: Arsitektur Monorepo, Database SQLModel, Autentikasi JWT, REST API, dan Antarmuka React SPA.
- **AI Engineer**: Layanan AI: Rekomendasi Menu (Item-Based Cosine, pembanding TruncatedSVD) dan Generator Teks Promosi Google Gemini.
- **Data Scientist**: Dataset Transaksi Sintetis, Definisi Indikator, Analisis Pola Pesanan, dan Dasbor Analitik.

### Ucapan Terima Kasih & Mitra
- **UMKM Pizza Gaza**: Atas ketersediaan data menu otentik dan studi kasus alur operasional bisnis UMKM.
- **Mentor & Tim Program Asah 2026**: Atas bimbingan teknis dan rubrik evaluasi Capstone Project.

---

<div align="center">
  <b>Dibangun dengan dedikasi untuk memajukan digitalisasi UMKM Indonesia 🇮🇩</b>
</div>

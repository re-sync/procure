# Laporan Hasil Pengujian End-to-End (E2E) & Matriks Skenario Validasi Sistem Procura

**Identitas Proyek:**
- **Kode Tim:** A26-CS051
- **Program:** Capstone Project Asah 2026
- **Mitra UMKM:** Pizza Gaza Yogyakarta
- **Aplikasi:** Procura (Platform Etalase Digital, Rekomendasi Menu Cerdas, dan Manajemen Pesanan Terintegrasi WhatsApp)
- **Tanggal Pengujian:** 18 November 2026
- **Lingkungan Pengujian:** Linux x86_64, Python 3.12.3, Node.js v26.13.0, FastAPI (TestClient In-Memory SQLite), React 18 + Vite

---

## 1. Ringkasan Eksekutif Hasil Pengujian

Seluruh rangkaian pengujian end-to-end yang mencakup **11 Skenario Validasi Inti** sesuai Project Plan Tim A26-CS051 telah dieksekusi secara otomatis dengan tingkat keberhasilan **100% (11 dari 11 skenario LULUS)**. Pengujian ini melengkapi test suite unit dan integrasi yang ada, menghasilkan total **93 pengujian backend** dan **55 pengujian frontend** yang seluruhnya berstatus hijau (*pass*), serta build produksi frontend yang bersih dan optimal.

| Kategori Pengujian | Total Test | Lulus (*Pass*) | Gagal (*Fail*) | Persentase Kelulusan | Waktu Eksekusi |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Skenario E2E (11 Skenario Validasi)** | **11** | **11** | **0** | **100.0%** | **5.86 detik** |
| Backend Integration & Unit Tests | 82 | 82 | 0 | 100.0% | 8.70 detik |
| **Total Backend Test Suite** | **93** | **93** | **0** | **100.0%** | **14.56 detik** |
| **Frontend Unit & Component Tests** | **55** | **55** | **0** | **100.0%** | **201 ms** |
| **Frontend Production Build (Vite)** | **1 build** | **Sukses** | **0** | **100.0%** | **4.66 detik** |

---

## 2. Matriks Pengujian 11 Skenario Validasi Sistem

Berikut adalah rincian matriks pengujian 11 skenario validasi yang diuji pada file `backend/tests/test_e2e_scenarios.py`:

| No | Nama Skenario | Modul Terkait | Prekondisi | Langkah Pengujian | Hasil yang Diharapkan | Status | Waktu Eksekusi |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: |
| **1** | **Auth Seller & Session Protection** (`test_scenario_1_auth_seller`) | `auth`, `security` | Database kosong/bersih, user seller belum terdaftar. | 1. Registrasi akun seller baru.<br>2. Login dengan email & password valid.<br>3. Login dengan password salah.<br>4. Login dengan email tak terdaftar. | - Login valid mengembalikan HTTP 200 dan JWT `access_token`.<br>- Password salah ditolak HTTP 401.<br>- Email tak terdaftar ditolak HTTP 401. | **LULUS** | 0.70s |
| **2** | **Catalog Management & Validation** (`test_scenario_2_catalog_management`) | `products`, `auth` | Seller telah terautentikasi dan memiliki toko aktif. | 1. Tambah produk baru (Rp35.000, stok 20).<br>2. Update harga jadi Rp40.000 & stok jadi 25.<br>3. Coba buat produk dengan harga negatif (-Rp15.000).<br>4. Coba buat produk dengan nama kosong / spasi. | - Tambah produk sukses (HTTP 201).<br>- Update produk sukses (HTTP 200).<br>- Input tidak valid ditolak dengan HTTP 422 Unprocessable Entity. | **LULUS** | 0.28s |
| **3** | **Ordering & Server Price Guard** (`test_scenario_3_ordering_and_server_price_guard`) | `orders`, `products` | Katalog toko memiliki minimal 2 produk aktif dengan stok tercatat. | 1. Pembeli guest checkout 2 produk dengan payload harga yang dimanipulasi.<br>2. Checkout produk dengan kuantitas > stok tersedia.<br>3. Checkout dengan kuantitas <= 0. | - Total harga dihitung murni dari harga database server (HTTP 201).<br>- Kuantitas melebihi stok ditolak HTTP 400.<br>- Kuantitas <= 0 ditolak HTTP 422. | **LULUS** | 0.27s |
| **4** | **Multi-Tenant Data Isolation** (`test_scenario_4_multi_tenant_data_isolation`) | `orders`, `products`, `auth` | Terdapat 2 seller terdaftar: Toko A dan Toko B, masing-masing memiliki produk & pesanan. | 1. Seller Toko A memanggil `GET /api/v1/orders`.<br>2. Seller Toko A mencoba mengubah produk Toko B.<br>3. Seller Toko A mencoba mengubah status pesanan Toko B. | - Toko A hanya melihat pesanannya sendiri, pesanan Toko B tidak bocor.<br>- Akses silang produk/pesanan ditolak dengan HTTP 403 atau 404. | **LULUS** | 0.50s |
| **5** | **Order Status Workflow & Stock Rollback** (`test_scenario_5_order_status_workflow_and_stock_rollback`) | `orders`, `products` | Produk memiliki stok awal 20 unit. | 1. Pesanan 1 checkout (5 unit), seller konfirmasi (`DIKONFIRMASI`), lalu selesaikan (`SELESAI`).<br>2. Pesanan 2 checkout (4 unit), seller menolak (`DITOLAK`). | - Status awal `MENUNGGU_KONFIRMASI` memotong stok 20 -> 15.<br>- Pesanan 2 memotong stok 15 -> 11.<br>- Saat pesanan 2 ditolak (`DITOLAK`), stok otomatis di-rollback kembali ke 15 unit! | **LULUS** | 0.29s |
| **6** | **AI Promotions Catalog Validation** (`test_scenario_6_ai_promotions_catalog_validation`) | `promotions`, `products`, `auth` | Toko A memiliki produk riil di katalog; Toko B memiliki produk terpisah. | 1. Seller Toko A men-generate materi promosi AI untuk produk Toko A.<br>2. Seller Toko A mencoba men-generate promosi untuk toko/produk milik Toko B. | - Teks materi promosi memuat nama produk dan harga katalog riil (HTTP 200).<br>- Upaya pembuatan promosi lintas toko ditolak dengan HTTP 403. | **LULUS** | 0.47s |
| **7** | **Catalog Search & Filtering** (`test_scenario_7_catalog_search_and_filtering`) | `products` | Toko publik memiliki katalog aneka menu (Pizza Tuna, Pizza Pepperoni, Es Jeruk). | 1. Pencarian katalog publik dengan query `Tuna`.<br>2. Pemfilteran katalog berdasarkan kategori `Minuman`.<br>3. Pencarian kata kunci acak yang tidak ada. | - Pencarian mengembalikan produk yang cocok secara parsial/case-insensitive.<br>- Filter kategori hanya menyajikan menu dalam kategori bersangkutan.<br>- Pencarian tanpa hasil mengembalikan array kosong `[]` (HTTP 200). | **LULUS** | 0.27s |
| **8** | **Recommendations: Personal & Fallback** (`test_scenario_8_recommendations_personal_and_fallback`) | `recommendations`, `events`, `orders` | Toko memiliki produk dengan histori transaksi (produk terpopuler) dan graf kesamaan item. | 1. Konsumen baru tanpa riwayat interaksi membuka etalase.<br>2. Konsumen berinteraksi (tambah ke keranjang menu snack).<br>3. Konsumen membeli menu tertentu. | - Konsumen baru menerima `POPULARITY_FALLBACK` (menu terlaris).<br>- Konsumen aktif menerima rekomendasi personal `ITEM_BASED_COSINE`.<br>- Menu yang sudah dibeli secara otomatis di-filter dan tidak direkomendasikan lagi. | **LULUS** | 0.44s |
| **9** | **AI Services Graceful Fallback** (`test_scenario_9_ai_services_graceful_fallback`) | `promotions`, `gemini_client` | Toko dan produk aktif tersedia. | 1. Simulasi kegagalan Gemini LLM (Error 429 Rate Limit/Quota Exceeded).<br>2. Simulasi ketiadaan konfigurasi API key (`GEMINI_API_KEY=""`). | - Sistem tidak mengalami crash (HTTP 500), melainkan mengembalikan HTTP 200 dengan sumber `RULE_BASED_FALLBACK` yang tetap mencantumkan nama dan harga menu riil. | **LULUS** | 0.23s |
| **10** | **Seller Dashboard Metrics Accuracy** (`test_scenario_10_seller_dashboard_metrics_accuracy`) | `analytics`, `orders` | Toko memiliki 3 pesanan: 1 selesai (Rp100.000), 1 dikonfirmasi (Rp50.000), dan 1 ditolak (Rp350.000). | Seller memanggil endpoint ringkasan metrik analitik: `GET /api/v1/analytics/seller/summary`. | - Omzet tercatat tepat Rp100.000 (hanya pesanan selesai; dikonfirmasi Rp50.000 dan ditolak Rp350.000 tidak dihitung).<br>- Total pesanan tercatat 3, penolakan tercatat 33.3%.<br>- Menu terlaris adalah produk dari pesanan valid. | **LULUS** | 0.31s |
| **11** | **Full System Lifecycle End-to-End** (`test_scenario_11_full_lifecycle_e2e`) | Seluruh modul sistem terintegrasi | Seller UMKM Pizza Gaza Yogyakarta terdaftar dengan produk Pizza Spesial Gaza Beef (Rp65.000, stok 20). | Menjalankan seluruh siklus pesanan hulu ke hilir:<br>1. Konsumen buka katalog toko.<br>2. Konsumen kirim event `VIEW`.<br>3. Konsumen kirim event `ADD_TO_CART`.<br>4. Konsumen checkout order 2 unit.<br>5. Konsumen lacak status pesanan.<br>6. Seller login dan melihat pesanan baru.<br>7. Seller konfirmasi pesanan.<br>8. Seller pantau update dashboard analitik.<br>9. Seller menandai pesanan selesai. | - Seluruh tahapan berjalan mulus tanpa hambatan.<br>- Stok terpotong dari 20 menjadi 18.<br>- URL redirect WhatsApp terformat standar internasional (`https://wa.me/6281234567800`).<br>- Status pesanan terupdate `DIKONFIRMASI`.<br>- Pesanan langsung tercatat di dashboard; omzet Rp130.000 tercatat setelah pesanan ditandai selesai. | **LULUS** | 0.52s |

---

## 3. Catatan Kepatuhan Rubrik Capstone Asah 2026

Berdasarkan implementasi dan hasil eksekusi pengujian di atas, Procura memenuhi seluruh kriteria kelulusan teknis Capstone:

1. **Integritas Transaksi & Keamanan Data (Security & Server-side Pricing):**
   - Perhitungan total transaksi dilakukan 100% pada layer backend untuk mencegah manipulasi harga di sisi browser/client (*Client Price Tampering Guard*).
   - Validasi stok bersifat atomik dengan mekanisme rollback otomatis (*Stock Restoration*) jika pesanan dibatalkan/ditolak oleh seller.
   - Isolasi data multi-tenant dijamin pada tingkat ORM query (`store_id` enforcement) sehingga seller tidak dapat mengakses data toko lain.

2. **Ketahanan Arsitektur AI & Graceful Degradation:**
   - Modul promosi cerdas Gemini dan sistem rekomendasi memiliki *Dual-Tier Fallback Mechanism*. Jika API pihak ketiga mengalami gangguan kuota (*Rate Limit 429*) atau jaringan, sistem secara otomatis beralih ke *Rule-Based Heuristic* dan *Popularity-Based Matrix*, menjamin etalase UMKM selalu dapat diakses 24/7 tanpa downtime.

3. **Inovasi UX & Aksesibilitas UMKM:**
   - Integrasi langsung dengan protokol WhatsApp Click-to-Chat mempermudah komunikasi instan antara konsumen dan pemilik UMKM tanpa mengharuskan konsumen menginstal aplikasi baru atau melalui registrasi yang rumit (*Guest Checkout Flow*).
   - Metrik dashboard memberikan *Actionable Business Insight* yang akurat dan transparan (mengecualikan transaksi gagal/batal) untuk mendukung keputusan bisnis UMKM.

---

## 4. Rencana Serah Terima (Handover & Deployment)

1. **Backend Service:**
   - Docker containerization siap di-deploy ke platform cloud (Google Cloud Run / Railway / VPS).
   - Database schema terisolasi rapi dengan migrasi otomatis SQLModel.
2. **Frontend Service:**
   - Single Page Application (SPA) siap di-hosting via Vercel atau Netlify dengan konfigurasi rewrite API proxy ke backend server.
3. **Model & Data Artefak:**
   - Script retraining rekomendasi (`train_recommender.py`) dan seeder database sintetis teruji dan terdokumentasi penuh.

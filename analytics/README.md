# Modul Data Science & Analitik Procura

Dokumentasi pipeline analitik, evaluasi model rekomendasi produk, dan analisis keranjang belanja UMKM.

## Ringkasan Evaluasi Model Rekomendasi (Holdout Evaluation)

Metodologi evaluasi menggunakan skema **Holdout Evaluation** tanpa kebocoran data (*no data leakage*):
- Item pembelian terakhir per sesi/pelanggan diisolasi sebagai ground truth (*target*).
- Konteks historis hanya memanfaatkan interaksi sebelumnya (*view*, *add-to-cart*, dan item sebelum holdout).
- Evaluasi dilakukan secara ketat dengan isolasi per toko (*store-level candidate isolation*).

### Hasil Metrik Presisi & Hit Rate

| Model Rekomendasi | Precision@2 | Precision@4 | Hit Rate (@4) | Keterangan |
| :--- | :---: | :---: | :---: | :--- |
| **Baseline Popularitas** | 2.50% | 2.67% | 10.67% | Fallback jika belum ada interaksi pengguna |
| **Collaborative TruncatedSVD** | 12.33% | 8.17% | 32.67% | Menangkap sinyal kolaboratif preferensi laten |
| **Item-Based Cosine Similarity** | **22.50%** | **14.83%** | **59.33%** | **Model Terbaik**: Presisi tertinggi berbasis profil produk & co-interest |

*Dievaluasi pada 300 sesi transaksi pelanggan.*

## Fitur Analitik Lanjutan (Deep-Dive)

1. **Market Basket Co-occurrence**: Menemukan pasangan item menu yang paling sering dibeli bersamaan untuk rekomendasi paket *bundling* / combo hemat UMKM.
2. **Heatmap Aktivitas Transaksi**: Visualisasi pola waktu pesanan (Hari x Jam) untuk optimalisasi persiapan stok dan jam operasional seller.
3. **Model Benchmark Dashboard**: Visualisasi langsung perbandingan metrik AI di Portal Seller React.

---

## Sumber Data, Label Data Dummy & Keterbatasan

| Dataset / Skrip | Jenis & Label Data | Sumber / Cara Pembuatan | Keterbatasan Penggunaan |
| :--- | :--- | :--- | :--- |
| `analytics/data/menu_pizza_gaza.json` | **Data Primer (Katalog UMKM)** | Katalog menu otentik UMKM Pizza Gaza (nama, kategori, harga, profil rasa, bahan utama). | Hanya mencakup metadata katalog; belum berisi riwayat transaksi riil. |
| `analytics/data/synthetic_dataset.json` (`generate_synthetic_data.py`) | **Data Dummy / Sintetis** | Dihasilkan secara terprogram dengan distribusi bobot jam makan siang (12–14) & malam (18–21) sebanyak 300 sesi transaksi. | Pola ko-okurensi & preferensi pelanggan disimulasikan; tidak merepresentasikan faktor musiman jangka panjang atau promo eksternal. |
| `backend/scripts/seed_realistic_3months.py` | **Data Dummy Simulasi (3 Bulan)** | Mengisi data transaksi 90 hari, log event (`VIEW`, `ADD_TO_CART`), dan variasi jam ramai ke database lokal untuk demo dasbor. | Ditujukan untuk simulasi UI & pengujian analitik; bukan catatan penjualan historis asli UMKM. |

---

## Pengaruh Feature Engineering & Keterbatasan Model

- **Feature Engineering (`train_models.py`)**:
  - **Textual Content (TF-IDF)**: Menggabungkan `name`, `category`, `taste_profile`, dan `main_ingredients` untuk menangkap kemiripan profil rasa dan bahan antar menu.
  - **Weighted Interaction Matrix (`M x N`)**: Memberi bobot bertingkat pada sinyal perilaku pengguna (`VIEW = 1.0`, `ADD_TO_CART = 3.0`, `PURCHASE = 5.0`) sebelum dihitung kemiripannya.
  - **Dampak Terukur**: Kombinasi fitur konten + bobot interaksi pada **Item-Based Cosine Similarity** menaikkan **Hit Rate (@4) menjadi 59.33%** (vs **32.67%** pada `TruncatedSVD` dan **10.67%** pada `Baseline Popularitas`).
- **Keterbatasan Model**:
  - *Cold-Start*: Sesi baru tanpa riwayat interaksi otomatis jatuh ke **Baseline Popularitas** per toko.
  - *Evaluasi Sintetis*: Metrik dievaluasi pada 300 sesi holdout sintetis, sehingga perlu kalibrasi ulang (*retrain*) saat data transaksi produksi sudah terkumpul.

---

## Kamus Data (Data Dictionary)

### 1. Tabel `products` (Metadata Menu & Input Gen AI)
| Kolom | Tipe Data | Keterangan | Contoh Nilai |
| :--- | :--- | :--- | :--- |
| `id` | `string (UUID)` | Primary key produk | `"a1b2c3d4-..."` |
| `store_id` | `string (UUID)` | Foreign key ke `stores.id` (isolasi tenant) | `"store-uuid"` |
| `name` | `string (max 128)` | Nama menu | `"Pizza Meat Lovers"` |
| `category` | `string (max 64)` | Kategori menu | `"Pizza"`, `"Minuman"` |
| `price` | `integer` | Harga satuan dalam Rupiah | `55000` |
| `stock` | `integer` | Sisa stok tersedia | `15` |
| `taste_profile` | `string \| null` | Profil rasa untuk TF-IDF & Gen AI | `"Gurih Daging Asap"` |
| `main_ingredients` | `string \| null` | Bahan utama untuk TF-IDF & Gen AI | `"Sosis, daging sapi, keju"` |
| `description` | `string \| null` | Deskripsi menu di etalase | `"Pizza topping daging..."` |
| `is_active` | `boolean` | Status tampil di etalase (`true`/`false`) | `true` |

### 2. Tabel `orders` & `order_items` (Data Transaksi)
| Tabel | Kolom | Tipe Data | Keterangan | Contoh Nilai |
| :--- | :--- | :--- | :--- | :--- |
| `orders` | `id` | `string (UUID)` | Primary key pesanan | `"ord-uuid"` |
| `orders` | `store_id` | `string (UUID)` | Foreign key toko | `"store-uuid"` |
| `orders` | `sesi_id` | `string (max 128)` | UUID sesi browser untuk evaluasi & rekomendasi | `"sess-123"` |
| `orders` | `total_amount` | `integer` | Total belanja terhitung server (Rupiah) | `110000` |
| `orders` | `status` | `OrderStatus` | `MENUNGGU_KONFIRMASI`, `DIKONFIRMASI`, `SELESAI`, `DITOLAK` | `"SELESAI"` |
| `orders` | `created_at` | `datetime (UTC)` | Waktu transaksi dibuat (dasar heatmap & tren) | `"2026-11-20T12:30:00Z"` |
| `order_items` | `order_id` | `string (UUID)` | Foreign key ke `orders.id` | `"ord-uuid"` |
| `order_items` | `product_id` | `string (UUID)` | Foreign key ke `products.id` | `"prod-uuid"` |
| `order_items` | `product_name` | `string (max 128)` | Snapshot nama menu saat transaksi | `"Pizza Meat Lovers"` |
| `order_items` | `price_at_purchase` | `integer` | Snapshot harga saat transaksi (Rupiah) | `55000` |
| `order_items` | `quantity` | `integer` | Jumlah porsi yang dipesan | `2` |
| `order_items` | `subtotal` | `integer` | `price_at_purchase * quantity` | `110000` |

### 3. Tabel `event_interaksi` & `promotions`
| Tabel | Kolom | Tipe Data | Keterangan | Contoh Nilai |
| :--- | :--- | :--- | :--- | :--- |
| `event_interaksi` | `store_id` | `string (UUID)` | Foreign key toko | `"store-uuid"` |
| `event_interaksi` | `product_id` | `string (UUID)` | Foreign key produk yang diinteraksi | `"prod-uuid"` |
| `event_interaksi` | `sesi_id` | `string (max 128)` | UUID sesi pengunjung anonim | `"sess-123"` |
| `event_interaksi` | `jenis` | `EventType` | Jenis interaksi (`VIEW` atau `ADD_TO_CART`) | `"ADD_TO_CART"` |
| `event_interaksi` | `created_at` | `datetime (UTC)` | Timestamp kejadian interaksi | `"2026-11-20T12:25:00Z"` |
| `promotions` | `channel` | `PromoChannel` | Kanal target (`WHATSAPP` atau `INSTAGRAM`) | `"WHATSAPP"` |
| `promotions` | `generated_text` | `string` | Teks materi promosi hasil Gemini / rule-based fallback | `"Promo spesial..."` |

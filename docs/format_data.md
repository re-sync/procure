# Format Data Pesanan dan Interaksi: Procura (Tim A26-CS051)

Versi 1.2, Desember 2026. Penyusun: Arthur Pendragon (Data Science).

Dokumen ini mencatat format data yang dipakai di kode. Sumber acuannya `backend/app/models/entities.py`, `backend/app/models/enums.py`, dan `analytics/data/synthetic_dataset.json`. Bila kode dan dokumen ini berbeda, kode yang berlaku.

Seluruh data pada dataset adalah data dummy/sintetis, bukan data operasional nyata Pizza Gaza.

## 1. Aturan umum
| Aspek | Format |
|---|---|
| ID | String UUID (maksimum 64 karakter); `sesi_id` maksimum 128 karakter |
| Waktu | `created_at` disimpan dalam ISO 8601 UTC, contoh `2026-10-19T00:54:38+00:00` (= 07.54 WIB). Analitik menghitung jam, hari, dan tanggal dalam WIB |
| Uang | Integer Rupiah tanpa desimal (`price`, `total_amount`, `price_at_purchase`, `subtotal`) |
| Isolasi toko | Setiap tabel transaksi punya `store_id`; semua query harus difilter per toko |
| Pengunjung tanpa login | Diidentifikasi `sesi_id` (UUID sesi browser), tanpa tabel pelanggan |

## 2. Tabel dan kolom
Tabel `users`, `stores`, dan `promotions` tidak diuraikan di sini karena tidak dipakai analisis. Kolomnya ada di `entities.py`.

### `products`
| Kolom | Tipe | Catatan |
|---|---|---|
| `id`, `store_id` | string | `store_id` merujuk `stores.id` |
| `name` | string (maks. 128) | |
| `description` | teks, boleh kosong | Bahan teks promosi |
| `price` | integer | Rupiah |
| `stock` | integer | Data dummy, bukan stok produksi |
| `category` | string (maks. 64) | Nilai pada dataset: `Pizza`, `Pasta`, `Frozen Food`, `Beverages`, `Calzone`, `Sides` |
| `taste_profile`, `main_ingredients` | teks, boleh kosong | Fitur konten untuk model rekomendasi |
| `image_url` | teks, boleh kosong | |
| `is_active` | boolean | Hanya produk aktif tampil di etalase |
| `created_at` | datetime | |

### `orders`
| Kolom | Tipe | Catatan |
|---|---|---|
| `id`, `store_id` | string | |
| `sesi_id` | string | Menghubungkan pesanan dengan event pengunjung yang sama |
| `customer_name`, `customer_phone`, `customer_address` | string | Data dummy. Tidak dipakai di analisis |
| `total_amount` | integer | Dihitung server |
| `status` | enum | `MENUNGGU_KONFIRMASI`, `DIKONFIRMASI`, `DITOLAK`, `SELESAI` |
| `notes` | teks, boleh kosong | |
| `created_at` | datetime | Dasar tren dan blok waktu |

### `order_items`
| Kolom | Tipe | Catatan |
|---|---|---|
| `id`, `order_id`, `product_id` | string | |
| `product_name` | string | Snapshot nama saat transaksi |
| `price_at_purchase` | integer | Snapshot harga saat transaksi |
| `quantity` | integer | ≥ 1 |
| `subtotal` | integer | `price_at_purchase * quantity` |

### `event_interaksi`
Pada dataset JSON, daftar ini berkunci `events`.
| Kolom | Tipe | Catatan |
|---|---|---|
| `id`, `store_id`, `product_id` | string | |
| `sesi_id` | string | Kunci penghubung ke `orders.sesi_id` |
| `jenis` | enum | `VIEW` atau `ADD_TO_CART` |
| `created_at` | datetime | |

Pembelian tidak dicatat sebagai event. Sinyal beli diambil dari `orders` dan `order_items`.

## 3. Aturan integritas yang diperiksa pada dataset
Dihitung dari `synthetic_dataset.json` pada 24 Nov 2026:
- Nama kolom di JSON sama dengan kolom tabel di database untuk keempat tabel di atas. Pengecualian ada di tabel `stores`: enam kolom opsional pengaturan toko (`tagline`, `description`, `theme`, `promo`, `instagram`, `categories`) ditambahkan ke database setelah dataset dibuat, jadi tidak ada di JSON. Kolom itu tidak dipakai di analisis (lihat `docs/laporan_analisis.md` bagian 4.2).
- Setiap pesanan punya minimal satu item (0 pesanan tanpa item).
- `total_amount` sama dengan jumlah `subtotal` item (0 selisih dari 300 pesanan).
- Nilai `status`, `jenis`, dan `category` hanya yang tercantum di atas.

## 4. Format yang dipakai lintas jalur
### Full Stack
- Pencatatan event lewat `POST /api/v1/events`, isi: `store_id`, `product_id`, `jenis`, dan `sesi_id` (opsional bila dikirim lewat header `X-Session-ID`).
- Checkout lewat `POST /api/v1/orders/checkout`, isi: `store_id`, data pemesan, `items` (`product_id`, `quantity`), dan `sesi_id` (opsional). `sesi_id` perlu dikirim agar evaluasi rekomendasi dapat menghubungkan pesanan dengan event.

### AI Engineer
- Pelatihan model membaca `products`, `event_interaksi`, `orders`, dan `order_items`. Bobot sinyal menurut `analytics/README.md`: `VIEW` = 1, `ADD_TO_CART` = 3, pembelian = 5.
- Rekomendasi lewat `GET /api/v1/recommendations/{store_id}` dengan `k`, `sesi_id` (atau header `X-Session-ID`), dan `strategy` (opsional). Respons memuat `strategy_used` (`ITEM_BASED_COSINE`, `TRUNCATED_SVD`, atau `POPULARITY_FALLBACK`) dan daftar produk berskor.

### Data Science (keluaran untuk tim lain)
Endpoint analitik memerlukan login seller dan hanya mengembalikan data toko seller itu. Parameter `days` (1 sampai 365) memfilter periode terakhir; ringkasan juga menerima `category`.
| Endpoint | Isi respons |
|---|---|
| `GET /api/v1/analytics/seller/summary` | `total_revenue`, `total_orders`, `pending_orders`, `completed_orders`, `rejection_rate`, `top_selling_product`, `sales_trend_7d`, `busy_hours_distribution`, `actionable_insight`, `period_comparison`, `low_performing_products`, `available_categories`, `status_counts`, `top_products`, `week_trend`, `first_order_date`, `last_order_date` |
| `GET /api/v1/analytics/seller/deep-dive` | `heatmap` (hari x blok waktu), `basket_cooccurrence` (pasangan produk beserta `pair_count` dan `meets_combo_threshold`), `recommendation_metrics` (`model_name`, `precision_at_2`, `precision_at_4`, `hit_rate`, `n_sesi_uji` opsional; dibaca dari `analytics/data/evaluation_temporal.json`; file itu tidak ada di repo, jadi daftarnya selalu kosong) |

Arti setiap field, parameter, dan cara pakainya ada di `docs/serah_terima_analitik.md`.

## 5. Cara memakai dataset
1. Dataset ada di `analytics/data/synthetic_dataset.json` (kunci: `users`, `stores`, `products`, `orders`, `order_items`, `events`).
2. Memuat ke database: `python analytics/scripts/seed_database.py --file analytics/data/synthetic_dataset.json`. Tanpa `--file`, skrip membangkitkan dataset baru dengan seed 42 (300 pesanan, 1.500 event) dan tidak membaca file JSON.
3. Melatih model: `python analytics/scripts/train_models.py`.
4. Mengevaluasi model: pakai skrip tim AI di folder `ai-service` (`run_eval.py` untuk dataset ini, `run_eval_db.py` untuk toko demo); cara menjalankan dan hasilnya ada di `ai-service/README.md`. Jangan memakai `analytics/scripts/evaluate_precision.py`: skornya tidak valid karena data uji ikut dipakai melatih (penjelasan di `analytics/README.md`).

## 6. Catatan penggunaan
- Nilai enum kanal promosi mengikuti `enums.py`: `WHATSAPP_STATUS` dan `INSTAGRAM_CAPTION`.
- `total_revenue` pada `SellerSummaryResponse` adalah omzet pesanan SELESAI (`service.py`); jumlah pesanan dan pola permintaan tetap memakai pesanan yang bukan DITOLAK. Definisi indikator lengkap ada di `docs/pertanyaan_bisnis.md`, bagian 4.

# Modul Data Science & Analitik Procura

Dokumentasi pipeline analitik, evaluasi model rekomendasi produk, dan analisis keranjang belanja UMKM.

## Masalah

Pizza Gaza adalah UMKM kuliner dengan lebih dari 100 jenis produk (pizza dan frozen food). Seperti seller kecil pada umumnya, penjualannya masih mengandalkan WhatsApp dan pencatatan manual untuk menghindari potongan biaya marketplace, sehingga katalog sulit ditampilkan secara lengkap (sumber: Project Plan tim A26-CS051).

Katalog yang besar menyulitkan konsumen menemukan produk yang relevan. Fitur rekomendasi dibuat agar konsumen menemukan produk lain yang mungkin cocok, sehingga seller berpeluang menjual lebih banyak produk per pesanan. Tiga pendekatan dibandingkan dengan metrik yang sama: popularitas (baseline), item-based cosine similarity, dan TruncatedSVD.

## Skema Evaluasi

Skrip: `analytics/scripts/evaluate_precision.py`. Evaluasi memakai `synthetic_dataset.json` (atau database dengan `--use-db`) dan artefak model dari `train_models.py`.

**Unit evaluasi.** Satu pesanan (yang memiliki `sesi_id` dan item) menjadi satu sesi uji.

**Target dan konteks.**
- Target: item terakhir dalam daftar item pesanan. Urutan ini adalah urutan penyimpanan item, bukan urutan waktu.
- Konteks: item pesanan sebelum target ditambah seluruh event (VIEW, ADD_TO_CART) pada sesi yang sama.
- Kandidat: produk dari toko yang sama (*store-level candidate isolation*), kecuali item sebelum target pada pesanan itu.

**Metrik.** Setiap model menghasilkan 4 rekomendasi teratas.
- Hit Rate@4 = jumlah sesi dengan target ada di 4 teratas / jumlah sesi.
- Precision@k = jumlah hit@k / (jumlah sesi × k), untuk k = 2 dan 4.
- Karena tiap sesi hanya punya satu target, Precision@4 = Hit Rate@4 / 4 dan nilai maksimalnya 0,25 (Precision@2 maksimal 0,5). Bandingkan antar model, bukan terhadap angka 1.

**Model yang dibandingkan.**
- Baseline popularitas: produk toko dengan total `quantity` pembelian terbanyak, dihitung dari item non-target seluruh pesanan.
- Item-based cosine similarity: produk dengan bobot konteks tertinggi (VIEW = 1, ADD_TO_CART = 3, item sebelumnya = 5) dipakai sebagai acuan, lalu kandidat diurutkan menurut kemiripan cosine dengan produk itu.
- TruncatedSVD: vektor sesi dibentuk dengan bobot yang sama, diproyeksikan lewat model SVD, lalu kandidat diurutkan menurut skor rekonstruksi.
- Jika sesi tidak punya konteks, model 1 dan 2 memakai ranking popularitas.

### Keterbatasan skema evaluasi (diaudit dari kode)

1. **Bukan split waktu.** Target dipilih dari urutan item dalam pesanan. Tidak ada pemisahan data latih dan uji berdasarkan waktu.
2. **Model dilatih pada data uji.** Artefak `.joblib` dilatih pada seluruh pesanan dan event, termasuk pembelian target. Evaluasi tidak melatih ulang tanpa item uji.
3. **Event sesi tidak difilter berdasarkan waktu** dan memuat produk target. Pada dataset ini, 225 dari 300 sesi uji (75%, yaitu seluruh sesi yang memiliki event) memuat VIEW atau ADD_TO_CART untuk produk target (dihitung dengan skrip pemeriksaan sementara).
4. **Sampel kecil** (sekitar 300 sesi, tanpa interval kepercayaan) dan data sintetis dengan pemilihan produk acak.
5. **Konteks terbatas pada sebagian sesi.** Sebanyak 107 dari 300 sesi hanya berisi satu item (tanpa item sebelumnya), dan 29 sesi tidak memiliki konteks sama sekali sehingga memakai ranking popularitas.

Karena poin 2 dan 3, **skor yang tercatat belum valid untuk membandingkan model.** Skor akan dihitung ulang setelah skema diperbaiki. [ISI: tabel hasil setelah perbaikan.]

### Hasil Metrik Presisi & Hit Rate

> **Peringatan:** angka di bawah dihasilkan oleh skema evaluasi yang masih memiliki kebocoran data (lihat "Keterbatasan skema evaluasi") dan belum valid untuk membandingkan model. Label "Model Terbaik" bersifat sementara dan akan ditinjau ulang setelah evaluasi diperbaiki.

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

Seluruh data pada tahap ini adalah **data sintetis (dummy)**. Belum ada data transaksi nyata dari Pizza Gaza.

| Dataset / Skrip | Jenis & Label Data | Sumber / Cara Pembuatan | Keterbatasan Penggunaan |
| :--- | :--- | :--- | :--- |
| `analytics/data/menu_pizza_gaza.json` | **Data Primer (Katalog UMKM)** | Katalog menu UMKM Pizza Gaza (nama, kategori, harga, profil rasa, bahan utama), 106 produk. | Hanya mencakup metadata katalog; belum berisi riwayat transaksi riil. |
| `analytics/data/synthetic_dataset.json` (`generate_synthetic_data.py`) | **Data Dummy / Sintetis** | Dihasilkan secara terprogram dengan distribusi bobot jam makan siang (12–14) & malam (18–21) sebanyak 300 pesanan. | Produk dalam pesanan dipilih acak seragam; tidak ada pola preferensi atau ko-okurensi yang sengaja dibuat. Tidak merepresentasikan faktor musiman jangka panjang atau promo eksternal. |
| `backend/scripts/seed_realistic_3months.py` | **Data Dummy Simulasi (3 Bulan)** | Mengisi data transaksi 90 hari, log event (`VIEW`, `ADD_TO_CART`), dan variasi jam ramai ke database lokal untuk demo dasbor. | Ditujukan untuk simulasi UI & pengujian analitik; bukan catatan penjualan historis asli UMKM. |

**Pembuat data.** `analytics/scripts/generate_synthetic_data.py` (fungsi `generate_dataset()`). Skrip ini dan `analytics/scripts/seed_database.py` memakai `seed=42`, 300 pesanan, dan 1.500 event secara default. Seed hanya mengunci pilihan acak (produk, waktu, jumlah). ID pesanan, item, dan sesi memakai `uuid4()` tanpa seed, sehingga ID berbeda di setiap pembuatan data. Tanggal acuan data adalah 18 November 2026, dengan pesanan tersebar acak dalam 30 hari sebelumnya.

**Isi dataset** (hasil seeding ke database lokal): 2 user, 2 toko, 121 produk, 300 pesanan, 585 item pesanan, 1.500 event.

| Komponen | Sumber |
|---|---|
| Produk Pizza Gaza (106) | `analytics/data/menu_pizza_gaza.json`, enam kategori: Pizza, Calzone, Frozen Food, Pasta, Sides, Beverages |
| Produk Dapur Frozen Mitra (15) | ditulis langsung di dalam skrip (`DAPUR_FROZEN_MENU`), semuanya Frozen Food |
| Pesanan | sekitar 80% ke Pizza Gaza dan 20% ke Dapur Frozen Mitra; tiap pesanan berisi 1 sampai 3 produk |
| Event | VIEW dan ADD_TO_CART, target rasio sekitar 4 VIEW : 1 ADD_TO_CART |

Setiap produk memiliki nama, kategori, harga, profil rasa (`taste_profile`), bahan utama (`main_ingredients`), dan deskripsi.

**Cara data dibuat:**

- Produk dalam satu pesanan dipilih **acak seragam** dari produk toko tersebut (`rng.sample`). Tidak ada produk yang sengaja dibuat lebih laris dan tidak ada pasangan produk yang sengaja sering dibeli bersama.
- Event dibuat hanya untuk 75% pesanan pertama dalam loop pembuatan: beberapa VIEW produk lain (dipilih acak), VIEW produk yang dibeli, lalu ADD_TO_CART, semuanya sebelum waktu pesanan.
- Jika event kurang dari target, skrip menambah sesi penelusuran mandiri tanpa pesanan. Jika berlebih, event dipangkas.
- Jam pesanan mengikuti bobot jam sibuk (puncak sekitar pukul 12-14 dan 18-21). Pola ini berguna untuk analitik jam ramai, bukan untuk rekomendasi.

### Keterbatasan data

1. **Sintetis dan kecil.** Hasil model tidak mencerminkan perilaku pembeli nyata dan tidak boleh dibaca sebagai performa di produksi.
2. **Pemilihan produk acak.** Riwayat pembelian hampir tidak memuat pola preferensi yang bisa dipelajari, sehingga skor rendah dan selisih kecil antar model dapat berarti noise. Model yang memakai teks produk bisa mendapat sinyal dari teks menu, bukan dari riwayat beli.
3. **Tidak ada identitas pengguna lintas pesanan.** Setiap pesanan mendapat `sesi_id` baru, dan nama serta telepon pelanggan diacak per pesanan. Tidak ada riwayat berurutan milik satu pengguna.
4. **Produk selalu lengkap dan aktif.** Kasus data tidak lengkap atau produk nonaktif tidak muncul dari data ini dan harus diuji terpisah.
5. **Event produk yang dibeli dibuat sebelum pembelian.** Setiap sesi berpesanan memiliki VIEW dan ADD_TO_CART untuk produk yang kemudian dibeli, sehingga produk target mudah ditebak dari konteks sesi.
6. **Dua toko dalam satu dataset** dengan jumlah produk (106 dan 15) dan proporsi pesanan (80:20) berbeda, yang dapat memengaruhi hasil.

---

## Preprocessing & Keterbatasan Model

### Preprocessing

Skrip: `analytics/scripts/train_models.py`.

1. **Sumber data latih.** Memakai `analytics/data/synthetic_dataset.json` bila file ada; selain itu atau dengan `--use-db`, data dibaca dari database.
2. **Matriks sesi-produk (R).** Satu baris adalah satu `sesi_id` (gabungan sesi dari event dan pesanan). Karena `sesi_id` baru per pesanan, satu baris setara satu sesi atau pesanan, bukan satu pelanggan. Bobot sinyal dijumlahkan: VIEW = 1, ADD_TO_CART = 3, pembelian = 5 per baris item pesanan (`quantity` tidak dikalikan). Semua status pesanan dihitung, termasuk `DITOLAK` dan `MENUNGGU_KONFIRMASI`.
3. **Teks produk.** `category`, `taste_profile`, `main_ingredients`, `name`, dan `description` digabung menjadi satu teks; nilai kosong diganti string kosong. Teks diubah menjadi vektor TF-IDF (`TfidfVectorizer`, token = kata, tanpa stopword).
4. **Model 1 (item-based cosine similarity).** Vektor TF-IDF dan profil interaksi item (transpos R) masing-masing dinormalisasi lalu digabung (`hstack`). Cosine similarity antar produk dihitung dari gabungan itu dan disimpan sebagai matriks produk x produk (`cosine_similarity.joblib`). Jadi Model 1 memakai teks produk sekaligus pola interaksi.
5. **Model 2 (TruncatedSVD).** Dilatih pada R tanpa normalisasi, `n_components=8` secara default (dibatasi oleh ukuran matriks), `random_state=42`, disimpan di `svd_model.joblib`.
6. **Baseline popularitas** tidak dibuat di skrip pelatihan ini; ia dihitung di skrip evaluasi.
7. **Tanpa pemisahan data.** Skrip pelatihan memakai seluruh event dan pesanan, dan skrip evaluasi tidak melatih ulang tanpa item uji (lihat "Keterbatasan skema evaluasi").
8. **Filter produk.** Semua produk ikut dilatih, termasuk yang nonaktif. Penyaringan produk nonaktif, stok habis, dan produk yang sudah dibeli harus terjadi saat inferensi (belum diaudit).

### Keterbatasan Model

- *Cold-Start*: Sesi baru tanpa riwayat interaksi otomatis jatuh ke **Baseline Popularitas** per toko. (Perilaku ini terverifikasi di skrip evaluasi; modul inferensi backend belum diaudit.)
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
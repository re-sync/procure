# Modul Data Science & Analitik Procura

Dokumentasi pipeline analitik, evaluasi model rekomendasi produk, dan analisis keranjang belanja UMKM.

## Masalah

Pizza Gaza adalah UMKM kuliner dengan lebih dari 100 jenis produk (pizza dan frozen food). Seperti seller kecil pada umumnya, penjualannya masih mengandalkan WhatsApp dan pencatatan manual untuk menghindari potongan biaya marketplace, sehingga katalog sulit ditampilkan secara lengkap (sumber: Project Plan tim A26-CS051).

Katalog yang besar menyulitkan konsumen menemukan produk yang relevan. Fitur rekomendasi dibuat agar konsumen menemukan produk lain yang mungkin cocok, sehingga seller berpeluang menjual lebih banyak produk per pesanan. Tiga pendekatan dibandingkan dengan metrik yang sama: popularitas (baseline), item-based cosine similarity, dan TruncatedSVD.

## Skema Evaluasi

Skrip: `analytics/scripts/evaluate_temporal.py` (`python analytics\scripts\evaluate_temporal.py`). Skrip ini membaca `synthetic_dataset.json` (atau database dengan `--use-db`), tidak menimpa artefak model di `backend/app/artifacts`, dan tidak menulis README.

**Pembagian data (berdasarkan waktu).** Pesanan diurutkan menurut `created_at`. Sebanyak 80% terlama (240 pesanan) menjadi data latih dan 20% terbaru (60 pesanan) menjadi data uji (`--test-ratio`). Batas waktunya adalah `created_at` pesanan uji tertua (2026-11-12 18:29:21 pada dataset ini). Event milik sesi uji dan event setelah batas waktu tidak dipakai melatih.

**Pelatihan ulang tanpa data uji.** Model 1 dan Model 2 dilatih ulang di memori dari data latih saja dengan fungsi yang sama dengan `train_models.py`, sehingga pembobotan identik. Baseline popularitas juga dihitung dari data latih saja. Artefak di `backend/app/artifacts` tetap dilatih pada seluruh data untuk dipakai aplikasi, dan tidak diubah oleh evaluasi ini.

**Target dan konteks tiap sesi uji.**
- Target: item terakhir dalam daftar item pesanan. Urutan ini adalah urutan penyimpanan, bukan urutan waktu.
- Konteks: item lain pada pesanan yang sama (bobot 5) dan event sesi itu sebelum waktu pesanan (VIEW = 1, ADD_TO_CART = 3). **Event produk target dibuang dari konteks.**
- Kandidat: produk aktif dari toko yang sama, kecuali item lain pada pesanan itu dan produk yang sudah ada di keranjang (ADD_TO_CART) pada sesi itu.

**Metrik.** Setiap model menghasilkan 4 rekomendasi teratas.
- Hit Rate@4 = jumlah sesi dengan target ada di 4 teratas / jumlah sesi uji.
- Precision@k = jumlah hit@k / (jumlah sesi uji × k), untuk k = 2 dan 4.
- Karena tiap sesi hanya punya satu target, Precision@4 = Hit Rate@4 / 4 dan nilai maksimalnya 0,25 (Precision@2 maksimal 0,5). Bandingkan antar model, bukan terhadap angka 1.

**Model yang dibandingkan.**
- Acak: 4 kandidat dipilih acak (`random.Random(42)`), sebagai pembanding peluang.
- Baseline popularitas: kandidat diurutkan menurut total `quantity` pembelian pada data latih. Produk dengan skor sama mengikuti urutan katalog.
- Item-based cosine similarity: produk dengan bobot konteks tertinggi dipakai sebagai acuan, lalu kandidat diurutkan menurut kemiripan cosine dengan produk itu.
- TruncatedSVD: vektor sesi dibentuk dengan bobot yang sama, diproyeksikan lewat model SVD, lalu kandidat diurutkan menurut skor rekonstruksi.
- Sesi tanpa konteks sama sekali memakai ranking popularitas pada model cosine dan SVD.

### Hasil Metrik Presisi & Hit Rate

| Model Rekomendasi | Precision@2 | Precision@4 | Hit Rate (@4) | Hit / sesi uji |
| :--- | :---: | :---: | :---: | :---: |
| Acak (pembanding peluang) | 0.83% | 0.83% | 3.33% | 2 / 60 |
| Baseline Popularitas | 3.33% | 3.33% | 13.33% | 8 / 60 |
| Item-Based Cosine Similarity | 0.83% | 1.67% | 6.67% | 4 / 60 |
| Collaborative TruncatedSVD | 1.67% | 2.50% | 10.00% | 6 / 60 |

**Cara membaca.** Sampelnya hanya 60 sesi uji pada data sintetis dengan pemilihan produk acak. Selisih 2 sampai 6 hit antar model dapat berasal dari kebetulan, sehingga **tidak ada model yang dapat dinyatakan lebih baik dari yang lain**. Baseline popularitas memiliki skor tertinggi pada pengukuran ini, tetapi selisihnya tidak bermakna. Sebagai gambaran, peluang acak kira-kira 9% (perkiraan kasar dari proporsi pesanan 80:20 dan jumlah produk per toko, bukan hasil run); baris "Acak" yang lebih rendah adalah satu undian.

### Keterbatasan skema evaluasi

1. **Sampel kecil.** Satu kali split dengan 60 sesi uji, tanpa pengulangan atau interval kepercayaan.
2. **Urutan target.** Tidak ada urutan waktu antar item dalam satu pesanan, sehingga "item terakhir" hanya konvensi penyimpanan.
3. **Semua status pesanan dipakai,** termasuk `DITOLAK` dan `MENUNGGU_KONFIRMASI`, baik di data latih maupun data uji.
4. **Satu sesi sama dengan satu pesanan.** `sesi_id` baru per pesanan, sehingga tidak ada riwayat lintas pesanan milik pelanggan yang sama.
5. **Data sintetis.** Produk dipilih acak (lihat "Keterbatasan data"), sehingga hasil tidak mencerminkan perilaku pembeli nyata.

### Hasil lama dari `evaluate_precision.py` (tidak valid)

Skrip lama menghasilkan Hit Rate@4 Popularitas 10,67%, TruncatedSVD 32,67%, dan Cosine 59,33% pada 300 sesi. Skor itu tidak dipakai karena:
- model dilatih pada seluruh pesanan dan event, termasuk pembelian yang dijadikan target;
- event sesi tidak difilter waktu dan memuat produk target (225 dari 300 sesi uji memuat VIEW atau ADD_TO_CART produk target);
- target dipilih dari urutan item dalam pesanan, tanpa pemisahan data berdasarkan waktu.

Skor lama dan skor baru tidak dapat dibandingkan secara langsung, karena jumlah sesi uji (300 dan 60) dan protokol pembagian datanya berbeda. Skor lama hanya dicatat sebagai riwayat, bukan sebagai dasar memilih model.

## Fitur Analitik Lanjutan (Deep-Dive)

1. **Market Basket Co-occurrence**: Menemukan pasangan item menu yang paling sering dibeli bersamaan untuk rekomendasi paket *bundling* / combo hemat UMKM.
2. **Heatmap Aktivitas Transaksi**: Visualisasi pola waktu pesanan (Hari x Jam) untuk optimalisasi persiapan stok dan jam operasional seller.
3. **Model Benchmark Dashboard**: Visualisasi langsung perbandingan metrik AI di Portal Seller React.

---

## Sumber Data, Label Data Dummy & Keterbatasan

Seluruh data pada tahap ini adalah **data sintetis (dummy)**. Belum ada data transaksi nyata dari Pizza Gaza.

**Dataset utama: v2.** Mulai Desember 2026, `synthetic_dataset_v2.json` menjadi dataset utama untuk analisis pola pesanan dan evaluasi model rekomendasi. `synthetic_dataset.json` (v1) disimpan sebagai arsip dan tidak diubah. Masa peralihan: angka di `docs/pertanyaan_bisnis.md` dan `docs/format_data.md`, skrip `train_models.py`, serta artefak model di `backend/app/artifacts` masih memakai v1 sampai diperbarui. Data demo dasbor tetap dari seeder (`backend/scripts/seed_realistic_3months.py`), bukan dari v1 atau v2.

| Dataset / Skrip | Jenis & Label Data | Sumber / Cara Pembuatan | Keterbatasan Penggunaan |
| :--- | :--- | :--- | :--- |
| `analytics/data/menu_pizza_gaza.json` | **Data Primer (Katalog UMKM)** | Katalog menu UMKM Pizza Gaza (nama, kategori, harga, profil rasa, bahan utama), 106 produk. | Hanya mencakup metadata katalog; belum berisi riwayat transaksi riil. |
| `analytics/data/synthetic_dataset.json` (`generate_synthetic_data.py`) | **Data Dummy / Sintetis (v1, arsip)** | Dihasilkan secara terprogram dengan distribusi bobot jam makan siang (12–14) & malam (18–21) sebanyak 300 pesanan. | Produk dalam pesanan dipilih acak seragam; tidak ada pola preferensi atau ko-okurensi yang sengaja dibuat. Tidak merepresentasikan faktor musiman jangka panjang atau promo eksternal. |
| `analytics/data/synthetic_dataset_v2.json` (`generate_synthetic_data.py --v2`) | **Data Dummy / Sintetis Berpola (v2, dataset utama)** | 1.500 pesanan dalam 90 hari dengan pola yang sengaja ditanam (kombo, produk laris bertingkat, noise), untuk analisis pola pesanan dan evaluasi model rekomendasi. Rincian di bagian "Dataset v2 berpola". | Pola dibuat oleh tim DS, sehingga skor model dan temuan analisis (mis. pasangan produk yang sering dibeli bersama) hanya mencerminkan pola yang ditanam, bukan perilaku pembeli Pizza Gaza yang asli. |
| `backend/scripts/seed_realistic_3months.py` | **Data Dummy Simulasi (3 Bulan)** | Mengisi data transaksi 90 hari, log event (`VIEW`, `ADD_TO_CART`), dan variasi jam ramai ke database lokal untuk demo dasbor. | Ditujukan untuk simulasi UI & pengujian analitik; bukan catatan penjualan historis asli UMKM. |

*Uraian berikut sampai "Keterbatasan data" menjelaskan v1 (arsip). Dataset utama v2 dijelaskan di bagian "Dataset v2 berpola".*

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
- Jam pesanan mengikuti bobot jam sibuk dalam WIB (puncak sekitar pukul 12-14 dan 18-21 WIB), lalu disimpan sebagai UTC. Pola ini berguna untuk analitik jam ramai, bukan untuk rekomendasi.

### Keterbatasan data

1. **Sintetis dan kecil.** Hasil model tidak mencerminkan perilaku pembeli nyata dan tidak boleh dibaca sebagai performa di produksi.
2. **Pemilihan produk acak.** Riwayat pembelian hampir tidak memuat pola preferensi yang bisa dipelajari, sehingga skor rendah dan selisih kecil antar model dapat berarti noise. Model yang memakai teks produk bisa mendapat sinyal dari teks menu, bukan dari riwayat beli.
3. **Tidak ada identitas pengguna lintas pesanan.** Setiap pesanan mendapat `sesi_id` baru, dan nama serta telepon pelanggan diacak per pesanan. Tidak ada riwayat berurutan milik satu pengguna.
4. **Produk selalu lengkap dan aktif.** Kasus data tidak lengkap atau produk nonaktif tidak muncul dari data ini dan harus diuji terpisah.
5. **Event produk yang dibeli dibuat sebelum pembelian.** Setiap sesi berpesanan memiliki VIEW dan ADD_TO_CART untuk produk yang kemudian dibeli, sehingga produk target mudah ditebak dari konteks sesi.
6. **Dua toko dalam satu dataset** dengan jumlah produk (106 dan 15) dan proporsi pesanan (80:20) berbeda, yang dapat memengaruhi hasil.

### Dataset v2 berpola (`synthetic_dataset_v2.json`)

**Tujuan.** Pada `synthetic_dataset.json` (v1), produk tiap pesanan dipilih acak seragam, sehingga model rekomendasi tidak punya pola untuk dipelajari (Keterbatasan data no. 2). Atas permintaan tim AI Engineer, dibuat v2 dengan pola yang **sengaja ditanam dan didokumentasikan** di bawah. v2 kemudian dipakai sebagai dataset utama tim (analisis dan evaluasi rekomendasi); v1 tetap ada sebagai arsip dan tidak diubah.

**Cara membuat.** `python analytics\scripts\generate_synthetic_data.py --v2` (fungsi `generate_dataset_v2()`, `seed=42`). Semua ID memakai generator acak ber-seed, sehingga file yang sama persis dapat dibuat ulang. Tanpa `--v2`, skrip tetap membuat v1 seperti sebelumnya.

**Yang sama dengan v1.**
- Tabel `users`, `stores`, dan `products` identik (ID, nama, harga, stok). Satu-satunya beda: `products.created_at` dimundurkan ke tanggal toko dibuat (90 hari sebelum tanggal acuan), agar tidak ada pesanan yang lebih tua dari produknya.
- Nama kolom semua tabel sama, sehingga Kamus Data di bawah berlaku untuk v1 dan v2.
- Satu pesanan = satu `sesi_id`; sekitar 80% pesanan ke Pizza Gaza dan 20% ke Dapur Frozen Mitra; distribusi status (SELESAI 14 : DIKONFIRMASI 3 : MENUNGGU_KONFIRMASI 2 : DITOLAK 1); bobot jam makan WIB, disimpan UTC; 75% pesanan punya event sebelum memesan.

**Yang berbeda dari v1.**

| Parameter | v1 | v2 |
|---|---|---|
| Jumlah pesanan | 300 | 1.500 |
| Rentang waktu | 30 hari sebelum 18 Nov 2026 | 90 hari sebelum 18 Nov 2026 |
| Target jumlah event | 1.500 (dipangkas bila berlebih) | 7.500 (tidak dipangkas; sisa target diisi sesi tanpa pesanan) |
| Pemilihan produk | acak seragam | kombo, produk laris bertingkat, dan noise (lihat parameter) |
| ID pesanan/item/sesi/event | `uuid4()` tanpa seed | dari generator acak ber-seed |

**Parameter pola** (konstanta `V2_*` di `generate_synthetic_data.py`):

1. **Jenis pesanan** (`V2_ORDER_TYPE_WEIGHTS`): kombo 30%, laris 55%, noise 15%.
   - *Kombo*: produk utama + **satu** pasangan yang diundi seragam dari pilihannya. 30% pesanan kombo ditambah 1 produk lain menurut bobot laris (`V2_COMBO_EXTRA_PROB`).
   - *Laris*: 1–3 produk diambil tanpa pengembalian menurut bobot laris.
   - *Noise*: 1–3 produk acak seragam, sama seperti v1.
2. **Bobot laris** (`V2_TIERS`, `V2_TIER_WEIGHTS`): laris = 5, sedang = 2, sisanya = 1.
   - Pizza Gaza: 10 produk laris, 30 sedang, 66 biasa. Produk laris: Pizza Gaza Special Meat Lovers, Es Kopi Susu Gula Aren Gaza, Pizza Pepperoni Supreme, Lemon Tea Segar Jeruk Nipis Dingin, Pizza BBQ Smoked Chicken, Crispy Chicken Wings BBQ Asap (Isi 6), Spaghetti Bolognaise Daging Sapi Cincang, Garlic Bread Keju Panggang Crispy, Pizza Margherita Klasik, Frozen Pizza Meat Lovers Ready-to-Bake.
   - Dapur Frozen Mitra: 3 produk laris (Dimsum Ayam Jamur, Siomay Bandung, Bakso Sapi Urat), 5 sedang, 7 biasa.
   - Daftar lengkap produk "sedang" ada di `V2_TIERS`.
3. **Kombo** (`V2_COMBOS`). Bobot = peluang relatif kombo dipilih di tokonya. Pasangan sengaja dibuat bervariasi (pola tingkat kategori, misalnya "pizza + salah satu minuman"), karena pasangan tetap membuat tebakan model nyaris pasti. Sebagian nama produk di tabel disingkat; nama persisnya ada di `V2_COMBOS`.

| Kode | Toko | Produk utama | Pilihan pasangan (diundi satu) | Bobot |
|---|---|---|---|---|
| K1 | Pizza Gaza | Pizza Gaza Special Meat Lovers | Es Kopi Susu Gula Aren Gaza / Es Americano Arabika Double Shot / Es Cokelat Belgia Klasik Creamy | 3 |
| K2 | Pizza Gaza | Pizza Pepperoni Supreme | Lemon Tea Segar Jeruk Nipis Dingin / Lychee Iced Tea Buah Leci Manis / Teh Manis Melati Dingin Tradisional | 2 |
| K3 | Pizza Gaza | Pizza BBQ Smoked Chicken | Crispy Chicken Wings BBQ Asap / Buffalo Hot Wings Pedas Asam / Potato Wedges Garlic Herb Spesial | 2 |
| K4 | Pizza Gaza | Spaghetti Bolognaise Daging Sapi Cincang | Garlic Bread Keju Panggang Crispy / Garlic Butter Bread Knots Panggang | 2 |
| K5 | Pizza Gaza | Frozen Pizza Meat Lovers Ready-to-Bake | Frozen Mozzarella Cheese Sticks / Frozen Shoestring French Fries / Frozen Crispy Chicken Wings Marinated | 1 |
| K6 | Pizza Gaza | Fettuccine Carbonara Smoked Beef Klasik | Lychee Iced Tea Buah Leci Manis / Virgin Mojito Mint & Lime Bersoda | 1 |
| K7 | Dapur Frozen Mitra | Frozen Dimsum Ayam Jamur Premium | Frozen Siomay Bandung Ikan Tenggiri / Frozen Lumpia Semarang Rebung & Ayam | 2 |
| K8 | Dapur Frozen Mitra | Frozen Bakso Sapi Urat Malang | Frozen Tahu Bakso Sapi Khas Ungaran / Frozen Otak-Otak Ikan Tenggiri Goreng | 1 |

4. **Event sebelum memesan.** Strukturnya sama dengan v1: 2–4 VIEW produk lain, VIEW produk yang dibeli, lalu ADD_TO_CART produk utama (25% pesanan berisi lebih dari satu produk juga memasukkan produk kedua). Bedanya ada pada "produk lain" yang dilihat: 50% adalah produk terkait (`V2_RELATED_BROWSE_PROB`), yaitu pasangan kombo dari produk yang dibeli atau, bila tidak ada, produk satu kategori. 50% sisanya mengikuti bobot laris. Sesi tanpa pesanan juga memilih produk menurut bobot laris.

**Isi dataset v2** (dihitung dari file):
- 2 user, 2 toko, 121 produk, 1.500 pesanan, 3.177 item pesanan, 7.500 event.
- Pesanan tersebar di 90 hari (21 Agu–18 Nov 2026 WIB), rata-rata 16,7 pesanan per hari. Pizza Gaza 1.189 pesanan, Dapur Frozen Mitra 311.
- Status: SELESAI 1.030, DIKONFIRMASI 238, MENUNGGU_KONFIRMASI 157, DITOLAK 75.
- Isi pesanan: 1 item = 329, 2 item = 665, 3 item = 506.
- Event: 6.100 VIEW dan 1.400 ADD_TO_CART (rasio 4,36 : 1) dalam 1.230 sesi (1.125 sesi berpesanan dan 105 sesi tanpa pesanan), rata-rata 6,1 event per sesi (v1: 5,9).
- 517 pesanan (34,5%) memuat produk utama kombo beserta salah satu pasangannya: K1 116, K2 82, K3 53, K4 79, K5 26, K6 39, K7 78, K8 44. Angka ini sedikit di atas 30% karena pesanan jenis laris kadang membentuk kombo secara kebetulan.
- Di Pizza Gaza, 10 produk terlaris menyumbang 36,0% dari 2.496 item, dan semua 106 produk pernah terjual.

**Batasan khusus v2.**
1. **Pola ditanam sendiri.** Skor model pada v2 hanya menunjukkan bahwa pipeline mampu menemukan pola yang memang dibuat di data. Skor ini bukan perkiraan kinerja pada data operasional Pizza Gaza dan tidak boleh disajikan sebagai hasil nyata. Hal yang sama berlaku untuk temuan analisis: pasangan produk yang sering dibeli bersama dan produk terlaris di v2 adalah pola yang ditanam (tabel kombo dan bobot laris di atas), bukan penemuan tentang pembeli.
2. **Soal dari pesanan kombo mudah ditebak.** Bila produk utama yang menjadi target, pasangannya di konteks hampir selalu menunjuk ke produk utama itu. Bila pasangan yang menjadi target, tebakannya tinggal 2–3 pilihan. Skor tinggi pada soal ini mencerminkan aturan pembuatan data. Laporkan skor juga untuk soal di luar pesanan kombo.
3. **Patokan yang perlu dikalahkan adalah Popularitas**, bukan hanya tebakan acak, karena bobot laris membuat Popularitas kuat dengan sendirinya.
4. **Laporkan rentang.** Beberapa soal uji berasal dari satu pesanan dan tidak saling bebas. Rentang sebaiknya dihitung dengan bootstrap per pesanan (`sesi_id`), bukan per soal.
5. Keterbatasan data v1 no. 3, 4, dan 6 tetap berlaku.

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
7. **Tanpa pemisahan data pada artefak aplikasi.** Skrip pelatihan memakai seluruh event dan pesanan. Evaluasi yang valid melatih ulang dari data latih saja di `evaluate_temporal.py`; skrip lama `evaluate_precision.py` tidak melakukannya.
8. **Filter produk.** Semua produk ikut dilatih, termasuk yang nonaktif. Penyaringan produk nonaktif, stok habis, dan produk yang sudah dibeli harus terjadi saat inferensi (belum diaudit).

### Keterbatasan Model

- *Cold-Start*: Sesi baru tanpa riwayat interaksi otomatis jatuh ke **Baseline Popularitas** per toko. (Perilaku ini terverifikasi di skrip evaluasi; modul inferensi backend belum diaudit.)
- *Evaluasi Sintetis*: Metrik dihitung pada 60 sesi uji sintetis, sehingga perlu dihitung ulang (*retrain* dan evaluasi ulang) saat data transaksi produksi sudah terkumpul.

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
| `orders` | `created_at` | `datetime (UTC)` | Waktu transaksi dibuat, disimpan UTC; analitik (heatmap, jam ramai, tren) membacanya dalam WIB | `"2026-11-20T12:30:00Z"` (= 19.30 WIB) |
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
| `event_interaksi` | `created_at` | `datetime (UTC)` | Timestamp kejadian interaksi, disimpan UTC | `"2026-11-20T12:25:00Z"` (= 19.25 WIB) |
| `promotions` | `channel` | `PromoChannel` | Kanal target (`WHATSAPP` atau `INSTAGRAM`) | `"WHATSAPP"` |
| `promotions` | `generated_text` | `string` | Teks materi promosi hasil Gemini / rule-based fallback | `"Promo spesial..."` |
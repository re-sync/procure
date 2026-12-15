# Pertanyaan Bisnis dan Peran Data: Procura (Tim A26-CS051)

Versi 1.5, Desember 2026. Penyusun: Arthur Pendragon (Data Science).

Acuan data: `analytics/data/synthetic_dataset.json` sebagai data resmi, dan `analytics/README.md` untuk kamus data dan zona waktu. Data demo dasbor diisi dengan seeder 3 bulan (`backend/scripts/seed_realistic_3months.py`), yang membuat tanggal pesanan mundur dari hari seeder dijalankan. Karena itu angka di dasbor demo berbeda dengan angka di dokumen ini. Semua angka di dokumen ini dihitung dari JSON agar dapat diulang.

Seluruh data adalah data dummy/sintetis, bukan data operasional nyata Pizza Gaza.

## 1. Masalah UMKM dan peran data

Masalah (dari Use Case): seller kecil seperti Pizza Gaza belum punya alat yang mudah untuk menampilkan katalog (>100 produk), mencatat pesanan, dan melihat riwayat penjualan. Pencatatan dan perhitungan masih manual lewat WhatsApp, sehingga riwayat tidak rapi dan seller sulit menilai penjualannya sendiri.

Peran data dalam solusi:
1. Mengubah pencatatan manual menjadi riwayat pesanan terstruktur per toko.
2. Meringkas pola pesanan untuk seller (kartu insight dan dasbor) dengan saran tindak lanjut.
3. Menjadi bahan fitur AI lain: data interaksi untuk rekomendasi, atribut produk untuk teks promosi.
4. Menyediakan dataset dummy berlabel, karena data asli belum tersedia.

Batas klaim: hasil menggambarkan pola pada data dummy dan bersifat asosiatif. Tidak ada klaim kenaikan omzet atau dampak bisnis nyata.

## 2. Data yang dipakai (`analytics/data/synthetic_dataset.json`)
| Aspek | Nilai |
|---|---|
| Toko | 2: Pizza Gaza (238 pesanan, 106 produk, 6 kategori), Dapur Frozen Mitra (62 pesanan, 15 produk, 1 kategori) |
| Pesanan / item / event | 300 / 585 / 1.500 (1.223 VIEW, 277 ADD_TO_CART) |
| Rentang | 19 Okt sampai 18 Nov 2026 (30 hari), pesanan terakhir 18 Nov 20:00 WIB |
| Status | SELESAI 198, DIKONFIRMASI 49, MENUNGGU_KONFIRMASI 37, DITOLAK 16 |
| Pesanan per hari | minimum 1, median 10, maksimum 18 |
| Sebaran produk | semua 121 produk aktif terjual ≥ 1 kali pada seluruh pesanan (median 8 porsi); pada pesanan valid, 120 dari 121 |

## 3. Pertanyaan bisnis

| # | Pertanyaan | Keputusan seller | Cakupan yang dijawab | Keterbatasan pada data ini |
|---|---|---|---|---|
| Q1 | Bagaimana omzet dan jumlah pesanan 7 hari terakhir dibanding 7 hari sebelumnya? | Menilai penjualan naik atau turun | Omzet (pesanan selesai) dan jumlah pesanan valid 7 hari penuh terakhir (kemarin dan 6 tanggal sebelumnya; hari ini yang belum selesai tidak dihitung), 7 tanggal sebelumnya, dan selisihnya. Dihitung dari tanggal hari ini, tidak terpengaruh filter periode | Tidak ada pembanding 30 hari. Pesanan terakhir JSON 18 Nov 20:00 WIB, sehingga pada JSON hasilnya bergeser setiap hari dan seluruhnya 0 mulai 2 Des 2026. Pembanding ini bermakna pada data demo dari seeder |
| Q2 | Kategori dan menu apa yang paling besar kontribusinya pada omzet dan jumlah porsi? | Menentukan menu andalan dan stok prioritas | Menu terlaris dan omzet (pesanan selesai) per kategori lewat filter kategori. Bermakna untuk Pizza Gaza (6 kategori) | Dapur Frozen hanya punya 1 kategori. Penjualan merata, sehingga selisih antar-menu kecil. Peringkat menu lengkap dan persen kontribusi kategori belum ditampilkan di dasbor |
| Q3 | Pada blok waktu dan hari apa pesanan paling ramai? | Jam operasional, persiapan stok, waktu unggah promosi | Pesanan valid per blok waktu (Pagi 06-11, Siang 11-15, Sore 15-18, Malam 18-23, Dini hari) dan per hari. Pizza Gaza: Malam 92, Siang 58, Sore 38, Pagi 30, Dini hari 6 | Pola dibentuk generator (bobot jam 12-14 dan 18-21). Selisih antar-hari kecil dan tidak boleh dibaca sebagai tren nyata |
| Q4 | Berapa persen pesanan dan berapa nilai rupiah yang hilang karena ditolak, sebagai tanda stok di aplikasi perlu diperbarui atau kapasitas perlu disesuaikan? | Memperbarui stok di Daftar Menu, menonaktifkan sementara menu yang sering habis, atau menyesuaikan kapasitas layanan | Tingkat penolakan per toko dan periode (tampil di dasbor): total 16 dari 300 pesanan (5,3%). Nilai pesanan ditolak (dihitung di analisis, belum tampil di dasbor): Rp 2.665.000 atau 5,2% dari nilai semua pesanan; Pizza Gaza 14 pesanan senilai Rp 2.449.000 (5,7%), Dapur Frozen Mitra 2 pesanan senilai Rp 216.000 (2,6%). Checkout sudah menolak otomatis pesanan yang melebihi stok di aplikasi, sehingga penolakan manual oleh seller menandakan stok di aplikasi tidak sesuai stok nyata atau seller tidak sanggup melayani | Alasan penolakan tidak dicatat, sehingga stok habis, di luar jangkauan antar, dan kapasitas penuh tidak bisa dibedakan. Ambang saran > 20% (bagian 5) adalah keputusan tim, bukan standar baku, dan sensitif pada sampel kecil. Jumlah per jam atau menu terlalu kecil untuk dirinci (Dapur Frozen hanya 2 pesanan ditolak). Rekomendasi pengembangan: catat alasan saat seller menolak pesanan |
| Q5 | Pasangan menu apa yang dibeli bersamaan, dan seberapa kuat buktinya? | Ide paket combo | Daftar pasangan beserta jumlah kemunculannya. Pasangan dipakai sebagai dasar saran combo hanya bila muncul ≥ 3 kali | Pizza Gaza tidak punya pasangan yang muncul ≥ 3 kali. Dapur Frozen punya 2 pasangan ≥ 3 kali, tetapi tidak ada yang ≥ 5. Umumnya hasilnya "bukti lemah" |
| Q6 | Produk aktif mana yang berkinerja relatif rendah (penjualan 20% terbawah toko)? | Produk untuk dipromosikan, diperbaiki tampilannya, atau dinonaktifkan | Daftar produk 20% terbawah (ambang Pizza Gaza: ≤ 4 porsi), beserta jumlah porsi dan jumlah `VIEW` | Hanya perbandingan relatif. Hampir semua produk pernah terjual (120 dari 121 pada pesanan valid), jadi daftar ini bukan daftar produk mati |

Di luar cakupan DS: kualitas model rekomendasi (Precision@k) dan teks promosi, yang dikerjakan tim AI.

## 4. Definisi indikator (mengikuti kode dan `analytics/README.md`)
| Indikator | Definisi | Sumber |
|---|---|---|
| Periode "N hari terakhir" | Hari ini dan N-1 tanggal sebelumnya, dimulai pukul 00.00 WIB (hari kalender WIB). Dipakai filter periode dan grafik tren, sehingga omzet sama dengan jumlah grafik tren | `orders.created_at` |
| Pembanding 7 hari dan kartu "Minggu ini" | 7 hari penuh sampai kemarin dibanding 7 hari penuh sebelumnya. Hari ini tidak masuk pembanding karena belum selesai; kartu "Minggu ini" menampilkannya terpisah | `orders.created_at` |
| Jumlah pesanan | Semua pesanan toko pada periode | `orders.created_at` |
| Pesanan valid | Pesanan yang statusnya bukan DITOLAK | `orders.status` |
| Pesanan selesai | Pesanan yang statusnya SELESAI | `orders.status` |
| Omzet | Jumlah `total_amount` pesanan selesai. Pesanan yang masih Menunggu Konfirmasi atau Dikonfirmasi belum dihitung karena uangnya belum pasti masuk; definisi ini sama dengan Riwayat Penjualan | `orders` |
| Tingkat penolakan | `DITOLAK` / semua pesanan periode | `orders.status` |
| Menu terlaris | Total `quantity` pada pesanan valid | `order_items` |
| Omzet kategori | Jumlah `subtotal` item pesanan selesai per `products.category` | `order_items`, `products` |
| Blok waktu | Pesanan valid per blok, memakai jam dari `created_at` setelah dikonversi ke WIB (database menyimpan UTC, lihat kamus data di `analytics/README.md`) | `orders.created_at`, `orders.status` |
| Pasangan menu | Jumlah pesanan valid yang memuat kedua menu (support, confidence, dan lift belum dihitung) | `order_items` per `order_id` |
| Produk berkinerja rendah | Produk aktif dengan total `quantity` di 20% terbawah toko, ditampilkan bersama jumlah `VIEW`. Rasio pembelian/`VIEW` tidak dipakai karena kedua generator data membuat `VIEW` untuk setiap produk yang dibeli (pada JSON hanya untuk 225 dari 300 pesanan; 75 pesanan sengaja dibuat tanpa event, lihat `docs/laporan_analisis.md` bagian 4.2) | `order_items`, `event_interaksi`, `products.is_active` |

Angka uang (omzet, omzet kategori, omzet harian, dan omzet pembanding 7 hari) memakai pesanan selesai. Pola permintaan (jumlah pesanan, menu terlaris, blok waktu, pasangan menu, produk berkinerja rendah) tetap memakai pesanan valid, karena pesanan yang masih berjalan tetap menunjukkan apa yang dicari pembeli. Akibatnya omzet hari-hari terakhir biasanya lebih kecil, karena pesanan baru belum ditandai Selesai oleh seller.

Riwayat Penjualan memakai definisi omzet yang sama, tetapi periodenya dihitung N x 24 jam dari sekarang, bukan hari kalender WIB. Pesanan di jam-jam batas periode bisa membuat angka kedua halaman berbeda sedikit.

Nama kategori mengikuti data di database, sehingga daftar kategori dibaca dari data, bukan daftar tetap. Contoh: JSON memakai `Pizza`, `Pasta`, `Frozen Food`, `Beverages`, `Calzone`, `Sides`; seeder memakai `Pizza`, `Makanan`, `Camilan`, `Minuman`.

Filter kategori di dasbor dihitung per item: pesanan yang dihitung adalah pesanan yang memuat minimal satu item kategori tersebut, dan omzetnya hanya subtotal item kategori tersebut (bukan nilai pesanan utuh). Menu terlaris dan produk berkinerja rendah dibatasi pada kategori tersebut. Saran tindak lanjut (bagian 5) dan pembanding 7 hari (Q1) tetap dihitung untuk seluruh toko.

## 5. Saran tindak lanjut
Ada dua keluaran saran: satu saran per toko yang dihitung backend (`actionable_insight`), dan sampai tiga saran yang tampil di halaman Ringkasan (subbagian terakhir).

### Satu saran dari backend (`actionable_insight`)
Aturan ini menjadi spesifikasi modul ringkasan pola pesanan. Aturan dicek berurutan dan yang pertama terpenuhi dipakai. Semua hitungan memakai pesanan pada periode yang dipilih.
1. Belum ada pesanan pada periode: tampilkan *"Data belum tersedia"* tanpa saran.
2. Tingkat penolakan lebih dari 20% (Q4): *"Periksa ketersediaan stok atau kapasitas operasional."* Aturan ini didahulukan karena paling mendesak bagi seller.
3. Ada pasangan menu yang muncul ≥ 3 kali pada pesanan valid (Q5): *"Tawarkan paket combo X + Y."* Bila ada beberapa, dipakai pasangan yang paling sering muncul; bila sama, menurut urutan nama menu.
4. Blok waktu teratas memuat ≥ 35% dari seluruh pesanan valid periode (Q3): *"Unggah promosi menjelang blok ramai."* Pesanan dijumlahkan per blok dari semua hari. Bila beberapa blok seri di puncak, semua blok itu disebut dalam saran. Persen dibulatkan ke bilangan bulat terdekat (.5 ke atas).
5. Ada produk aktif di 20% penjualan terbawah toko, termasuk produk yang belum terjual (Q6): *"Promosikan atau perbaiki tampilan produk Z."* Batasnya porsi produk ke-k dari bawah, dengan k = 20% x jumlah produk aktif (dibulatkan ke atas). Semua produk dengan porsi sama dengan batas ikut masuk, sehingga daftar bisa lebih dari 20% (JSON, Pizza Gaza: 28 dari 106 produk). Bila ada beberapa, dipilih penjualan terkecil, lalu yang paling sering dilihat (`VIEW`).
6. Toko tidak punya produk aktif: tampilkan *"Data belum tersedia"* tanpa saran.

Pada data resmi (seluruh periode): Dapur Frozen Mitra memenuhi aturan 3 (dua pasangan masing-masing muncul 3 kali), sedangkan Pizza Gaza memenuhi aturan 4 (blok Malam memuat 92 dari 224 pesanan valid, 41%).

### Saran yang tampil di halaman Ringkasan
Aturan di atas tetap dihitung backend dan tersedia di field `actionable_insight`, tetapi halaman Ringkasan tidak menampilkannya. Halaman itu menampilkan sampai tiga saran yang disusun di frontend (`buildWeeklyTodos` di `frontend/src/utils/dasbor.js`) dari data seluruh toko dan seluruh riwayat, tidak ikut filter:
1. Jam ramai (Q3): blok waktu dengan pesanan valid terbanyak, beserta hari dan blok paling padat. Tidak memakai ambang 35%.
2. Paket combo (Q5): pasangan teratas yang muncul minimal 3 kali (`meets_combo_threshold`), sama dengan aturan 3.
3. Menu yang perlu dicek (Q6): produk pertama di `low_performing_products`, sama dengan pilihan aturan 5.

Saran jam ramai dan menu ditahan sampai toko punya 20 pesanan valid (`MIN_PESANAN_SARAN`, angka usulan yang belum diuji ke penjual); di bawah itu tampil keterangan bahwa datanya masih sedikit. Toko tanpa pesanan mendapat tiga langkah awal (bagikan tautan toko, lengkapi menu, tulis tagline). Aturan penolakan lebih dari 20% (aturan 2) tidak punya saran sendiri; tingkat penolakan terlihat di batang Status pesanan.

## 6. Validasi dan keterbatasan
- Validasi: angka dasbor harus sama dengan hasil query langsung ke database (Uji #10 Project Plan). Hasilnya ada di `docs/test_reports/uji_dasbor_seller.md` (angka dasbor, filter, toko tanpa riwayat, dan toko dengan data sedikit) dan `docs/test_reports/uji_isolasi_dua_toko.md` (isolasi data). Hitungan laporan analisis dicocokkan dengan fungsi dasbor di `docs/laporan_analisis.md` bagian 8.
- Data dummy: pola jam ramai dan ko-okurensi dibentuk generator, sehingga mencerminkan aturan generator dan bukan perilaku pelanggan nyata. Hal ini ditulis di laporan dan dokumen data; halaman web tidak menampilkan keterangan data simulasi (dinyatakan saat demo).
- Data demo (seeder): pasangan menu yang sering dibeli bersama berasal dari tiga pasangan tetap yang disisipkan generator, dan sebaran jam diatur bobot generator. Saran combo dan blok ramai pada demo mencerminkan aturan seeder. Nama dan alamat pelanggan di seeder fiktif.
- Filter 7 hari memuat sedikit pesanan, sehingga satu-dua pesanan ditolak dapat mengubah `actionable_insight` (misalnya memicu aturan penolakan > 20%). Ini efek sampel kecil, bukan tanda masalah operasional. Saran di halaman Ringkasan tidak terpengaruh karena selalu memakai seluruh riwayat.
- Zona waktu: database menyimpan `created_at` dalam UTC; analitik (jam ramai, blok waktu, heatmap, tanggal tren, dan batas periode) menghitung dalam WIB (UTC+7). Generator JSON dan seeder menentukan jam makan (sekitar 12-14 dan 19-21) dalam WIB lalu menyimpannya sebagai UTC, sama seperti pesanan dari aplikasi (19.00 WIB = 12.00 UTC). Data dummy dan data asli memakai aturan yang sama.
- Alasan penolakan, data biaya atau laba, dan pelanggan berulang tidak tersedia (tiap pesanan punya `sesi_id` unik). Penyebab penolakan, profit, dan loyalitas pelanggan berada di luar cakupan.
- Penjualan antar-produk nyaris merata, sehingga insight yang muncul cenderung datar. Ini keterbatasan data dummy, bukan temuan bisnis.

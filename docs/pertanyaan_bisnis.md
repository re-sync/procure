# Pertanyaan Bisnis dan Peran Data: Procura (Tim A26-CS051)

Versi 1.1, November 2026. Penyusun: Arthur Pendragon (Data Science).

Acuan data: `analytics/data/synthetic_dataset.json` sebagai data resmi, dan `analytics/README.md` untuk kamus data dan zona waktu. Seeder 3 bulan (`backend/scripts/seed_realistic_3months.py`) tersedia di repo untuk demo tampilan dan tidak dipakai pada angka di dokumen ini. Semua angka profil dihitung dari JSON.

Seluruh data adalah data dummy/sintetis, bukan data operasional nyata Pizza Gaza.

## 1. Masalah UMKM dan peran data

Masalah (dari Use Case): seller kecil seperti Pizza Gaza belum punya alat yang mudah untuk menampilkan katalog (>100 produk), mencatat pesanan, dan melihat riwayat penjualan. Pencatatan dan perhitungan masih manual lewat WhatsApp, sehingga riwayat tidak rapi dan seller sulit menilai penjualannya sendiri.

Peran data dalam solusi:
1. Mengubah pencatatan manual menjadi riwayat pesanan terstruktur per toko.
2. Meringkas pola pesanan untuk seller (kartu insight dan dasbor) dengan satu saran tindak lanjut.
3. Menjadi bahan fitur AI lain: data interaksi untuk rekomendasi, atribut produk untuk teks promosi.
4. Menyediakan dataset dummy berlabel, karena data asli belum tersedia.

Batas klaim: hasil menggambarkan pola pada data dummy dan bersifat asosiatif. Tidak ada klaim kenaikan omzet atau dampak bisnis nyata.

## 2. Data yang dipakai (`analytics/data/synthetic_dataset.json`)
| Aspek | Nilai |
|---|---|
| Toko | 2: Pizza Gaza (238 pesanan, 106 produk, 6 kategori), Dapur Frozen Mitra (62 pesanan, 15 produk, 1 kategori) |
| Pesanan / item / event | 300 / 585 / 1.500 (1.223 VIEW, 277 ADD_TO_CART) |
| Rentang | 19 Okt sampai 18 Nov 2026 (30 hari), pesanan terakhir 18 Nov 20:00 UTC |
| Status | SELESAI 198, DIKONFIRMASI 49, MENUNGGU_KONFIRMASI 37, DITOLAK 16 |
| Pesanan per hari | minimum 1, median 10, maksimum 18 |
| Sebaran produk | semua 121 produk aktif terjual ≥ 1 kali pada seluruh pesanan (median 8 porsi); pada pesanan valid, 120 dari 121 |

## 3. Pertanyaan bisnis

| # | Pertanyaan | Keputusan seller | Cakupan yang dijawab | Keterbatasan pada data ini |
|---|---|---|---|---|
| Q1 | Bagaimana omzet dan jumlah pesanan 7 hari terakhir dibanding 7 hari sebelumnya? | Menilai penjualan naik atau turun | Omzet, jumlah pesanan, dan selisih 7 hari terhadap 7 hari sebelumnya, dihitung mundur dari pesanan terakhir (data: 69 vs 58 pesanan). Filter 30 hari sama dengan seluruh data, dan filter 90 hari tidak memberi informasi tambahan | Tidak ada pembanding 30 hari. |
| Q2 | Kategori dan menu apa yang paling besar kontribusinya pada omzet dan jumlah porsi? | Menentukan menu andalan dan stok prioritas | Peringkat menu dan kontribusi per kategori (filter kategori). Bermakna untuk Pizza Gaza (6 kategori) | Dapur Frozen hanya punya 1 kategori. Penjualan merata, sehingga selisih antar-menu kecil |
| Q3 | Pada blok waktu dan hari apa pesanan paling ramai? | Jam operasional, persiapan stok, waktu unggah promosi | Pesanan valid per blok waktu (Pagi 06-11, Siang 11-15, Sore 15-18, Malam 18-23, Dini hari) dan per hari. Pizza Gaza: Malam 92, Siang 58, Sore 38, Pagi 30, Dini hari 6 | Pola dibentuk generator (bobot jam 12-14 dan 18-21). Selisih antar-hari kecil dan tidak boleh dibaca sebagai tren nyata |
| Q4 | Berapa persen pesanan ditolak? | Mengecek stok dan kapasitas | Tingkat penolakan keseluruhan per toko dan periode (total 16 dari 300 = 5,3%) | Hanya tingkat penolakan. Alasan penolakan tidak dicatat, dan jumlah per jam atau menu terlalu kecil (Dapur Frozen hanya 2 pesanan ditolak) |
| Q5 | Pasangan menu apa yang dibeli bersamaan, dan seberapa kuat buktinya? | Ide paket combo | Daftar pasangan beserta jumlah kemunculannya. Pasangan dipakai sebagai dasar saran combo hanya bila muncul ≥ 3 kali | Pizza Gaza tidak punya pasangan yang muncul ≥ 3 kali. Dapur Frozen punya 2 pasangan ≥ 3 kali, tetapi tidak ada yang ≥ 5. Umumnya hasilnya "bukti lemah" |
| Q6 | Produk aktif mana yang berkinerja relatif rendah (penjualan 20% terbawah toko, atau sering dilihat tetapi jarang dibeli)? | Produk untuk dipromosikan, diperbaiki tampilannya, atau dinonaktifkan | Daftar produk 20% terbawah (ambang Pizza Gaza: ≤ 4 porsi) dan rasio pembelian/VIEW | Hanya perbandingan relatif. Hampir semua produk pernah terjual (120 dari 121 pada pesanan valid), jadi daftar ini bukan daftar produk mati |

Di luar cakupan DS: kualitas model rekomendasi (Precision@k) dan teks promosi, yang dikerjakan tim AI.

## 4. Definisi indikator (mengikuti kode dan `analytics/README.md`)
| Indikator | Definisi | Sumber |
|---|---|---|
| Jumlah pesanan | Semua pesanan toko pada periode | `orders.created_at` |
| Pesanan valid | Pesanan yang statusnya bukan DITOLAK | `orders.status` |
| Omzet | Jumlah `total_amount` pesanan valid | `orders` |
| Tingkat penolakan | `DITOLAK` / semua pesanan periode | `orders.status` |
| Menu terlaris | Total `quantity` pada pesanan valid | `order_items` |
| Kontribusi kategori | `subtotal` pesanan valid per `products.category` / total | `order_items`, `products` |
| Blok waktu | Pesanan valid per blok, memakai jam dari `created_at` (UTC, sesuai kamus data di `analytics/README.md`) | `orders.created_at`, `orders.status` |
| Pasangan menu | Jumlah pesanan yang memuat kedua menu; support, confidence, lift | `order_items` per `order_id` |
| Produk berkinerja rendah | Produk aktif dengan total `quantity` di 20% terbawah toko; rasio = pembelian / `VIEW` | `order_items`, `event_interaksi`, `products.is_active` |

Nama kategori mengikuti dataset JSON (`Pizza`, `Pasta`, `Frozen Food`, `Beverages`, `Calzone`, `Sides`).

## 5. Satu saran tindak lanjut per toko
Aturan ini menjadi spesifikasi modul ringkasan pola pesanan. Aturan dicek berurutan dan yang pertama terpenuhi dipakai. Semua hitungan memakai pesanan pada periode yang dipilih.
1. Belum ada pesanan pada periode: tampilkan *"Data belum tersedia"* tanpa saran.
2. Tingkat penolakan lebih dari 20% (Q4): *"Periksa ketersediaan stok atau kapasitas operasional."* Aturan ini didahulukan karena paling mendesak bagi seller.
3. Ada pasangan menu yang muncul ≥ 3 kali pada pesanan valid (Q5): *"Tawarkan paket combo X + Y."* Bila ada beberapa, dipakai pasangan yang paling sering muncul; bila sama, menurut urutan nama menu.
4. Blok waktu teratas memuat ≥ 35% dari seluruh pesanan valid periode (Q3): *"Unggah promosi menjelang blok ramai."*
5. Ada produk aktif di 20% penjualan terbawah toko, termasuk produk yang belum terjual (Q6): *"Promosikan atau perbaiki tampilan produk Z."* Bila ada beberapa, dipilih penjualan terkecil, lalu yang paling sering dilihat (`VIEW`).
6. Toko tidak punya produk aktif: tampilkan *"Data belum tersedia"* tanpa saran.

Pada data resmi (seluruh periode): Dapur Frozen Mitra memenuhi aturan 3 (dua pasangan masing-masing muncul 3 kali), sedangkan Pizza Gaza memenuhi aturan 4 (blok Malam memuat 92 dari 224 pesanan valid, 41%).

## 6. Validasi dan keterbatasan
- Validasi: angka dasbor harus sama dengan hasil query langsung ke database (Uji #10 Project Plan). Pengujian dilakukan pada Pizza Gaza, toko tanpa riwayat, dan dua toko berbeda (isolasi data).
- Data dummy: pola jam ramai dan ko-okurensi dibentuk generator, sehingga mencerminkan aturan generator dan bukan perilaku pelanggan nyata. Hal ini ditulis di laporan dan di UI ("data simulasi").
- Alasan penolakan, data biaya atau laba, dan pelanggan berulang tidak tersedia (tiap pesanan punya `sesi_id` unik). Penyebab penolakan, profit, dan loyalitas pelanggan berada di luar cakupan.
- Penjualan antar-produk nyaris merata, sehingga insight yang muncul cenderung datar. Ini keterbatasan data dummy, bukan temuan bisnis.

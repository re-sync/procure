# Pertanyaan Bisnis dan Peran Data: Procura (Tim A26-CS051)

> Status: usulan untuk ditinjau tim. Tanggung jawab: tim Data Science (deliverable minggu 1, tenggat 26 Nov 2026).
> Acuan data: `analytics/data/synthetic_dataset.json` sebagai data resmi, dan `analytics/README.md` untuk kamus data, definisi omzet, dan zona waktu. Analisis di dokumen ini memakai JSON tersebut; seeder 3 bulan (`backend/scripts/seed_realistic_3months.py`) tetap ada untuk demo tampilan dan tidak dipakai pada angka di sini. Semua angka profil dihitung dari JSON.
> Seluruh data adalah data dummy/sintetis, bukan data operasional nyata Pizza Gaza.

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
| Sebaran produk | semua 121 produk aktif terjual ≥ 1 kali (median 8 porsi) |

## 3. Pertanyaan bisnis

| # | Pertanyaan | Keputusan seller | Cakupan yang dijawab | Keterbatasan pada data ini |
|---|---|---|---|---|
| Q1 | Bagaimana omzet dan jumlah pesanan 7 hari terakhir dibanding 7 hari sebelumnya? | Menilai penjualan naik atau turun | Omzet, jumlah pesanan, dan selisih 7 hari terhadap 7 hari sebelumnya (data: 69 vs 58 pesanan). Filter 30 hari sama dengan seluruh data, dan filter 90 hari tidak memberi informasi tambahan | Tidak ada pembanding 30 hari. Lihat bagian 7, butir 1 (masalah tanggal) |
| Q2 | Kategori dan menu apa yang paling besar kontribusinya pada omzet dan jumlah porsi? | Menentukan menu andalan dan stok prioritas | Peringkat menu dan kontribusi per kategori (filter kategori). Bermakna untuk Pizza Gaza (6 kategori) | Dapur Frozen hanya punya 1 kategori. Penjualan merata, sehingga selisih antar-menu kecil |
| Q3 | Pada blok waktu dan hari apa pesanan paling ramai? | Jam operasional, persiapan stok, waktu unggah promosi | Pesanan per blok waktu (Pagi 06-11, Siang 11-15, Sore 15-18, Malam 18-23, Dini hari) dan per hari. Pizza Gaza: Malam 97, Siang 65, Sore 40, Pagi 30, Dini hari 6 | Pola dibentuk generator (bobot jam 12-14 dan 18-21). Selisih antar-hari kecil dan tidak boleh dibaca sebagai tren nyata |
| Q4 | Berapa persen pesanan ditolak? | Mengecek stok dan kapasitas | Tingkat penolakan keseluruhan per toko dan periode (total 16 dari 300 = 5,3%) | Hanya tingkat penolakan. Alasan penolakan tidak dicatat, dan jumlah per jam atau menu terlalu kecil (Dapur Frozen hanya 2 pesanan ditolak) |
| Q5 | Pasangan menu apa yang dibeli bersamaan, dan seberapa kuat buktinya? | Ide paket combo | Daftar pasangan beserta jumlah kemunculannya. Pasangan dipakai sebagai dasar saran combo hanya bila muncul ≥ 3 kali | Pizza Gaza tidak punya pasangan yang muncul ≥ 3 kali. Dapur Frozen punya 2 pasangan ≥ 3 kali, tetapi tidak ada yang ≥ 5. Umumnya hasilnya "bukti lemah" |
| Q6 | Produk aktif mana yang berkinerja relatif rendah (penjualan 20% terbawah toko, atau sering dilihat tetapi jarang dibeli)? | Produk untuk dipromosikan, diperbaiki tampilannya, atau dinonaktifkan | Daftar produk 20% terbawah (ambang Pizza Gaza: ≤ 4 porsi) dan rasio pembelian/VIEW | Hanya perbandingan relatif. Semua produk pernah terjual, jadi daftar ini bukan daftar produk mati |

Di luar cakupan DS: kualitas model rekomendasi (Precision@k) dan teks promosi, yang dikerjakan tim AI.

## 4. Definisi indikator (mengikuti kode dan `analytics/README.md`)
| Indikator | Definisi | Sumber |
|---|---|---|
| Jumlah pesanan | Semua pesanan toko pada periode | `orders.created_at` |
| Pesanan valid | Pesanan yang statusnya bukan DITOLAK (sama dengan `service.py` saat ini) | `orders.status` |
| Omzet | Jumlah `total_amount` pesanan valid (lihat usulan perubahan di bawah) | `orders` |
| Tingkat penolakan | `DITOLAK` / semua pesanan periode | `orders.status` |
| Menu terlaris | Total `quantity` pada pesanan valid | `order_items` |
| Kontribusi kategori | `subtotal` pesanan valid per `products.category` / total | `order_items`, `products` |
| Blok waktu | Pesanan per blok, memakai jam dari `created_at` (UTC, sesuai kamus data di `analytics/README.md`) | `orders.created_at` |
| Pasangan menu | Jumlah pesanan yang memuat kedua menu; support, confidence, lift | `order_items` per `order_id` |
| Produk berkinerja rendah | Produk aktif dengan total `quantity` di 20% terbawah toko; rasio = pembelian / `VIEW` | `order_items`, `event_interaksi`, `products.is_active` |

### Usulan perubahan definisi omzet (belum berlaku)
Tim DS mengusulkan omzet, menu terlaris, dan kontribusi kategori hanya menghitung pesanan berstatus SELESAI, karena pesanan yang baru dikonfirmasi belum tentu terkirim.

| Definisi | Pesanan | Omzet pada `synthetic_dataset.json` |
|---|---|---|
| Berlaku saat ini (bukan DITOLAK) | 284 | Rp48.424.000 |
| Usulan (hanya SELESAI) | 198 | Rp34.359.000 (turun 29%) |

Pada data ini status SELESAI tersebar merata antara pesanan lama dan baru. Berkas yang perlu disesuaikan bila usulan disetujui, lewat PR terpisah:
- `backend/app/modules/analytics/service.py` dan deskripsi di `schemas.py`;
- tes di `backend/tests/test_analytics.py` dan `backend/tests/test_e2e_scenarios.py`;
- skenario 10 di `docs/test_reports/scenario_matrix.md`;
- kalimat omzet pada `README.md` (bagian Metrik Bisnis Akurat).

Sampai usulan disetujui dan kodenya berubah, definisi "pesanan valid" yang berlaku.

## 5. Satu saran tindak lanjut per toko (aturan usulan)
Aturan dicek berurutan dan yang pertama terpenuhi dipakai. Ambang final ditetapkan setelah dasbor diuji pada data ini.
1. Ada pasangan menu yang muncul ≥ 3 kali (Q5): *"Tawarkan paket combo X + Y."*
2. Blok waktu terbanyak jelas melebihi rata-rata blok (Q3): *"Unggah promosi menjelang blok ramai."*
3. Ada produk berkinerja rendah (Q6): *"Promosikan atau perbaiki tampilan produk Z."*
4. Riwayat tidak cukup: tampilkan *"Data belum tersedia"* tanpa saran.

## 6. Validasi dan keterbatasan
- Validasi: angka dasbor harus sama dengan hasil query langsung ke database (Uji #10 Project Plan). Pengujian dilakukan pada Pizza Gaza, toko tanpa riwayat, dan dua toko berbeda (isolasi data).
- Data dummy: pola jam ramai dan ko-okurensi dibentuk generator, sehingga mencerminkan aturan generator dan bukan perilaku pelanggan nyata. Hal ini ditulis di laporan dan di UI ("data simulasi").
- Alasan penolakan, data biaya atau laba, dan pelanggan berulang tidak tersedia (tiap pesanan punya `sesi_id` unik). Penyebab penolakan, profit, dan loyalitas pelanggan berada di luar cakupan.
- Penjualan antar-produk nyaris merata, sehingga insight yang muncul cenderung datar. Ini keterbatasan data dummy, bukan temuan bisnis.

## 7. Catatan yang perlu diputuskan atau ditinjau tim
1. Filter periode bergantung pada waktu sekarang. Service analitik menghitung mundur dari waktu saat ini, sedangkan tanggal data tetap (19 Okt sampai 18 Nov) dan `seed_database.py` tidak menggesernya. Dari kode, filter 7 hari hanya mencakup data 17 sampai 18 Nov (per 24 Nov sudah hampir kosong), dan filter 30 hari akan kosong sekitar 18 Des, saat demo dan pengumpulan final. Perlu diputuskan: periode dihitung mundur dari pesanan terakhir toko, atau tanggal data digeser saat seeding. Ini dari membaca kode dan belum diuji.
2. Definisi omzet: apakah usulan di bagian 4 (hanya pesanan SELESAI) disetujui? Bila ya, perubahannya dikerjakan lewat PR kode terpisah. Bila tidak, definisi saat ini (bukan DITOLAK) tetap berlaku. Pada data ini 37 pesanan MENUNGGU_KONFIRMASI (12% dari 300) ikut terhitung dalam definisi saat ini.
3. Nama kategori pada analisis mengikuti dataset JSON (`Beverages`, `Sides`, dan seterusnya). Contoh `Minuman` di `analytics/README.md` hanya ilustrasi.

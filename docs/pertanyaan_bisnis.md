# Pertanyaan Bisnis dan Peran Data — Procura (Tim A26-CS051)

> **Status: usulan untuk ditinjau tim.** Tanggung jawab: tim Data Science (deliverable minggu 1, tenggat 26 Nov 2026).
> Acuan data: **data resmi = `analytics/data/synthetic_dataset.json`** dan dokumentasi `analytics/README.md` (kamus data, definisi omzet, zona waktu). Seeder 3 bulan tidak dipakai. Semua angka profil dihitung dari JSON tersebut.
> Seluruh data adalah **data dummy/sintetis**, bukan data operasional nyata Pizza Gaza.

## 1. Masalah UMKM dan peran data

**Masalah (Use Case):** seller kecil seperti Pizza Gaza belum punya alat mudah untuk menampilkan katalog (>100 produk), mencatat pesanan, dan melihat riwayat penjualan. Pencatatan dan perhitungan masih manual lewat WhatsApp sehingga riwayat tidak rapi dan seller sulit menilai penjualannya.

**Peran data dalam solusi:**
1. Mengubah pencatatan manual menjadi riwayat pesanan terstruktur per toko.
2. Meringkas pola pesanan untuk seller (kartu insight dan dasbor) dengan satu saran tindak lanjut.
3. Menjadi bahan fitur AI lain: data interaksi untuk rekomendasi, atribut produk untuk teks promosi.
4. Menyediakan dataset dummy berlabel karena data asli belum tersedia.

**Batas klaim:** hasil menggambarkan pola pada data dummy dan bersifat asosiatif. Tidak ada klaim kenaikan omzet atau dampak bisnis nyata.

## 2. Data yang dipakai (`analytics/data/synthetic_dataset.json`)
| Aspek | Nilai |
|---|---|
| Toko | 2: Pizza Gaza (238 pesanan, 106 produk, 6 kategori), Dapur Frozen Mitra (62 pesanan, 15 produk, 1 kategori) |
| Pesanan / item / event | 300 / 585 / 1.500 (1.223 VIEW, 277 ADD_TO_CART) |
| Rentang | 19 Okt – 18 Nov 2026 (30 hari), pesanan terakhir 18 Nov 20:00 UTC |
| Status | SELESAI 198, DIKONFIRMASI 49, MENUNGGU_KONFIRMASI 37, DITOLAK 16 |
| Pesanan per hari | minimum 1, median 10, maksimum 18 |
| Sebaran produk | semua 121 produk aktif terjual ≥ 1 kali (median 8 porsi) |

## 3. Pertanyaan bisnis (revisi untuk data di atas)

| # | Pertanyaan | Keputusan seller | Cakupan yang dijawab | Keterbatasan pada data ini |
|---|---|---|---|---|
| Q1 | Bagaimana omzet dan jumlah pesanan 7 hari terakhir dibanding 7 hari sebelumnya? | Menilai penjualan naik atau turun | Omzet, jumlah pesanan, selisih 7 hari vs 7 hari sebelumnya (data: 69 vs 58 pesanan). Filter 30 hari = seluruh data; **90 hari tidak memberi informasi tambahan** | Tidak ada pembanding 30 hari. Lihat 7.1 (masalah tanggal) |
| Q2 | Kategori dan menu apa yang paling besar kontribusinya pada omzet dan jumlah porsi? | Menentukan menu andalan dan stok prioritas | Peringkat menu dan kontribusi per kategori (filter kategori). Bermakna untuk Pizza Gaza (6 kategori) | Dapur Frozen hanya 1 kategori. Sebaran penjualan merata sehingga selisih antar-menu kecil |
| Q3 | Pada blok waktu dan hari apa pesanan paling ramai? | Jam operasional, persiapan stok, waktu unggah promosi | Pesanan per blok waktu (Pagi 06-11, Siang 11-15, Sore 15-18, Malam 18-23, Dini hari) dan per hari. Pizza Gaza: Malam 97, Siang 65, Sore 40, Pagi 30, Dini hari 6 | Pola dibentuk generator (bobot jam 12-14 dan 18-21). Selisih antar-hari kecil, jangan dibaca sebagai tren nyata |
| Q4 | Berapa persen pesanan ditolak? | Mengecek stok dan kapasitas | Tingkat penolakan keseluruhan per toko dan periode (total 16 dari 300 = 5,3%) | Hanya tingkat; alasan penolakan tidak dicatat dan jumlah per jam/menu terlalu kecil (Dapur Frozen hanya 2 pesanan ditolak) |
| Q5 | Pasangan menu apa yang dibeli bersamaan, dan seberapa kuat buktinya? | Ide paket combo | Daftar pasangan dengan **jumlah muncul ditampilkan**. Dipakai sebagai dasar saran combo hanya bila muncul ≥ 3 kali | Pizza Gaza: tidak ada pasangan muncul ≥ 3 kali. Dapur Frozen: 2 pasangan ≥ 3 kali, tidak ada yang ≥ 5. Hasil: umumnya "bukti lemah" |
| Q6 | Produk aktif mana yang berkinerja relatif rendah (penjualan 20% terbawah toko, atau sering dilihat tapi jarang dibeli)? | Produk untuk dipromosikan, diperbaiki tampilan, atau dinonaktifkan | Daftar produk 20% terbawah (ambang Pizza Gaza: ≤ 4 porsi) dan rasio pembelian/VIEW | Hanya perbandingan relatif. Tidak ada produk yang tidak pernah terjual, jadi bukan "produk mati" |

Di luar cakupan DS: kualitas model rekomendasi (Precision@k) dan teks promosi (tim AI).

## 4. Definisi indikator (mengikuti kode dan `analytics/README.md`)
| Indikator | Definisi | Sumber |
|---|---|---|
| Jumlah pesanan | Semua pesanan toko pada periode | `orders.created_at` |
| Omzet | Jumlah `total_amount` pesanan **bukan DITOLAK** (sama dengan service analitik saat ini) | `orders` |
| Tingkat penolakan | `DITOLAK` / semua pesanan periode | `orders.status` |
| Menu terlaris | Total `quantity` pada pesanan bukan DITOLAK | `order_items` |
| Kontribusi kategori | `subtotal` per `products.category` / total | `order_items`, `products` |
| Blok waktu | Pesanan per blok memakai jam dari `created_at` (UTC, sesuai kamus data di `analytics/README.md`) | `orders.created_at` |
| Pasangan menu | Jumlah pesanan yang memuat kedua menu; support, confidence, lift | `order_items` per `order_id` |
| Produk berkinerja rendah | Produk aktif dengan total `quantity` di 20% terbawah toko; rasio = pembelian / `VIEW` | `order_items`, `event_interaksi`, `products.is_active` |

## 5. Satu saran tindak lanjut per toko (aturan usulan)
Urutan aturan; yang pertama terpenuhi dipakai. Ambang final ditetapkan setelah dasbor diuji pada data ini.
1. Ada pasangan menu muncul ≥ 3 kali (Q5): *"Tawarkan paket combo X + Y."*
2. Blok waktu terbanyak jelas melebihi rata-rata blok (Q3): *"Unggah promosi menjelang blok ramai."*
3. Ada produk berkinerja rendah (Q6): *"Promosikan atau perbaiki tampilan produk Z."*
4. Riwayat tidak cukup: *"Data belum tersedia"*, tanpa saran.

## 6. Validasi dan keterbatasan
- **Validasi:** angka dasbor harus sama dengan query langsung ke database (Uji #10 Project Plan), diuji pada Pizza Gaza, toko tanpa riwayat, dan dua toko berbeda (isolasi data).
- **Data dummy:** pola jam ramai dan ko-okurensi dibentuk generator, sehingga mencerminkan aturan generator, bukan perilaku pelanggan nyata. Ditulis di laporan dan UI ("data simulasi").
- **Asosiatif, bukan kausal.**
- **Tidak ada** alasan penolakan, data biaya/laba, dan pelanggan berulang (tiap pesanan punya `sesi_id` unik): penyebab penolakan, profit, dan loyalitas di luar cakupan.
- Penjualan antar-produk nyaris merata; insight yang muncul cenderung datar. Ini keterbatasan data dummy, bukan temuan bisnis.

## 7. Catatan yang perlu diputuskan atau ditinjau tim
1. **Filter periode bergantung pada waktu sekarang.** Service analitik menghitung mundur dari waktu saat ini, sedangkan tanggal data tetap (19 Okt–18 Nov) dan `seed_database.py` tidak menggesernya. Dari kode, filter 7 hari hanya mencakup data 17–18 Nov (hari ini sudah hampir kosong), dan filter 30 hari akan kosong sekitar 18 Des (masa demo dan pengumpulan final). Perlu diputuskan: periode dihitung mundur dari pesanan terakhir toko, atau tanggal data digeser saat seeding. (Dari membaca kode; belum diuji.)
2. Akun dummy `Kiki Gaza` mirip nama PIC di Project Plan; alamat pelanggan memakai jalan nyata di Malang. Sebaiknya generik.
3. 37 dari 300 pesanan (12%) berstatus MENUNGGU_KONFIRMASI pada data berumur sampai 30 hari; ikut dihitung dalam omzet sesuai definisi saat ini. Perlu dicatat di dokumentasi data.
4. Nama kategori di dataset JSON (`Beverages`, `Sides`) berbeda dari contoh di README (`Minuman`).

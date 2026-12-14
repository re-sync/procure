# Laporan Analisis Pola Pesanan: Procura (Tim A26-CS051)

Versi 1.1 (draf), Desember 2026. Penyusun: Arthur Pendragon (Data Science).

Laporan ini menjawab enam pertanyaan bisnis di `docs/pertanyaan_bisnis.md` memakai data dummy tim. Semua angka dihitung di notebook `analytics/notebooks/laporan_analisis.ipynb`; bila laporan ini berbeda dengan notebook, notebook yang berlaku.

**Seluruh data adalah data dummy/sintetis, bukan data operasional nyata Pizza Gaza.** Pola yang terlihat (jam ramai, pasangan menu, sebaran penjualan) dibentuk oleh aturan generator. Karena itu hasil di sini menunjukkan bahwa analisis dan dasbor bekerja benar, bukan menggambarkan perilaku pelanggan nyata.

## 1. Ringkasan

- **Data:** `analytics/data/synthetic_dataset.json`, 300 pesanan dari 2 toko dalam 30 hari (19 Okt–18 Nov 2026).
- **Pesanan paling ramai di blok Malam (18–23 WIB):** 41% pesanan valid Pizza Gaza dan 35% Dapur Frozen Mitra.
- **Penjualan antarmenu hampir merata.** Di Pizza Gaza, 10 menu teratas hanya mencakup 21,9% porsi, dan 105 dari 106 menu pernah terjual.
- **Bukti paket combo lemah.** Pizza Gaza tidak punya pasangan menu yang muncul 3 kali. Dapur Frozen Mitra punya 2 pasangan yang muncul tepat 3 kali.
- **Penolakan rendah:** 16 dari 300 pesanan (5,3%), senilai Rp 2.665.000.
- **Omzet hanya menghitung pesanan selesai**, sama dengan dasbor. Pola permintaan (jumlah pesanan, menu terlaris, jam ramai, pasangan menu) tetap memakai pesanan valid. Omzet kedua toko: Rp 34.359.000 dari pesanan selesai, dibanding Rp 48.424.000 bila semua pesanan valid dihitung.
- **Validasi:** 24 cek silang antara hitungan notebook dan fungsi dasbor semuanya cocok, jadi angka yang tampil di dasbor dihitung dengan definisi yang sama.

## 2. Masalah UMKM dan peran data

Masalah dan peran data dijelaskan di `docs/pertanyaan_bisnis.md` bagian 1. Singkatnya: seller kecil seperti Pizza Gaza mencatat pesanan secara manual lewat WhatsApp, sehingga sulit menilai penjualannya sendiri. Data dipakai untuk mengubah pencatatan itu menjadi riwayat pesanan per toko, meringkas polanya di dasbor seller beserta saran tindak lanjut, dan menjadi bahan fitur AI.

## 3. Pertanyaan bisnis

| # | Pertanyaan | Keputusan seller |
|---|---|---|
| Q1 | Bagaimana omzet dan pesanan 7 hari terakhir dibanding 7 hari sebelumnya? | Menilai penjualan naik atau turun |
| Q2 | Kategori dan menu apa yang paling besar kontribusinya? | Menu andalan dan stok prioritas |
| Q3 | Pada blok waktu dan hari apa pesanan paling ramai? | Jam operasional, persiapan stok, waktu promosi |
| Q4 | Berapa pesanan dan nilai rupiah yang hilang karena ditolak? | Memperbarui stok di aplikasi atau menyesuaikan kapasitas |
| Q5 | Pasangan menu apa yang dibeli bersamaan, dan seberapa kuat buktinya? | Ide paket combo |
| Q6 | Produk aktif mana yang penjualannya di 20% terbawah toko? | Produk untuk dipromosikan, diperbaiki tampilannya, atau dinonaktifkan |

Definisi tiap indikator ada di `docs/pertanyaan_bisnis.md` bagian 4.

## 4. Data dan pengolahan data

### 4.1 Sumber data (gathering)

| Data | Cara pembuatan | Dipakai untuk |
|---|---|---|
| `analytics/data/synthetic_dataset.json` | Generator `analytics/scripts/generate_synthetic_data.py`, memakai katalog referensi `analytics/data/menu_pizza_gaza.json` | Data resmi laporan ini |
| Data demo di `backend/procura.db` | Seeder `backend/scripts/seed_realistic_3months.py` (1 toko demo, 8 produk, 180 pesanan, tanggal mundur dari hari seeder dijalankan) | Tampilan dasbor saat demo dan pelatihan model rekomendasi tim AI |

Isi data resmi:

| Aspek | Nilai |
|---|---|
| Toko | Pizza Gaza (238 pesanan, 106 produk, 6 kategori) dan Dapur Frozen Mitra (62 pesanan, 15 produk, 1 kategori) |
| Pesanan / item / event | 300 / 585 / 1.500 |
| Rentang (WIB) | 19 Okt 2026 07.54 sampai 18 Nov 2026 20.00 |
| Status | SELESAI 198, DIKONFIRMASI 49, MENUNGGU_KONFIRMASI 37, DITOLAK 16 |

Dua istilah dipakai di seluruh laporan: **pesanan valid** = semua pesanan kecuali Ditolak (284), dipakai untuk pola permintaan; **pesanan selesai** = berstatus SELESAI (198), dipakai untuk angka uang (omzet).

Angka di laporan ini tidak sama dengan angka di dasbor demo, karena dasbor demo memakai data seeder.

### 4.2 Penilaian data (assessing)

Data diperiksa dengan 39 cek di notebook (bagian "Penilaian data"). Setiap cek menghitung jumlah baris yang bermasalah.

| Kelompok | Yang dicek | Hasil |
|---|---|---|
| Struktur | Kolom tiap tabel JSON sama dengan kolom tabel database (6 tabel) | **Temuan:** tabel `stores` di database punya 6 kolom yang tidak ada di JSON; 5 tabel lain lolos |
| Kelengkapan | Nilai kosong di kolom wajib (kolom opsional seperti `notes` dan `description` boleh kosong) | Lolos semua |
| Duplikat | `id` ganda di 6 tabel, `sesi_id` dipakai lebih dari satu pesanan, produk sama muncul dua baris dalam satu pesanan | Lolos semua |
| Relasi | Item ke pesanan dan produk, pesanan/produk/event ke toko, event ke produk, item atau event berisi produk toko lain, pesanan tanpa item | Lolos semua |
| Konsistensi | `subtotal` = harga saat beli × porsi, `total_amount` = jumlah `subtotal`, porsi/harga/total > 0, stok tidak negatif, harga dan nama saat beli sama dengan data produk | Lolos semua |
| Nilai | Status pesanan dan jenis event sesuai enum aplikasi | Lolos semua |
| Waktu | `created_at` terbaca dan bertanda UTC, pesanan tidak dibuat sebelum event pertama sesinya | Lolos semua |
| Waktu | Pesanan yang sesinya punya event | **Temuan:** 75 dari 300 pesanan (25%) tidak punya event sama sekali |

Rincian temuan: ini disengaja oleh generator, yang hanya menautkan 75% pesanan ke sesi berisi event (`generate_synthetic_data.py`, `num_linked_orders`); sisanya meniru pembeli yang langsung memesan tanpa jejak interaksi. Pada pesanan yang sesinya masih punya event, setiap produk yang dibeli punya event VIEW (437 dari 437 item). Selain itu ada 31 dari 256 sesi yang hanya melihat tanpa membeli.

Temuan kolom `stores`: `tagline`, `description`, `theme`, `promo`, `instagram`, dan `categories` ditambahkan ke tabel toko untuk fitur pengaturan tampilan toko, setelah dataset dibuat. Keenam kolom itu opsional dan kosong bila tidak diisi, dan tidak dipakai di analisis mana pun, jadi dataset tetap bisa dimuat dan hasilnya tidak berubah.

### 4.3 Pembersihan data (cleaning)

Tidak ada baris yang dibuang atau diubah; hasil penilaian di atas menjadi buktinya. Penanganan yang dipakai:
- **Pesanan tanpa event tetap dipakai.** Pesanannya sendiri lengkap dan konsisten (item, total, status, waktu), dan Q1–Q5 hanya memakai data pesanan. Membuang 75 pesanan akan mengubah omzet dan pola tanpa alasan yang berkaitan dengan transaksinya.
- **Dampaknya dibatasi di Q6.** Jumlah VIEW dipakai Q6 hanya sebagai keterangan dan urutan kedua, sehingga produk yang dibeli pada pesanan tanpa event tampak lebih jarang dilihat. Hal ini dicatat di Q6 dan bagian keterbatasan.
- **Zona waktu:** database menyimpan UTC, analisis memakai WIB (UTC+7). Konversi dilakukan saat menghitung; nilai `created_at` di data tidak diubah.

## 5. Hasil analisis

### Q1. Pembanding 7 hari

Dasbor membandingkan 7 hari penuh terakhir (kemarin dan 6 tanggal sebelumnya) dengan 7 hari penuh sebelumnya. Hari ini tidak dihitung karena belum selesai. Data ini berhenti pada 18 Nov, jadi laporan memakai **tanggal acuan 19 Nov 2026**, seolah-olah dasbor dibuka hari itu: 12–18 Nov dibanding 5–11 Nov. Omzet memakai pesanan selesai.

| Toko | Omzet 12–18 Nov | Omzet 5–11 Nov | Selisih | Pesanan selesai | Pesanan valid |
|---|---|---|---|---|---|
| Pizza Gaza | Rp 4.928.000 | Rp 6.294.000 | turun Rp 1.366.000 (21,7%) | 29 vs 34 | 44 vs 52 |
| Dapur Frozen Mitra | Rp 1.383.000 | Rp 513.000 | naik Rp 870.000 (169,6%) | 11 vs 6 | 15 vs 8 |

**Makna bagi seller:** kartu ini memberi tanda cepat apakah minggu lalu lebih baik atau lebih buruk. Kenaikan 169,6% di Dapur Frozen Mitra hanya berasal dari 6 menjadi 11 pesanan selesai, sehingga pada toko kecil persentase mudah melonjak. Angka rupiah dan jumlah pesanan perlu dibaca bersama persennya.

### Q2. Kategori dan menu

Omzet per kategori Pizza Gaza, seluruh periode (omzet dari pesanan selesai, porsi dari pesanan valid):

| Kategori | Omzet | Bagian omzet | Porsi |
|---|---|---|---|
| Pizza | Rp 8.664.000 | 30,4% | 160 |
| Frozen Food | Rp 5.705.000 | 20,0% | 146 |
| Pasta | Rp 4.807.000 | 16,9% | 116 |
| Calzone | Rp 3.975.000 | 13,9% | 85 |
| Sides | Rp 3.535.000 | 12,4% | 159 |
| Beverages | Rp 1.828.000 | 6,4% | 110 |

Total omzet Pizza Gaza Rp 28.514.000. Dapur Frozen Mitra hanya punya kategori Frozen Food (Rp 5.845.000).

Menu terlaris Pizza Gaza adalah Fusilli Creamy Chicken Mushroom Pesto (21 porsi), dengan median 7 porsi per menu. Di Dapur Frozen Mitra dua menu sama-sama 23 porsi.

**Makna bagi seller:** kategori Pizza menyumbang hampir sepertiga omzet, jadi stok bahan pizza paling layak diprioritaskan. Selisih antarmenu kecil, sehingga belum ada satu menu yang jelas menjadi andalan.

### Q3. Blok waktu dan hari

| Toko | Pagi | Siang | Sore | Malam | Dini hari | Total valid |
|---|---|---|---|---|---|---|
| Pizza Gaza | 30 | 58 | 38 | 92 | 6 | 224 |
| Dapur Frozen Mitra | 7 | 20 | 10 | 21 | 2 | 60 |

Blok Malam paling ramai di kedua toko: 92 dari 224 pesanan valid (41%) di Pizza Gaza dan 21 dari 60 (35%) di Dapur Frozen Mitra. Per hari, rata-rata pesanan valid Pizza Gaza berkisar 5,2 (Kamis) sampai 10,0 (Selasa) per tanggal. Setiap hari hanya muncul 4–5 kali dalam rentang data, sehingga selisih antarhari belum bisa dibaca sebagai pola.

**Makna bagi seller:** persiapan stok dan unggahan promosi sebaiknya dilakukan sebelum pukul 18.00 WIB. Pola blok waktu ini dibentuk generator (bobot jam 12–14 dan 18–21).

### Q4. Pesanan ditolak

| Toko | Ditolak | Nilai pesanan ditolak |
|---|---|---|
| Pizza Gaza | 14 dari 238 (5,9%) | Rp 2.449.000 (5,7% dari nilai semua pesanan) |
| Dapur Frozen Mitra | 2 dari 62 (3,2%) | Rp 216.000 (2,6%) |
| Semua toko | 16 dari 300 (5,3%) | Rp 2.665.000 (5,2%) |

**Makna bagi seller:** kedua toko jauh di bawah 20%, ambang aturan penolakan di API (bagian 6). Checkout sudah menolak otomatis pesanan yang melebihi stok di aplikasi, jadi penolakan manual menandakan stok di aplikasi tidak sesuai stok nyata atau seller tidak sanggup melayani. Data tidak mencatat alasan penolakan, sehingga penyebabnya tidak bisa dipisahkan.

### Q5. Pasangan menu

| Toko | Pesanan valid dengan ≥ 2 menu | Pasangan berbeda | Pasangan ≥ 3 kali |
|---|---|---|---|
| Pizza Gaza | 141 dari 224 | 269 | 0 (terbanyak 2 kali) |
| Dapur Frozen Mitra | 40 dari 60 | 53 | 2 |

Dua pasangan Dapur Frozen Mitra yang lolos ambang: Frozen Bakso Sapi Urat Malang + Frozen Otak-Otak Ikan Tenggiri Goreng, serta Frozen Kebab Daging Sapi Mini + Frozen Rolade Daging Sapi Wortel, masing-masing 3 pesanan.

**Makna bagi seller:** pada data ini paket combo belum punya dasar kuat di Pizza Gaza. Di Dapur Frozen Mitra, 3 kemunculan dari 60 pesanan baru cukup untuk dicoba, belum untuk disimpulkan. Support, confidence, dan lift tidak dihitung karena jumlah kemunculannya terlalu kecil.

### Q6. Produk berkinerja relatif rendah

| Toko | Produk aktif | Batas 20% terbawah | Masuk daftar | Paling bawah |
|---|---|---|---|---|
| Pizza Gaza | 106 | ≤ 4 porsi | 28 | Pizza Super Supreme Gaza (0 porsi, dilihat 6 kali) |
| Dapur Frozen Mitra | 15 | ≤ 11 porsi | 4 | Frozen Pempek Palembang Campur Cuko Asli (Isi 10) (7 porsi, dilihat 13 kali) |

Daftar memuat lebih dari 20% produk karena produk dengan porsi sama dengan batas ikut masuk. Porsi dan jumlah dilihat bergerak searah tetapi tidak kuat (korelasi Spearman 0,53 di Pizza Gaza, 0,44 di Dapur Frozen Mitra). Rasio beli/lihat tidak dipakai karena generator membuat event lihat untuk setiap produk yang dibeli, dan 25% pesanan tidak punya event sama sekali (bagian 4.2).

**Makna bagi seller:** daftar ini adalah urutan relatif di dalam toko. Produk dengan porsi rendah tetapi sering dilihat lebih layak diperbaiki tampilannya atau harganya daripada langsung dinonaktifkan.

## 6. Saran tindak lanjut per toko

Halaman Ringkasan menampilkan sampai tiga saran untuk seluruh toko dan seluruh riwayat (tidak ikut filter): jam ramai, paket combo (pasangan menu ≥ 3 kali), dan satu menu yang perlu dicek dari daftar 20% terbawah. Saran jam ramai dan menu baru muncul setelah toko punya 20 pesanan valid (`docs/pertanyaan_bisnis.md` bagian 5). Pada seluruh periode:

| Toko | Pesanan valid | Saran yang tampil |
|---|---|---|
| Pizza Gaza | 224 | Jam ramai Malam (41%); periksa Pizza Super Supreme Gaza |
| Dapur Frozen Mitra | 60 | Jam ramai Malam (35%); paket combo Frozen Bakso Sapi Urat Malang + Frozen Otak-Otak Ikan Tenggiri Goreng; periksa Frozen Pempek Palembang Campur Cuko Asli |

Pizza Gaza tidak mendapat saran combo karena tidak ada pasangan yang muncul 3 kali (Q5). API juga masih mengirim satu saran per toko (`actionable_insight`, 6 aturan berurutan) yang tidak lagi ditampilkan; hasilnya tetap dicek di notebook (Pizza Gaza aturan 4, Dapur Frozen Mitra aturan 3).

Rekomendasi pengembangan yang muncul dari analisis ini:
1. Catat alasan saat seller menolak pesanan (stok habis, di luar jangkauan, kapasitas penuh), supaya Q4 bisa menunjuk penyebab.
2. Bila dua menu seri sebagai terlaris, beri tanda di Ringkasan. Kartu Ringkasan menampilkan satu nama (menu seri diurutkan menurut nama, jadi Dapur Frozen Mitra menampilkan Frozen Otak-Otak Ikan Tenggiri Goreng), sedangkan menu seri lainnya baru terlihat di daftar 3 terlaris halaman Analisis.
3. Saran combo baru diberikan setelah datanya cukup besar. Ambang 3 kali cocok untuk toko kecil, tetapi tetap tipis.
4. Minta seller menandai pesanan Selesai setelah diantar. Omzet hanya menghitung pesanan selesai, jadi pesanan yang lupa ditandai membuat omzet tampak lebih kecil.

## 7. Hasil untuk tim lain

Cara memakai endpoint analitik dan arti setiap field ada di `docs/serah_terima_analitik.md`. Notebook ini juga bisa dipakai untuk mengecek angka dasbor bila definisi indikator berubah.

## 8. Validasi

| Cek | Hasil |
|---|---|
| Notebook dibandingkan dengan fungsi dasbor (`get_seller_summary`, `get_seller_deep_dive`, `_compare_last_7_days`) pada data yang sama, dimuat ke SQLite sementara di memori | 24 dari 24 cocok: pembanding 7 hari (omzet pesanan selesai, jumlah pesanan valid dan selesai), menu terlaris, 3 menu terlaris, omzet tiap kategori, total omzet, 35 sel heatmap per toko, tingkat penolakan, jumlah per status, 10 pasangan teratas, daftar produk terbawah, saran Ringkasan, dan kalimat `actionable_insight` di API |
| Pembanding 7 hari dengan definisi 7 hari penuh | Sama dengan tabel Q1 |
| Saran Ringkasan | Notebook meniru aturan `buildWeeklyTodos` dan menghitungnya dari pandas dan dari keluaran API; keduanya sama. Ini memastikan masukan saran benar. Logika fungsi frontend itu sendiri diuji di `frontend/tests/dasbor_saran.test.js` |
| Isolasi data antartoko | 25/25 permintaan API dan 12/12 tes, lihat `docs/test_reports/uji_isolasi_dua_toko.md` |
| Angka di `docs/pertanyaan_bisnis.md` | Sama dengan hasil notebook |
| Kualitas data (bagian 4.2) | 37 dari 39 cek lolos; 2 temuan dijelaskan, tidak ada baris yang dibuang |

## 9. Keterbatasan

- Pola jam ramai, pasangan menu, dan sebaran penjualan dibentuk generator. Hasilnya tidak boleh dibaca sebagai perilaku pelanggan Pizza Gaza.
- Data hanya 30 hari dan 300 pesanan. Rincian per minggu, per hari, atau per menu memuat sedikit pesanan, sehingga persen mudah bergeser.
- 75 dari 300 pesanan sengaja dibuat tanpa event interaksi oleh generator, sehingga jumlah VIEW per produk lebih rendah dari jumlah pembeliannya.
- Alasan penolakan, biaya dan laba, serta pelanggan berulang tidak tersedia (setiap pesanan punya sesi unik).
- Di data sintetis status pesanan tidak bergantung pada umurnya. Dari 86 pesanan yang belum selesai (Menunggu Konfirmasi atau Dikonfirmasi), 47 berumur lebih dari 14 hari pada tanggal acuan, sehingga omzet pesanan selesai turun hampir merata di semua periode. Di aplikasi nyata, pesanan yang belum selesai biasanya pesanan beberapa hari terakhir, sehingga omzet minggu terakhir akan tampak lebih rendah dari minggu sebelumnya.
- Hasil bersifat asosiatif. Tidak ada klaim bahwa saran di dasbor menaikkan omzet.
- Nama dan nomor telepon pelanggan di data dummy fiktif. Katalog referensi `menu_pizza_gaza.json` hanya untuk keperluan internal, sehingga repo tetap privat.

## 10. Cara mengulang

1. Siapkan Python 3.12 dan pasang paket dari `backend/requirements.txt`, ditambah `jupyter` dan `matplotlib`.
2. Buka `analytics/notebooks/laporan_analisis.ipynb` dari folder mana pun di dalam repo, lalu jalankan semua sel. Notebook tidak menulis file dan tidak menyentuh `backend/procura.db`.
3. Sel terakhir mencetak jumlah cek silang yang cocok.

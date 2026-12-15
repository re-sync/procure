# Laporan Uji Dasbor Seller (Uji #10 dan sebagian Uji #7)

Issue #13: menguji data dan dasbor pada seluruh skenario, termasuk toko tanpa riwayat dan isolasi antartoko. Uji dijalankan pada tampilan dasbor final (desain baru PR #41, omzet pesanan selesai PR #43).

| | |
|---|---|
| Tanggal | 14 Desember 2026, 21.05–21.45 WIB |
| Kode yang diuji | `main` terbaru (`b653391`, sesudah PR #38, #39, #41, #43, #44) digabung dengan dua skrip uji di branch `ds/uji-dasbor` (commit gabungan `01e88e8`) |
| Cek ulang | 15 Desember 2026, sesudah PR #46 dan #47 (`main` `385959e`, commit gabungan `31b93aa`): bagian 10 |
| Lingkungan | Lokal, Python 3.12. Uji skrip memanggil API lewat `TestClient` FastAPI (tanpa server dan tanpa jaringan). Uji browser memakai server lokal (`127.0.0.1`) dan browser bawaan aplikasi desktop, lebar 1280 px dan 375 px |
| Data | Data simulasi, bukan data penjualan asli. Database demo yang diisi `backend/scripts/seed_realistic_3months.py` pada 14 Des 2026 (toko `reseller-contoh`: 180 pesanan, 8 produk, 4 kategori). Uji skrip memakai salinan database; uji browser kelompok C memakai satu toko uji sementara yang dihapus lagi setelah uji |

Ringkasan hasil:

| Kelompok | Cara | Hasil |
|---|---|---|
| A. Angka dasbor = query basis data | Skrip | 264 dari 264 cek cocok |
| C-01, D, E. Toko baru, akses, isolasi, batas waktu WIB | Skrip | 37 dari 37 uji lulus |
| B. Filter di browser dan input filter salah | Browser + API | 6 dari 6 lulus |
| C-02 s.d. C-05. Toko dengan data sedikit | Browser | 4 dari 4 lulus, 2 catatan kata-kata |
| F. Tampilan | Browser | F-01, F-02, F-04 lulus (F-01 dengan 1 temuan kontras); F-03 lulus sebagian |

## 1. Cara uji

Dua skrip di `analytics/scripts/` dijalankan dari root repo. Keduanya bisa diulang kapan saja dan keluar dengan kode 0 bila semua lulus.

1. **`cek_angka_dasbor.py`** (kelompok A, hanya membaca). Skrip membandingkan respons API dasbor dengan hitungan ulang yang **tidak memakai** `backend/app/modules/analytics/service.py`: baris mentah diambil dengan SQL, lalu dihitung dengan Python biasa mengikuti definisi di `docs/pertanyaan_bisnis.md`. Semua kombinasi filter dicek: periode {semua, 7, 30, 90 hari} × kategori {semua, Camilan, Makanan, Minuman, Pizza} = 20 kombinasi.
   ```
   python -X utf8 analytics/scripts/cek_angka_dasbor.py --db <salinan.db> --slug reseller-contoh
   ```
2. **`uji_akses_dan_waktu.py`** (kelompok C-01, D, E, mengubah database). Skrip mendaftarkan toko B (toko baru) dan toko C (7 pesanan pada jam batas) lewat API, lalu menguji akses tanpa token, isolasi antartoko, dan batas jam serta tanggal WIB. Akun uji dibuat acak; kata sandinya tidak dicetak dan tidak disimpan. Jalankan pada salinan database lain, bukan salinan yang dipakai skrip pertama.
   ```
   python -X utf8 analytics/scripts/uji_akses_dan_waktu.py --db <salinan_lain.db>
   ```
3. **Uji browser** (kelompok B, C-02 s.d. C-05, F) dijalankan manual pada server lokal. Isi halaman dibaca dari teks halaman dan dicocokkan dengan angka kelompok A; tangkapan layar dipakai untuk mode terang dan gelap.

## 2. Hasil kelompok A: angka dasbor cocok dengan query basis data

**Hasil: 264 dari 264 cek cocok.**

| ID | Yang dicocokkan | Cek | Cocok |
|---|---|---|---|
| A-01 | Total pesanan, pesanan menunggu, pesanan selesai | 60 | 60 |
| A-02 | Omzet dari pesanan Selesai; dengan kategori, subtotal item kategori itu saja | 20 | 20 |
| A-03 | Tingkat penolakan (persen, satu desimal) | 20 | 20 |
| A-04 | Menu terlaris (porsi terbanyak pada pesanan valid) | 20 | 20 |
| A-05 | Tren harian: jumlah hari, tanggal WIB, omzet pesanan selesai dan jumlah pesanan valid per hari | 20 | 20 |
| A-06 | Distribusi 24 jam WIB | 20 | 20 |
| A-07 | Produk berkinerja rendah (20% terbawah, termasuk yang belum terjual) | 20 | 20 |
| A-08 | Pembanding 7 hari penuh sampai kemarin: rentang tanggal, omzet pesanan selesai, jumlah pesanan valid dan selesai | 8 | 8 |
| A-09 | Analisis: heatmap 35 sel (total = pesanan valid) dan 10 pasangan menu teratas dengan ambang combo ≥ 3 | 8 | 8 |
| A-10 | Saran tindak lanjut di API (`actionable_insight`) memakai aturan yang benar | 4 | 4 |
| A-11 | Jumlah pesanan per status (`status_counts`) | 20 | 20 |
| A-12 | 3 menu terlaris (`top_products`): nama, porsi, jumlah dilihat, urutan porsi lalu nama | 20 | 20 |
| A-13 | Tanggal pesanan valid pertama dan terakhir (`first_order_date`, `last_order_date`) | 20 | 20 |
| A-14 | Kartu "Minggu ini" (`week_trend`): 7 hari penuh + hari ini, omzet pesanan selesai, jumlah pesanan valid | 4 | 4 |

A-08, A-09, A-10, dan A-14 dicek per periode saja (4 periode), karena keempatnya selalu dihitung untuk seluruh toko.

Cek omzet memang bisa membedakan definisi: pada database ini omzet pesanan selesai Rp 10.104.000, sedangkan bila semua pesanan yang tidak ditolak dihitung Rp 11.567.000. API memberi angka pertama.

## 3. Hasil kelompok C-01, D, dan E: akses, isolasi, dan batas waktu

**Hasil: 37 dari 37 uji lulus.**

| No | ID | Uji | Harapan | Hasil | Lulus |
|---|---|---|---|---|---|
| 1 | D-01 | summary tanpa token | 401 | 401 | Ya |
| 2 | D-01 | summary dengan token rusak | 401 | 401 | Ya |
| 3 | D-04 | summary dengan token kedaluwarsa | 401 | 401 | Ya |
| 4 | D-01 | deep-dive tanpa token | 401 | 401 | Ya |
| 5 | D-01 | deep-dive dengan token rusak | 401 | 401 | Ya |
| 6 | D-04 | deep-dive dengan token kedaluwarsa | 401 | 401 | Ya |
| 7 | C-01 | Ringkasan toko B baru (0 produk, 0 pesanan) | semua 0, tanpa error | pesanan 0, omzet 0, saran "Belum ada pesanan masuk pada periode ini..." | Ya |
| 8 | D-02 | Pembeli checkout ke toko B | 201 | 201 | Ya |
| 9 | D-02 | Ringkasan B hanya data B (pesanan masih Menunggu) | 1 pesanan, omzet 0, kategori ['Uji'] | 1 pesanan, omzet 0, kategori ['Uji'] | Ya |
| 10 | D-02 | Ringkasan B dengan filter `days=7` | 1 pesanan (tanpa data A) | 1 | Ya |
| 11 | D-02 | Ringkasan B dengan filter `days=30` | 1 pesanan (tanpa data A) | 1 | Ya |
| 12 | D-02 | Ringkasan B dengan filter `category=Pizza` | 0 pesanan (tanpa data A) | 0 | Ya |
| 13 | D-02 | Analisis B tanpa produk A | heatmap 1, produk A 0 | heatmap 1, produk A 0 | Ya |
| 14 | D-03 | B melihat daftar produknya | tanpa produk A | produk A ikut: 0 | Ya |
| 15 | D-03 | B membuka detail produk A | 404 | 404 | Ya |
| 16 | D-03 | B mengubah produk A | 403/404, nama A tetap | 404, nama A tetap | Ya |
| 17 | D-03 | B menghapus produk A | 403/404, produk A masih ada | 404, A membuka: 200 | Ya |
| 18 | D-03 | B melihat daftar pesanannya | hanya pesanan B | pesanan A ikut: 0 | Ya |
| 19 | D-03 | B menolak pesanan A | 403, status A tetap | 403, status: MENUNGGU_KONFIRMASI | Ya |
| 20 | D-03 | A menolak pesanan B | 403, status B tetap | 403, status: MENUNGGU_KONFIRMASI | Ya |
| 21 | D-02 | Ringkasan B setelah B menandai pesanannya Selesai | 1 pesanan, omzet 12000 | 1 pesanan, omzet 12000 | Ya |
| 22 | D-03 | Checkout ke toko A dengan produk B | 400 | 400 | Ya |
| 23 | D-03 | Event VIEW toko A untuk produk B | 404 | 404 | Ya |
| 24 | D-03 | Etalase A dan etalase B | tidak saling memuat produk | irisan 0 | Ya |
| 25 | D-03 | Rekomendasi etalase B | tanpa produk A | 200, produk A: 0 | Ya |
| 26 | D-03 | B membuat promosi atas nama toko A | 403 | 403 | Ya |
| 27 | D-03 | B membuat promosi untuk produk A | 403/404 | 403 | Ya |
| 28 | D-02 | Ringkasan A setelah B punya data | sama persis dengan sebelum uji | pesanan 180 (awal 180), omzet 10104000 | Ya |
| 29 | D-02 | Analisis A setelah B punya data | sama persis dengan sebelum uji | dibandingkan utuh | Ya |
| 30 | E-01 | Pesanan 23.30 WIB (16.30 UTC) masuk jam 23; pesanan ditolak tidak dihitung | jam 0: 3, jam 23: 3 | {0: 3, 23: 3} | Ya |
| 31 | E-02 | Tanggal tren memakai WIB (00.30 WIB = 17.30 UTC hari sebelumnya) | 08-12: 1, 12-12: 1, 13-12: 2, 14-12: 1 | sama | Ya |
| 32 | E-02 | Heatmap: hari dan blok WIB (23.xx dan 00.xx = Dini Hari) | Sabtu 1, Minggu 2, Senin 2, Selasa 1 (Dini Hari) | sama | Ya |
| 33 | E-03 | Batas filter 1 hari (hanya 00.00 hari ini; 23.59.59 kemarin tidak) | 1 pesanan | 1 | Ya |
| 34 | E-03 | Batas filter 7 hari (00.00 enam hari lalu masuk; 23.59.59 tujuh hari lalu tidak) | 6 pesanan | 6 | Ya |
| 35 | E-03 | Penolakan 7 hari (1 dari 6) | 16.7 | 16.7 | Ya |
| 36 | E-04 | Pembanding 7 hari penuh: 00.00 WIB tujuh hari lalu s.d. 00.00 WIB hari ini (pesanan 00.00 hari ini tidak masuk) | 07-12 00.00 s.d. 14-12 00.00, ini 5, lalu 0 | sama | Ya |
| 37 | E-05 | Kartu "Minggu ini": 8 tanggal WIB, hari ini di akhir | 07-12: 1, 08-12: 1, 12-12: 1, 13-12: 2, 14-12: 1 | sama | Ya |

Uji 9 dan 21 menunjukkan definisi omzet: pesanan baru belum menambah omzet sampai seller menandainya Selesai. Rentang E-04 dicek terhadap jam yang ditetapkan di skrip, bukan terhadap rentang yang dilaporkan API.

## 4. Hasil kelompok B: filter di browser

Toko `reseller-contoh`, lebar 1280 px.

| ID | Uji | Hasil | Lulus |
|---|---|---|---|
| B-01 | Ganti periode semua → 7 → 30 → 90 hari di Ringkasan | Omzet Rp 10.104.000 / Rp 624.000 / Rp 2.666.000 / Rp 10.104.000, sama dengan kelompok A. Keterangan "Mengikuti filter" dan tautan "Lihat riwayat" (`days=all/7/30/90`) ikut berubah. Di Analisis, heatmap dan kartu jam ramai berubah dari 162 ke 47 pesanan valid (30 hari) | Ya |
| B-02 | Pilih kategori | Angka Ringkasan mengikuti kategori (Pizza, semua waktu: Rp 4.148.000); tombol "Lihat riwayat" disembunyikan karena Riwayat Penjualan tidak punya filter kategori; kartu "Minggu ini" tetap seluruh toko | Ya |
| B-03 | Periode + kategori bersamaan (7 hari, Pizza) | Rp 376.000, menu terlaris Pizza Meat Lovers; sama dengan API | Ya |
| B-04 | Kategori yang tidak ada (`category=Tidakada`) | Ringkasan 200, pesanan 0, omzet 0. Analisis tidak punya filter kategori, jadi parameter ini diabaikan (sesuai rancangan) | Ya |
| B-05 | `days=0`, `days=400`, `days=-7`, `days=abc` | 422 dengan pesan validasi; `days=365` diterima | Ya |
| B-06 | Tombol "Segarkan data" | Ringkasan (dengan filter), ringkasan seluruh toko, dan analisis dimuat ulang; filter 7 hari / Pizza tetap | Ya |

## 5. Hasil kelompok C-02 s.d. C-05: toko dengan data sedikit

Satu toko uji sementara (2 produk aktif, kategori "Uji"), isinya diubah antar-skenario lewat API.

| ID | Keadaan | Hasil | Lulus |
|---|---|---|---|
| C-02 | Ada produk, 0 pesanan | Omzet Rp 0, menu terlaris "Belum ada", status "Belum ada pesanan pada periode ini", tiga langkah awal untuk toko baru. Analisis: semua kartu berisi teks kosong, "Perlu dicek" kosong | Ya |
| C-03 | Hanya 1 pesanan, ditolak | Omzet Rp 0, batang status Ditolak 1 (100%), grafik jam "Belum ada pesanan valid". Analisis "Perlu dicek" memuat kedua produk (0 terjual) | Ya, dengan catatan 1 |
| C-04 | 1 pesanan valid berisi 1 produk (masih Menunggu) | Omzet Rp 0 dari 0 pesanan selesai dan 1 pesanan tidak ditolak; Perlu dikonfirmasi 1; saran "Datanya masih sedikit". Analisis: heatmap 1 sel (Senin malam), tabel pasangan menu kosong dengan teks penjelas, terlaris Produk Uji Dua 1 porsi | Ya, dengan catatan 2 |
| C-05 | Toko tanpa pesanan dengan filter 7 hari, 30 hari + Uji, semua waktu + Uji; Analisis 7 hari | Tanpa error; teks kosong menyebut filter ("Belum ada pesanan pada filter ini") | Ya |

Catatan:
1. Pada C-03 Ringkasan menulis "Belum ada pesanan" (kartu menu terlaris dan langkah awal), padahal ada satu pesanan yang ditolak. Angkanya benar; kalimatnya kurang tepat.
2. Pada C-04 kartu "Hari tersibuk" menulis "Senin dengan 1 pesanan (100% dari seminggu)" tanpa peringatan data sedikit, sedangkan kartu "Waktu paling ramai" di sebelahnya sudah memberi peringatan di bawah 20 pesanan.

## 6. Hasil kelompok F: tampilan

| ID | Uji | Hasil | Lulus |
|---|---|---|---|
| F-01 | Mode terang dan gelap, dua halaman | Semua teks terbaca, termasuk nomor halaman tabel combo. Cek kontras otomatis atas semua teks halaman: satu temuan nyata, lencana "34x dipesan" di tabel combo mode terang (warna `#9A7418` di atas latar emas tipis) kontrasnya 3,61, di bawah batas 4,5 untuk teks 12 px. Warna ini berasal dari komponen `Chip` nada "warning" yang dipakai di beberapa halaman. Peringatan lain bukan masalah: tombol "Simpan" yang sedang nonaktif dan teks putih di atas banner gelap | Ya, dengan 1 temuan |
| F-02 | Layar 375 px, mode terang dan gelap, dua halaman | Tidak ada elemen yang melebihi lebar layar; tabel dan grafik yang lebar bisa digeser di dalam kotaknya | Ya |
| F-03 | Backend dimatikan | Bila dasbor sudah terbuka, "Segarkan data" menampilkan "Gagal memuat data analitik toko. Silakan periksa koneksi atau coba lagi." dan angka terakhir tetap terlihat. **Temuan:** bila halaman dibuka atau dimuat ulang saat backend tidak bisa dihubungi (termasuk sekitar 15 detik saat backend baru dinyalakan dan memuat model), pengguna langsung dibawa ke halaman login tanpa penjelasan, seolah-olah keluar akun. Setelah backend hidup, muat ulang memulihkan sesi | Sebagian |
| F-04 | Salin promo combo | Teks yang disalin memuat nama toko dan pasangan menu yang benar ("Kentang Goreng Keju + Tahu Walik Crispy", 34x) tanpa janji diskon; tombol berubah menjadi "Tersalin!". Diuji juga secara manual: teks ditempel ke aplikasi lain dan isinya sama persis | Ya |

Catatan kata-kata di C-03 dan C-04 serta temuan F-01 dan F-03 sudah dibahas tim dan diputuskan dibiarkan untuk versi prototipe ini; angka yang ditampilkan tetap benar.

## 7. Temuan sebelumnya

Temuan pemeriksaan dasbor 12 Desember 2026, dicek ulang pada `main` `b653391`.

| Temuan | Status |
|---|---|
| Legenda Status Pesanan di Ringkasan tidak memuat "Dikonfirmasi" | Sudah diperbaiki (PR #41) |
| Nomor halaman tabel pasangan menu tidak terlihat di mode gelap | Sudah diperbaiki (PR #41) |
| Grafik tren berakhir di hari ini yang belum selesai, sehingga terbaca anjlok | Sudah diperbaiki (PR #41): hari ini ditandai "berjalan" |
| Pembanding 7 hari ikut menghitung hari ini | Sudah diperbaiki (PR #38) |
| Kartu "Saran Menu AI di Etalase" di Analisis hanya satu kalimat tanpa data | Sudah dihapus (PR #41) |
| Teks promo paket combo menjanjikan diskon tetap ("Hemat 10%") | Sudah diperbaiki (PR #41) |

## 8. Yang belum diuji

| ID | Skenario | Alasan |
|---|---|---|
| G-02 | Pencarian katalog dengan kata kunci acak (bagian Uji #7) | Di luar modul analitik; belum dibagi dengan pemilik fitur pencarian |
| Unggah file data (Uji #10) | File data salah ditolak | Tidak diuji: aplikasi tidak punya fitur unggah file data (tidak ada halaman atau endpoint) |

## 9. Batasan

- Data yang diuji adalah data simulasi dari seeder. Uji ini membuktikan bahwa dasbor menghitung dengan benar dari isi database, bukan bahwa pola datanya mewakili penjualan nyata.
- Seeder membuat pesanan relatif terhadap tanggal saat dijalankan, sehingga angka (misalnya omzet Rp 10.104.000) berbeda bila database diisi ulang di hari lain. Hasil cocok atau tidaknya tidak bergantung pada tanggal.
- Uji kelompok A memakai satu toko (`reseller-contoh`). Isolasi antartoko diuji terpisah di kelompok D dan di `uji_isolasi_dua_toko.md`.
- Uji browser dilakukan pada satu browser (Chromium, browser bawaan aplikasi desktop), belum di perangkat ponsel sungguhan.

## 10. Cek ulang 15 Desember 2026 (sesudah PR #46 dan #47)

PR #47 mengubah cara halaman Ringkasan dan Analisis Penjualan mengambil data: permintaan lama dibatalkan saat filter berganti, dan isi halaman dipisah per toko. Backend analitik tidak berubah. Bagian yang terdampak diuji ulang pada `main` `385959e` (commit gabungan `31b93aa`), di browser dengan lebar sekitar 800 px, mode gelap.

| Yang dicek ulang | Hasil | Lulus |
|---|---|---|
| Skrip kelompok A (salinan database) | 264 dari 264 cek cocok | Ya |
| Skrip kelompok C-01, D, E (salinan database) | 37 dari 37 uji lulus | Ya |
| Ringkasan, 20 kombinasi periode x kategori | Omzet, menu terlaris, dan omzet 7 hari di layar sama dengan API; "Lihat riwayat" hilang saat kategori dipilih | Ya |
| Ringkasan, filter diganti cepat (5 putaran, 6 pergantian) | Angka akhir selalu milik filter terakhir | Ya |
| Analisis, 4 periode dan pergantian cepat | Total pesanan, pasangan menu teratas, menu terlaris, dan menu perlu dicek sama dengan API | Ya |
| Pindah Ringkasan dan Analisis bolak-balik dengan cepat | Data lengkap, tanpa pesan galat | Ya |
| Backend dimatikan saat Ringkasan terbuka, lalu "Segarkan data" | Pesan galat tampil dan omzet terakhir tetap terlihat. **Temuan baru:** saran hilang ("Saran belum bisa dimuat.") dan kartu "Perlu dikonfirmasi" menjadi "–" dengan tulisan "Memuat pesanan yang menunggu..." yang tidak pernah selesai, padahal pemuatannya gagal | Sebagian |
| Backend dinyalakan lagi, lalu "Segarkan data" | Semua data kembali tanpa login ulang | Ya |

### Ganti akun tanpa memuat ulang halaman

Uji isolasi lewat API tidak membuktikan bahwa layar bersih setelah seller berganti akun di browser yang sama, jadi bagian ini diuji terpisah. Toko demo dibuka di Ringkasan dan Analisis, lalu keluar tepat saat datanya masih dimuat, kemudian login sebagai toko uji sementara tanpa memuat ulang halaman. Teks halaman direkam setiap 50 milidetik dan setiap kali isinya berubah, dan jawaban analitik diperlambat 1,5 detik supaya data lama yang tampil sesaat ikut terekam.

| Yang dicek | Hasil | Lulus |
|---|---|---|
| Sesudah keluar, di halaman depan dan halaman login | Tidak ada nama toko, omzet, atau menu toko demo | Ya |
| Sesudah login sebagai toko uji: Ringkasan, Pesanan, Analisis | Hanya data toko uji; data toko demo tidak pernah muncul | Ya |
| Toko uji dengan 1 pesanan valid (C-04) dan 1 pesanan ditolak (C-03) | Angka benar dan keterangan data sedikit tampil. Dua catatan kata-kata di bagian 5 masih sama | Ya |
| Lebar 375 px, mode gelap dan terang, kedua halaman (toko uji) | Tidak ada isi yang melebar keluar layar | Ya |

Toko uji dihapus setelah selesai, dan isi semua tabel basis data demo sama dengan cadangan sebelum uji.

Tidak diuji ulang: toko tanpa pesanan sama sekali (C-02) di browser; API untuk toko baru sudah lulus lagi lewat skrip (C-01). Ganti akun hanya diuji ke satu arah, dari toko demo ke toko uji.

## 11. Perbaikan temuan bagian 10 (15 Desember 2026)

Temuan "saran hilang dan kartu Perlu dikonfirmasi terus memuat" diperbaiki di commit `9fac513`, di atas `main` `c7ef35f` (sesudah PR #50). Data terakhir dipertahankan bila pemuatan ulang gagal dan periodenya sama; bila periode sudah diganti, data lama dikosongkan. Diuji ulang di browser:

| Yang diuji | Hasil | Lulus |
|---|---|---|
| Ringkasan terbuka, backend dimatikan, lalu "Segarkan data" | Pesan galat tampil; omzet, jumlah pesanan menunggu, dan saran terakhir tetap terlihat | Ya |
| Backend dinyalakan lagi, lalu "Segarkan data" | Pesan galat hilang dan semua data termuat | Ya |
| Hanya permintaan saran yang gagal sejak halaman dibuka (disimulasikan) | Kartu "Perlu dikonfirmasi" menulis "Belum bisa dimuat. Tekan tombol segarkan untuk mencoba lagi." dan pulih setelah disegarkan | Ya |
| Analisis, pemuatan ulang gagal pada periode yang sama (disimulasikan) | Tabel Performa menu tetap menampilkan data periode itu | Ya |
| Analisis, periode diganti saat pemuatan gagal (disimulasikan) | Performa menu menulis "Data menu belum bisa dimuat.", jadi angka periode lama tidak tertukar. **Temuan:** kartu pola dan heatmap masih menampilkan angka periode sebelumnya, bersama pesan galat | Sebagian |
| Halaman dimuat ulang saat backend mati (temuan F-03) | Masih berpindah ke halaman login tanpa penjelasan, sama seperti sebelum PR #50 | Temuan lama, dibiarkan |

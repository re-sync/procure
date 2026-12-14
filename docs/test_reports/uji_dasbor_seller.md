# Laporan Uji Dasbor Seller (Uji #10 dan sebagian Uji #7)

Issue #13: menguji data dan dasbor pada seluruh skenario, termasuk toko tanpa riwayat dan isolasi antartoko. Laporan ini **belum final**: uji lewat API dan skrip sudah dijalankan, sedangkan cek tampilan di browser menunggu tampilan dasbor final (lihat bagian 5).

| | |
|---|---|
| Tanggal | 14 Desember 2026, 17.06 WIB |
| Kode yang diuji | `main` terbaru (`f3e9b42`, sesudah PR #35, #36, #37) digabung dengan dua skrip uji di branch `ds/uji-dasbor` (commit gabungan `e7081e0`) |
| Lingkungan | Lokal, Python 3.12. API dipanggil lewat `TestClient` FastAPI (tanpa server dan tanpa jaringan) |
| Data | Data simulasi, bukan data penjualan asli. Salinan database demo yang diisi `backend/scripts/seed_realistic_3months.py` pada 14 Des 2026 (toko `reseller-contoh`: 180 pesanan, 8 produk, 4 kategori). Database kerja tidak diubah |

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

## 2. Hasil kelompok A: angka dasbor cocok dengan query basis data

**Hasil: 200 dari 200 cek cocok.**

| ID | Yang dicocokkan | Cek | Cocok |
|---|---|---|---|
| A-01 | Total pesanan, pesanan menunggu, pesanan selesai | 60 | 60 |
| A-02 | Omzet pesanan bukan Ditolak; dengan kategori, subtotal item kategori itu saja | 20 | 20 |
| A-03 | Tingkat penolakan (persen, satu desimal) | 20 | 20 |
| A-04 | Menu terlaris (porsi terbanyak pada pesanan valid) | 20 | 20 |
| A-05 | Tren harian: jumlah hari, tanggal WIB, omzet dan pesanan per hari | 20 | 20 |
| A-06 | Distribusi 24 jam WIB | 20 | 20 |
| A-07 | Produk berkinerja rendah (20% terbawah, termasuk yang belum terjual) | 20 | 20 |
| A-08 | Pembanding 7 hari: rentang tanggal dan angka | 8 | 8 |
| A-09 | Analisis: heatmap 35 sel (total = pesanan valid) dan 10 pasangan menu teratas dengan ambang combo ≥ 3 | 8 | 8 |
| A-10 | Saran tindak lanjut (`actionable_insight`) memakai aturan yang benar | 4 | 4 |

A-08 sampai A-10 dicek per periode saja (4 periode), karena pembanding 7 hari dan saran selalu dihitung untuk seluruh toko.

**Catatan A-08.** Skrip memakai definisi pembanding 7 hari yang berlaku di `main`, yaitu 7 hari termasuk hari ini. Perbaikan "7 hari penuh sampai kemarin" sudah disiapkan di branch terpisah dan belum masuk `main`. Bila skrip yang sama dijalankan pada kode perbaikan itu, hasilnya 196 dari 200: keempat cek **rentang** A-08 berbeda satu hari (sesuai perubahan yang disengaja), sedangkan keempat cek **angka** A-08 tetap cocok. Setelah perbaikan itu masuk `main`, cek rentang A-08 di skrip perlu disesuaikan.

## 3. Hasil kelompok C-01, D, dan E: akses, isolasi, dan batas waktu

**Hasil: 35 dari 35 uji lulus.**

| No | ID | Uji | Harapan | Hasil | Lulus |
|---|---|---|---|---|---|
| 1 | D-01 | summary tanpa token | 401 | 401 | Ya |
| 2 | D-01 | summary dengan token rusak | 401 | 401 | Ya |
| 3 | D-04 | summary dengan token kedaluwarsa | 401 | 401 | Ya |
| 4 | D-01 | deep-dive tanpa token | 401 | 401 | Ya |
| 5 | D-01 | deep-dive dengan token rusak | 401 | 401 | Ya |
| 6 | D-04 | deep-dive dengan token kedaluwarsa | 401 | 401 | Ya |
| 7 | C-01 | Ringkasan toko B baru (0 produk, 0 pesanan) | semua 0, tanpa error | pesanan 0, omzet 0, saran "Belum ada pesanan masuk pada periode ini. Data belum tersedia..." | Ya |
| 8 | D-02 | Pembeli checkout ke toko B | 201 | 201 | Ya |
| 9 | D-02 | Ringkasan B hanya data B | 1 pesanan, omzet 12000, kategori ['Uji'] | 1 pesanan, omzet 12000, kategori ['Uji'] | Ya |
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
| 21 | D-03 | Checkout ke toko A dengan produk B | 400 | 400 | Ya |
| 22 | D-03 | Event VIEW toko A untuk produk B | 404 | 404 | Ya |
| 23 | D-03 | Etalase A dan etalase B | tidak saling memuat produk | irisan 0 | Ya |
| 24 | D-03 | Rekomendasi etalase B | tanpa produk A | 200, produk A: 0 | Ya |
| 25 | D-03 | B membuat promosi atas nama toko A | 403 | 403 | Ya |
| 26 | D-03 | B membuat promosi untuk produk A | 403/404 | 403 | Ya |
| 27 | D-02 | Ringkasan A setelah B punya data | sama persis dengan sebelum uji | pesanan 180 (awal 180), omzet 11567000 | Ya |
| 28 | D-02 | Analisis A setelah B punya data | sama persis dengan sebelum uji | dibandingkan utuh | Ya |
| 29 | E-01 | Pesanan 23.30 WIB (16.30 UTC) masuk jam 23; pesanan ditolak tidak dihitung | jam 0: 3, jam 23: 3 | {0: 3, 23: 3} | Ya |
| 30 | E-02 | Tanggal tren memakai WIB (00.30 WIB = 17.30 UTC hari sebelumnya) | 08-12: 1, 12-12: 1, 13-12: 2, 14-12: 1 | sama | Ya |
| 31 | E-02 | Heatmap: hari dan blok WIB (23.xx dan 00.xx = Dini Hari) | Sabtu 1, Minggu 2, Senin 2, Selasa 1 (Dini Hari) | sama | Ya |
| 32 | E-03 | Batas filter 1 hari (hanya 00.00 hari ini; 23.59.59 kemarin tidak) | 1 pesanan | 1 | Ya |
| 33 | E-03 | Batas filter 7 hari (00.00 enam hari lalu masuk; 23.59.59 tujuh hari lalu tidak) | 6 pesanan | 6 | Ya |
| 34 | E-03 | Penolakan 7 hari (1 dari 6) | 16.7 | 16.7 | Ya |
| 35 | E-04 | Pembanding 7 hari: rentang mulai 08-12 00.00 WIB | ini 5, lalu 1 | ini 5, lalu 1 | Ya |

Data checkout toko B dan C memenuhi batas input baru dari PR #35 (harga, stok, jumlah, alamat, nomor HP), dan konfigurasi baru dari PR #37 tidak mengganggu uji (kunci Gemini dikosongkan oleh skrip).

## 4. Temuan yang sudah diketahui sebelum uji

Temuan ini berasal dari pemeriksaan dasbor 12 Desember 2026, dicatat sebagai hasil, bukan dicari ulang. Status dicek pada kode `main` `f3e9b42`.

| Temuan | Status di `main` |
|---|---|
| Legenda Status Pesanan di Ringkasan tidak memuat "Dikonfirmasi" | Masih ada; perbaikan disiapkan di branch desain dasbor |
| Nomor halaman tabel pasangan menu tidak terlihat di mode gelap (`text-stone-900`) | Masih ada; perbaikan disiapkan di branch desain dasbor |
| Grafik tren berakhir di hari ini yang belum selesai, sehingga terbaca anjlok | Masih ada; perbaikan disiapkan di branch desain dasbor |
| Pembanding 7 hari ikut menghitung hari ini | Masih ada; perbaikan disiapkan di branch terpisah (lihat catatan A-08) |
| Kartu "Saran Menu AI di Etalase" di Analisis hanya satu kalimat tanpa data | Masih ada; perbaikan disiapkan di branch desain dasbor |
| Teks promo paket combo menjanjikan diskon tetap ("Hemat 10%") | Masih ada; perbaikan disiapkan di branch desain dasbor |

## 5. Yang belum diuji

| ID | Skenario | Alasan |
|---|---|---|
| B-01 s.d. B-06 | Filter periode dan kategori di browser, input filter salah (`days=0`, `days=abc`, kategori yang tidak ada), tombol perbarui data | Menunggu tampilan dasbor final; angka filter lewat API sudah tercakup kelompok A |
| C-02 s.d. C-05 | Toko dengan produk tanpa pesanan, satu pesanan ditolak, satu pesanan berisi satu produk, toko baru dengan filter | Menunggu tampilan dasbor final |
| F-01 s.d. F-04 | Mode terang dan gelap, layar 375 px, backend mati, salin promo combo | Menunggu tampilan dasbor final |
| G-02 | Pencarian katalog dengan kata kunci acak (bagian Uji #7) | Di luar modul analitik; belum dibagi dengan pemilik fitur pencarian |
| Unggah file data (Uji #10) | File data salah ditolak | Tidak diuji: aplikasi tidak punya fitur unggah file data (tidak ada halaman atau endpoint) |

## 6. Batasan

- Data yang diuji adalah data simulasi dari seeder. Uji ini membuktikan bahwa dasbor menghitung dengan benar dari isi database, bukan bahwa pola datanya mewakili penjualan nyata.
- Seeder membuat pesanan relatif terhadap tanggal saat dijalankan, sehingga angka (misalnya omzet 11567000) berbeda bila database diisi ulang di hari lain. Hasil cocok atau tidaknya tidak bergantung pada tanggal.
- Uji kelompok A memakai satu toko (`reseller-contoh`). Isolasi antartoko diuji terpisah di kelompok D dan di `uji_isolasi_dua_toko.md`.

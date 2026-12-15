# Panduan Serah-Terima Data dan Analitik: Procura (Tim A26-CS051)

Versi 1.3, Desember 2026. Penyusun: Arthur Pendragon (Data Science).

Panduan ini untuk anggota tim yang memakai hasil analitik: Full Stack (tampilan dasbor, deploy), AI Engineer (data interaksi), dan Data Science (validasi). Isinya cara menyiapkan data demo, cara memanggil endpoint analitik, dan arti setiap field. Bila panduan ini berbeda dengan kode, kode yang berlaku.

Seluruh data demo adalah data simulasi, bukan data operasional nyata Pizza Gaza.

Dokumen terkait:
- `docs/pertanyaan_bisnis.md`: pertanyaan bisnis, definisi indikator (bagian 4), dan aturan saran tindak lanjut (bagian 5).
- `docs/format_data.md`: format tabel dan kolom.
- `analytics/README.md`: kamus data dan label data dummy.
- `ai-service/README.md`: model dan evaluasi rekomendasi (tim AI).

## 1. Menyiapkan data demo
Data demo dibuat dengan seeder 3 bulan. Jalankan dari folder `backend` pada database kosong:

```bash
cd backend
alembic upgrade head
python scripts/seed_realistic_3months.py
```

| Hal | Perilaku seeder |
|---|---|
| Database kosong | Membuat satu toko demo beserta akun seller dan 8 produk (kategori `Pizza`, `Makanan`, `Camilan`, `Minuman`) |
| Pesanan | 180 pesanan tersebar 90 hari mundur dari hari seeder dijalankan (`--orders` untuk mengubah jumlah) |
| Toko yang sudah punya ≥ 50 pesanan | Dilewati, kecuali memakai `--force` |
| Toko tertentu saja | `--store-slug <slug>` |
| Hasil berulang | Memakai seed acak tetap, tetapi tanggal ikut bergeser sesuai hari dijalankan |

Akun login toko demo dibuat oleh skrip seeder dan tercantum di skrip itu; tidak disalin ke dokumen ini. Akun contoh di `README.md` bukan akun yang dibuat seeder.

Catatan:
- **Jalankan seeder di database kosong menjelang demo.** Pesanan seeder berakhir di hari seeder dijalankan, sedangkan pembanding 7 hari dan filter periode dihitung dari waktu sekarang. Bila jarak seeding ke demo lebih dari 7 hari, filter 7 hari kosong dan kartu "7 hari terakhir" kosong (kartu ini dihitung sampai kemarin); lebih dari 14 hari, kedua kolom pembanding bernilai 0. Pada hari seeder dijalankan, kartu pembanding belum memuat pesanan hari itu.
- Pada hari seeder dijalankan, sebagian pesanan bisa bertanggal lebih lambat dari jam saat itu (seeder memilih jam acak). Akibatnya total filter 7 hari dapat sedikit berbeda dari kartu pembanding pada hari yang sama.
- Jangan menjalankan seeder dengan `--force` di atas database yang sudah berisi dataset JSON. Hasilnya bercampur: dua gaya nama kategori (misalnya `Beverages` dan `Minuman`) dan menu pizza/ayam masuk ke toko frozen food.
- Angka di `docs/pertanyaan_bisnis.md` dihitung dari `analytics/data/synthetic_dataset.json`, bukan dari seeder. Angka di dasbor demo memang berbeda.

## 2. Akses endpoint
Semua endpoint analitik butuh login seller. Toko ditentukan dari token, sehingga tidak ada parameter `store_id` dan seller tidak bisa membaca data toko lain.

1. `POST /api/v1/auth/login` mengembalikan `access_token` di body dan memasang refresh token di cookie HttpOnly `procura_refresh_token` (path `/api/v1/auth`).
2. Kirim `Authorization: Bearer <access_token>` pada setiap permintaan. Access token berlaku 30 menit (`ACCESS_TOKEN_EXPIRE_MINUTES`).
3. Bila mendapat 401, panggil `POST /api/v1/auth/refresh` untuk token baru. Refresh token tidak diterima sebagai Bearer token.

## 3. `GET /api/v1/analytics/seller/summary`
Parameter (keduanya opsional):
- `days` (1-365): hanya pesanan `days` hari terakhir dalam hari kalender WIB, yaitu hari ini dan `days`-1 tanggal sebelumnya, mulai pukul 00.00 WIB. Batas yang sama dipakai grafik tren, sehingga `total_revenue` sama dengan jumlah `sales_trend_7d`. Pembanding 7 hari berbeda: memakai 7 hari penuh sampai kemarin (lihat `period_comparison`). Tanpa `days` berarti seluruh riwayat.
- `category`: salah satu nilai dari `available_categories`. Dihitung per item: pesanan yang dihitung adalah pesanan yang memuat minimal satu item kategori tersebut, dan omzetnya hanya subtotal item kategori tersebut. Kategori yang tidak ada menghasilkan angka 0.

| Field | Isi | Ikut `days`? | Ikut `category`? |
|---|---|---|---|
| `total_revenue` | Omzet pesanan `SELESAI`; dengan `category`, subtotal item kategori saja. Pesanan `MENUNGGU_KONFIRMASI` dan `DIKONFIRMASI` belum dihitung | Ya | Ya |
| `total_orders` | Semua pesanan, termasuk yang ditolak | Ya | Ya |
| `pending_orders`, `completed_orders` | Pesanan `MENUNGGU_KONFIRMASI` dan `SELESAI` | Ya | Ya |
| `rejection_rate` | Persen pesanan `DITOLAK` (0-100, satu desimal) | Ya | Ya |
| `top_selling_product` | Menu dengan porsi terbanyak pada pesanan valid; `null` bila belum ada | Ya | Ya |
| `sales_trend_7d` | Omzet pesanan selesai (`sales`) dan jumlah pesanan valid (`orders_count`) per hari (`date`); 7 hari bila tanpa filter, atau sebanyak `days` | Ya | Ya |
| `busy_hours_distribution` | Jumlah pesanan valid per jam 0-23 (`hour`, `count`), jam dalam WIB | Ya | Ya |
| `low_performing_products` | Produk aktif di 20% penjualan terbawah (`product_id`, `product_name`, `quantity`, `view_count`), terurut porsi naik lalu `VIEW` turun; kosong bila belum ada pesanan | Ya | Ya, 20% dihitung di antara produk kategori tersebut |
| `actionable_insight` | Satu saran tindak lanjut (aturan di `docs/pertanyaan_bisnis.md` bagian 5). Tidak ditampilkan di halaman seller; lihat bagian 5 dokumen ini | Ya | **Tidak**, selalu seluruh toko |
| `period_comparison` | Omzet (pesanan selesai) dan pesanan valid 7 hari terakhir vs 7 hari sebelumnya, beserta selisih dan rentang tanggal | **Tidak**, selalu dari waktu sekarang | **Tidak**, selalu seluruh toko |
| `available_categories` | Daftar kategori produk toko (terurut), untuk isi pilihan filter | Tidak | Tidak |
| `status_counts` | Jumlah pesanan per status (`status`, `count`); keempat status selalu ada dengan urutan `MENUNGGU_KONFIRMASI`, `DIKONFIRMASI`, `SELESAI`, `DITOLAK` | Ya | Ya |
| `top_products` | Maksimal 3 produk terlaris (`product_id`, `product_name`, `quantity`, `view_count`), terurut porsi turun lalu nama; kosong bila belum ada pesanan | Ya | Ya |
| `first_order_date`, `last_order_date` | Tanggal WIB pesanan valid paling awal dan paling akhir pada periode terpilih; kosong bila tidak ada | Ya | Ya |
| `week_trend` | 8 tanggal WIB (`date`, `sales`, `orders_count`, `is_today`): 7 hari penuh sampai kemarin, lalu hari ini yang masih berjalan. `sales` = omzet pesanan selesai, `orders_count` = jumlah pesanan valid | **Tidak**, selalu dari tanggal hari ini | **Tidak**, selalu seluruh toko |

Isi `period_comparison`:

| Field | Isi |
|---|---|
| `current_start`, `current_end` | Rentang 7 hari penuh terakhir (ditulis ISO 8601 UTC): `current_start` = pukul 00.00 WIB tujuh tanggal sebelum hari ini, `current_end` = pukul 00.00 WIB hari ini. Tanggal terakhir yang dihitung = kemarin (tampilkan `current_end` dikurangi 1 hari) |
| `previous_start`, `previous_end` | Rentang 7 hari sebelumnya; `previous_end` = `current_start` |
| `current_revenue`, `previous_revenue`, `revenue_change` | Omzet pesanan selesai kedua periode dan selisihnya (current - previous) |
| `current_valid_orders`, `previous_valid_orders`, `valid_orders_change` | Jumlah pesanan valid kedua periode dan selisihnya |
| `current_completed_orders`, `previous_completed_orders` | Jumlah pesanan selesai kedua periode, yaitu pesanan yang menjadi sumber omzet |

Rentang memakai batas awal inklusif dan batas akhir eksklusif, sehingga satu pesanan tidak terhitung di dua periode. Hari ini yang belum selesai sengaja tidak dihitung: kalau ikut, pagi hari yang dibandingkan hanya sekitar 6 hari melawan 7 hari penuh, sehingga penjualan stabil pun tampak turun.

## 4. `GET /api/v1/analytics/seller/deep-dive`
Parameter `days` sama dengan ringkasan.

| Field | Isi |
|---|---|
| `heatmap` | Jumlah pesanan valid per hari (`Senin`..`Minggu`) dan blok waktu (`Pagi` 06-11, `Siang` 11-15, `Sore` 15-18, `Malam` 18-23, `Dini Hari`), hari dan jam dalam WIB |
| `basket_cooccurrence` | Pasangan menu yang dibeli dalam satu pesanan valid (`pair_count`), dengan `meets_combo_threshold` dan `bundle_suggestion` |
| `recommendation_metrics` | Metrik model rekomendasi milik tim AI, dibaca dari `analytics/data/evaluation_temporal.json`. File itu tidak ada di repo, jadi field ini selalu berisi daftar kosong dan tidak ditampilkan di halaman seller. `evaluation_metrics.json` lama sengaja tidak dibaca karena skornya tidak valid. Hasil evaluasi model ada di `ai-service/README.md` |

`meets_combo_threshold` bernilai `true` bila pasangan muncul ≥ 3 kali. Di bawah itu, `bundle_suggestion` berisi keterangan "bukti lemah" dan pasangan tersebut tidak disarankan sebagai paket combo.

## 5. Catatan untuk tampilan (frontend)
- Tombol "Salin Promo WA" di halaman analitik hanya muncul bila `meets_combo_threshold` bernilai `true`.
- Kartu "Waktu paling ramai" di halaman analitik menjumlahkan heatmap per blok waktu dari semua hari (fungsi `summarizeBusyTime`), cara yang sama dengan aturan saran 4, lalu menyebut hari teramai. Persen dibulatkan .5 ke atas di backend dan frontend agar angkanya sama.
- Saran di halaman Ringkasan ("Saran untuk minggu ini") disusun di frontend dari ringkasan dan deep-dive seluruh toko tanpa filter, bukan dari `actionable_insight`. Aturannya di `docs/pertanyaan_bisnis.md` bagian 5, subbagian "Saran yang tampil di halaman Ringkasan".
- Kartu "Perlu dikonfirmasi" di Ringkasan memakai `pending_orders` dari ringkasan seluruh toko tanpa filter, supaya pesanan lama yang belum dijawab tidak tersembunyi oleh filter periode. Batang "Status pesanan" tetap ikut filter.
- Label tanggal kartu pembanding diformat dalam WIB (`Asia/Jakarta`); batas akhir periode sebelumnya ditampilkan sebagai tanggal sehari sebelum `current_start` karena batas akhirnya eksklusif.
- Urutan `basket_cooccurrence` sama dengan aturan saran 3 (jumlah terbanyak, lalu nama menu), sehingga pasangan teratas di halaman analitik sama dengan pasangan di saran dasbor.
- Dasbor dan halaman analitik tidak menampilkan keterangan data simulasi. Status data dummy dinyatakan di dokumen ini, di `analytics/README.md`, dan saat demo.
- Pita "Minggu ini" (omzet 7 hari penuh, batang per hari dari `week_trend`, dan selisih dari `period_comparison`) tidak berubah saat filter diganti; ini disengaja dan tertulis di subjudul pita.
- Jam pada grafik jam ramai dan heatmap memakai WIB. Database tetap menyimpan UTC; konversi ke WIB dilakukan di `backend/app/modules/analytics/service.py` (`_to_wib`). Data dummy (generator dan seeder) menentukan jam makan dalam WIB lalu menyimpannya sebagai UTC, sama seperti pesanan dari aplikasi.
- Omzet di dasbor hanya dari pesanan selesai, sama dengan Riwayat Penjualan; kartu Omzet dan kartu omzet 7 hari diberi label "(pesanan selesai)" dan kalimat "Pesanan yang belum ditandai selesai belum dihitung". Kalimat "Hari ini" di bawah grafik 7 hari hanya menyebut jumlah pesanan masuk, karena pesanan hari ini biasanya belum selesai.
- Tombol "Lihat riwayat" di kartu Omzet membuka Riwayat Penjualan dengan periode yang sama (`/seller/orders?tab=riwayat&days=7|30|90|all`). Tombol disembunyikan saat filter kategori aktif, karena Riwayat tidak punya filter kategori. Riwayat menghitung periode N x 24 jam dari sekarang, bukan hari kalender WIB, sehingga pesanan di jam batas bisa membuat angkanya berbeda sedikit.
- Pilihan filter kategori di dasbor diisi dari `available_categories`, bukan daftar tetap, karena seeder dan dataset JSON memakai nama kategori berbeda. Saat kategori dipilih, kartu Omzet menyebut bahwa angkanya hanya item kategori tersebut.
- Filter kategori baru ada di endpoint ringkasan (dasbor), belum di halaman analitik mendalam.

## 6. Memeriksa hasil
Tes otomatis endpoint analitik (dari folder `backend`):

```bash
python -m pytest tests/test_analytics.py tests/test_analytics_deepdive.py -q
```

Tes ini mencakup toko tanpa riwayat, pesanan ditolak tidak dihitung ke omzet dan pasangan menu, isolasi data antar-toko, filter periode, filter kategori per item, aturan saran tindak lanjut 1-5 (aturan 6, toko tanpa produk aktif, belum diuji), pembanding 7 hari, dan daftar produk berkinerja rendah.

# Laporan Uji Isolasi Data Antartoko (Dua Akun Seller)

Uji Plan #10 dan Risiko Plan #8: data satu toko tidak boleh terlihat atau diubah oleh toko lain, termasuk di dasbor dan analitik.

| | |
|---|---|
| Tanggal | 2 Desember 2026 |
| Kode yang diuji | branch `ds/kerja-baru`, commit `b1dcf95` |
| Lingkungan | Lokal: backend FastAPI (Python 3.12, SQLite) di `127.0.0.1:8000`, frontend Vite di `127.0.0.1:5173` |
| Data | Data simulasi, bukan data penjualan asli. Toko A diisi `backend/scripts/seed_realistic_3months.py`; Toko B didaftarkan lewat halaman Daftar Toko |

## 1. Cara uji

1. **Toko A** = toko demo hasil seeder (8 produk, 180 pesanan).
2. **Toko B** didaftarkan lewat halaman `/seller/register`, lalu diberi 1 produk dan 1 pesanan dari pembeli (checkout publik).
3. Dengan token login masing-masing toko, dijalankan permintaan silang ke API lokal: toko B mencoba melihat dan mengubah data toko A, lalu sebaliknya. Setiap percobaan mengubah data diikuti pengecekan bahwa data pemiliknya tidak berubah.
4. Jalur publik (tanpa login) diuji untuk checkout, pencatatan event, etalase, dan rekomendasi dengan mencampur produk antartoko.
5. Halaman seller toko B (Pesanan, Daftar Menu, Dasbor, Analitik) dibuka di browser untuk memastikan tampilan sama dengan hasil API.

Kredensial akun uji tidak dicantumkan di dokumen ini.

## 2. Hasil uji silang lewat API

| No | Kelompok | Uji | Harapan | Hasil | Lulus |
|---|---|---|---|---|---|
| 1 | Produk | B melihat daftar produknya | tidak ada produk A | 1 produk, produk A ikut: 0 | Ya |
| 2 | Produk | B membuka detail produk A | 404 | 404 | Ya |
| 3 | Produk | B mengubah produk A | 404, produk A tidak berubah | 404, nama A: Ayam Geprek Sambal Matah | Ya |
| 4 | Produk | B menghapus produk A | 404, produk A masih ada | 404, produk A: 200 | Ya |
| 5 | Pesanan | B melihat daftar pesanannya | tidak ada pesanan A | 1 pesanan, pesanan A ikut: 0 | Ya |
| 6 | Pesanan | B mengubah status pesanan A menjadi DITOLAK | 403, status A tetap | 403, status A: MENUNGGU_KONFIRMASI | Ya |
| 7 | Analitik | Ringkasan dasbor B | hanya 1 pesanan B, kategori hanya milik B | pesanan 1, omzet 12000, kategori ['Uji'] | Ya |
| 8 | Analitik | Heatmap dan pasangan menu B | heatmap = pesanan valid B, tanpa produk A | heatmap 1, produk A di pasangan: 0 | Ya |
| 9 | Analitik | Ringkasan B dengan filter ?days=7 | tetap tanpa data A | pesanan 1, omzet 12000 | Ya |
| 10 | Analitik | Ringkasan B dengan filter ?days=30 | tetap tanpa data A | pesanan 1, omzet 12000 | Ya |
| 11 | Analitik | Ringkasan B dengan filter ?category=Pizza | tetap tanpa data A | pesanan 0, omzet 0 | Ya |
| 12 | Promosi | B membuat promosi atas nama toko A | 403 | 403 | Ya |
| 13 | Promosi | B membuat promosi untuk produk A | ditolak (403/404) | 403 | Ya |
| 14 | Promosi | B melihat riwayat promosinya | tidak ada promosi A | 0 riwayat, milik A: 0 | Ya |
| 15 | Arah sebaliknya | A mengubah status pesanan B | 403, status B tetap | 403, status B: MENUNGGU_KONFIRMASI | Ya |
| 16 | Arah sebaliknya | A membuka detail produk B | 404 | 404 | Ya |
| 17 | Arah sebaliknya | Ringkasan A setelah B punya data | angka A tidak berubah | pesanan 180 (awal 180), omzet 11312000 | Ya |
| 18 | Publik | Checkout ke toko A dengan produk B | 400 (ditolak) | 400 | Ya |
| 19 | Publik | Catat event VIEW toko A untuk produk B | 404 (ditolak) | 404 | Ya |
| 20 | Publik | Etalase A dan etalase B | tidak saling memuat produk | etalase A 8 produk, etalase B 1 produk, irisan 0 | Ya |
| 21 | Publik | Rekomendasi etalase B | hanya produk B | 1 saran, produk A: 0 | Ya |
| 22 | Tanpa login | GET /orders tanpa token | 401 | 401 | Ya |
| 23 | Tanpa login | GET /products tanpa token | 401 | 401 | Ya |
| 24 | Tanpa login | GET /analytics/seller/summary tanpa token | 401 | 401 | Ya |
| 25 | Tanpa login | GET /promotions tanpa token | 401 | 401 | Ya |

**Hasil: 25 dari 25 uji lulus.** Tidak ada data toko A yang terlihat atau berubah oleh toko B, dan sebaliknya. Setelah toko B punya produk dan pesanan, ringkasan toko A tetap 180 pesanan dengan omzet yang sama seperti sebelum uji.

## 3. Hasil cek tampilan (browser, akun toko B)

| Halaman | Yang tampil |
|---|---|
| Dasbor (sebelum ada pesanan) | Kosong: "Belum ada pesanan masuk pada periode ini" (skenario toko tanpa riwayat) |
| Pesanan Masuk | 1 pesanan milik toko B saja |
| Daftar Menu | Hanya "Produk Uji B"; tidak ada produk toko A |
| Analitik | Judul "Analisis Penjualan Toko Uji Isolasi B"; waktu ramai dan pasangan menu hanya dari 1 pesanan toko B |

## 4. Tes otomatis yang sudah ada (pytest)

Dijalankan ulang pada tanggal yang sama: **12 dari 12 lulus**.

- `test_analytics.py`: `test_seller_summary_multi_tenant_isolation`, `test_insight_pairs_isolated_per_store`
- `test_analytics_deepdive.py`: `test_deep_dive_cooccurrence_and_heatmap_isolation`
- `test_e2e_scenarios.py`: `test_scenario_4_multi_tenant_data_isolation`
- `test_events.py`: `test_record_interaction_event_product_from_another_store_404`
- `test_orders.py`: `test_multi_tenant_isolation_seller_cannot_update_other_order`
- `test_products.py`: `test_seller_cannot_modify_other_store_product`, `test_seller_cannot_delete_other_store_product`, `test_seller_product_list_isolation`
- `test_promotions.py`: `test_promo_generator_multi_tenant_isolation`, `test_promo_history_listing_and_isolation`
- `test_recommendations.py`: `test_recommendation_store_isolation`

## 5. Catatan untuk tim

- **Halaman status pesanan bersifat publik.** `GET /api/v1/orders/{id}` dapat dibuka tanpa login dan memuat nama, nomor HP, dan alamat pembeli. Ini disengaja agar pembeli bisa memantau pesanannya. ID pesanan berupa UUID acak sehingga sulit ditebak, tetapi siapa pun yang memegang tautannya (misalnya dari pesan WhatsApp yang diteruskan) dapat melihat data pembeli. Bila perlu, data yang ditampilkan di halaman publik bisa dibatasi (misalnya nama disingkat dan nomor HP disamarkan). Ini bukan kebocoran antartoko, tetapi relevan untuk privasi pembeli.

## 6. Uji tambahan 15 Desember 2026

Dua endpoint pertama di bawah belum tercakup pada uji 2 Desember, jadi diuji terpisah pada kode `main` `385959e`. Uji memakai `TestClient` FastAPI pada salinan database demo: toko A = toko demo (8 produk), toko B = toko baru dengan 1 produk dan 1 pesanan.

| Endpoint | Uji | Hasil | Lulus |
|---|---|---|---|
| `PATCH /stores/me` (pengaturan toko) | B mengubah tagline sambil mengirim `id`, `store_id`, dan `slug` milik toko A | 200; hanya tagline B yang berubah, slug B tetap, dan seluruh baris toko A tidak berubah | Ya |
| `GET /recommendations/{store_id}/popular` (produk populer di etalase) | Membandingkan daftar toko A dan toko B | A 8 produk, B 1 produk; tidak ada produk yang tercampur di kedua arah | Ya |
| `GET /recommendations/{store_id}` | Sama, diulang untuk kedua toko | A 8 produk, B 1 produk; tidak ada produk yang tercampur di kedua arah | Ya |

Uji isolasi lain juga diulang di `main` yang sama: lewat skrip `analytics/scripts/uji_akses_dan_waktu.py` dan lewat pergantian akun di browser. Hasilnya ada di `uji_dasbor_seller.md` bagian 3 dan 10.

## 7. Batasan

- Diuji di lingkungan lokal dengan SQLite, bukan di server deploy dengan PostgreSQL/Supabase.
- Unggah gambar produk (`POST /products/upload-image`) dan masa berlaku token tidak termasuk uji ini.
- Uji API dijalankan dengan skrip lokal yang membaca kredensial dari file pribadi; skrip tidak dimasukkan ke repo. Pemeriksaan yang sama dapat diulang lewat tes otomatis pada bagian 4.

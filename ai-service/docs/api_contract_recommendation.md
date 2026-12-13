# Kontrak API Rekomendasi (Layanan AI dan Backend)

Status: versi 0.2, 13 Des 2026 (menggantikan 0.1 yang disetujui 6 Des 2026).
Penyusun: Viona Rosalia (AI Engineer). Pihak terkait: Jihan, Raihan, Abiael.

## 1. Konteks dari kode yang ada

- Frontend (`RecommendationSection.jsx`) memanggil `GET /recommendations/{store_id}?k=4`
  dengan header `X-Session-ID`, lalu membaca `{ recommendations: [...], strategy_used }`.
  Tiap item memakai kunci `id`, `name`, `price`, `image_url`, `category`, `taste_profile`.
- Router backend (`backend/app/modules/recommendations/router.py`) sudah menerima `k` (1 sampai 50),
  `strategy` (opsional), dan sesi dari header atau query.
- `sesi_id` dibuat frontend sebagai UUID acak dan disimpan di localStorage, jadi bertahan
  lintas kunjungan pada browser yang sama.

Kontrak publik (frontend dan backend) TIDAK diubah. Yang ditambahkan hanya satu panggilan
internal dari backend ke layanan AI.

## 2. Alur

Frontend -> backend (endpoint yang sudah ada) -> layanan AI (endpoint internal) ->
backend melengkapi data produk dari database -> frontend.

Layanan AI tidak mengakses database dan tidak menyimpan status.

## 3. Endpoint internal layanan AI: `POST /v1/recommend`

Request:

```json
{
  "store_id": "uuid-toko",
  "k": 4,
  "session_events": [
    {"product_id": "uuid", "jenis": "VIEW"},
    {"product_id": "uuid", "jenis": "ADD_TO_CART"}
  ],
  "purchased_product_ids": ["uuid"],
  "exclude_product_ids": ["uuid"]
}
```

- `k`: 1 sampai 50.
- `session_events`, `purchased_product_ids`, `exclude_product_ids`: opsional, default list kosong.
  Backend mengisinya dari database berdasarkan `sesi_id` (header `X-Session-ID`).
  Disarankan mengirim maksimal 50 event terbaru.
- `jenis`: `VIEW` atau `ADD_TO_CART`.

Response 200:

```json
{
  "strategy_used": "ITEM_BASED_COSINE",
  "recommendations": [
    {"product_id": "uuid", "score": 0.42}
  ]
}
```

- `strategy_used`: `ITEM_BASED_COSINE`, `TRUNCATED_SVD`, atau `POPULARITY_FALLBACK`
  (huruf besar, sama dengan yang dibaca frontend).
- Satu model terbaik (hasil evaluasi) dipakai sebagai model utama. `POPULARITY_FALLBACK`
  dipakai bila sesi tidak punya event dan pembelian sama sekali.
- Hanya produk dari `store_id` yang diminta. Produk di `exclude_product_ids` tidak
  dikembalikan. Penyaringan dilakukan sebelum dipotong ke `k`.
- Hasil bisa kurang dari `k` hanya bila kandidat di toko itu tidak cukup.

## 4. Kode error

| Kode | Kapan |
|---|---|
| 200 | Sukses, termasuk sesi tanpa riwayat (fallback, bukan error) |
| 422 | Input tidak valid (k di luar 1 sampai 50, store_id kosong, jenis event tidak dikenal) |
| 404 | store_id tidak dikenal model |
| 503 | Artefak model belum termuat |
| 500 | Kegagalan tak terduga |

Produk di request yang tidak dikenal model diabaikan, bukan error.

## 5. Sisi backend (Full Stack)

- Ganti blok model (langkah 3 dan 4, yang memuat `app.state.rec_artifacts`) di
  `backend/app/modules/recommendations/service.py` dengan satu panggilan HTTP ke
  `POST /v1/recommend`. Pertahankan router, `_popularity_fallback`, pengisian daftar
  produk yang sudah dibeli, dan `try/except`.
- Lengkapi tiap `product_id` menjadi objek yang dibaca frontend: `id` (bukan `product_id`),
  `name`, `price`, `image_url`, `category`, `taste_profile`, dari database. ID yang tidak
  ditemukan di database dibuang (hasil boleh kurang dari `k`).
- Beri timeout ke layanan AI (usulan 2 detik). Bila timeout atau error, panggil
  `_popularity_fallback()` yang sudah ada, sehingga halaman toko tidak pernah menjadi 500.

## 6. Produk yang dibuang

Layanan hanya membuang apa yang ada di `exclude_product_ids`. Isinya diatur backend.
Perilaku sekarang: semua produk yang pernah dibeli sesi itu. Usulan alternatif: hanya
produk yang sedang di keranjang, karena pembelian ulang makanan wajar. Keputusan akhir ada
di tim, tidak mengubah kode layanan AI.

## 7. Format ID

String UUID huruf kecil bertanda hubung, sama di SQLite (development) dan PostgreSQL
(deployment).

## 8. Pembagian tugas dan tenggat

| Pihak | Tugas |
|---|---|
| Viona | Model, `recsys/inference.py` (fungsi yang dipanggil route) |
| Jihan | Route FastAPI `POST /v1/recommend`, Swagger/OpenAPI, deployment layanan |
| Full Stack | Bagian 5 dan 6 |

- Hosting layanan AI harus diputuskan paling lambat 6 Des 2026 (integrasi 10 Des).
- Kunci API antar-layanan di luar cakupan rubrik, diputuskan Jihan (opsional satu header sederhana).
- Tanpa keberatan sampai 6 Des 2026, kontrak ini dianggap disetujui.

## 9. Perubahan versi 0.2

### Perilaku layanan
- Saat ini layanan mengembalikan `ITEM_BASED_COSINE` dan `POPULARITY_FALLBACK`.
  `TRUNCATED_SVD` tetap sah di skema, tetapi belum dipakai (model terpilih: cosine).
- `skor` tidak punya batas atas (jumlah kemiripan dikali bobot). Hanya urutannya yang
  bermakna. Jangan ditampilkan sebagai persen atau probabilitas.
- Bila kandidat berskor kurang dari `k`, sisanya diisi produk berskor 0 yang diurutkan
  menurut popularitas toko.
- Layanan hanya mengenali toko yang ada di artefak. Saat ini 4 toko. `store_id` lain
  dijawab 404. Artefak dilatih ulang dengan
  `python train_artifacts.py <database1> <database2> ...`, lalu layanan di-deploy ulang.

### Keputusan produk yang dibuang
- `VIEW` dan `ADD_TO_CART` dipakai sebagai sinyal (bobot 1 dan 3).
- Produk yang hanya di-VIEW boleh muncul lagi di rekomendasi.
- Produk di keranjang (`ADD_TO_CART`) tidak otomatis dibuang oleh layanan. Backend
  mengirim ID-nya lewat `exclude_product_ids` supaya tidak muncul lagi.
- `purchased_product_ids` dipakai sebagai sinyal (bobot 5) sekaligus dibuang dari hasil.

### Kode error tambahan
| Kode | Kapan |
|---|---|
| 401 | `X-API-Key` salah. Hanya berlaku bila env `AI_SERVICE_KEY` diisi di server. `/health` tetap terbuka |

### Timeout dan keamanan
- Backend mengirim header `X-API-Key` dari environment variable, bukan dari kode.
- Timeout tetap 2 detik bila layanan AI satu VPS dengan backend (tanpa cold start).
  Usulan 5-8 detik hanya perlu untuk hosting gratis yang tidur. Menunggu persetujuan
  Full Stack. Bila gagal atau lewat timeout, backend memakai `_popularity_fallback()`.
- Swagger/OpenAPI layanan AI tersedia di `/docs`.
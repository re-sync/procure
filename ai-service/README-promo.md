# Layanan AI Pizza Gaza, bagian promosi (A26-CS051)

FastAPI: **generator teks promosi** (`POST /v1/promo`), **rekomendasi produk** (`POST /v1/recommend`), dan **cek layanan** (`GET /health`).
Route rekomendasi mengikuti kontrak v0.1 dan memanggil `recsys/inference.py`. Model dan evaluasi rekomendasi dijelaskan di `README.md`.

## Struktur
```
app/main.py               endpoint + skema kontrak
app/promo.py              prompt few-shot -> Gemini -> validasi nama/harga -> template cadangan
recsys/, artifacts/       model rekomendasi dan artefaknya
docs/openapi.json         kontrak API (dibaca Full Stack / Postman)
tests/                    tes otomatis (Gemini ditiru, tanpa kunci asli)
scripts/cek_gemini.py     cek API key dan model Gemini
scripts/uji_promo.py      uji manual /v1/promo ke layanan yang jalan
scripts/uji_foto.py       uji /v1/promo dengan foto
scripts/evaluasi_promo.py 20 skenario -> hasil_uji_promo.csv (untuk Google Sheets)
```

## Menjalankan
```bash
python -m venv venv
venv\Scripts\activate              # Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload      # Swagger: http://localhost:8000/docs
pytest
```
Salin `.env.example` menjadi `.env` lalu isi nilainya. File `.env` **jangan** masuk repo atau grup.

| Variabel | Fungsi |
|---|---|
| `GEMINI_API_KEY` | Kunci Google AI Studio. Kosong = `/v1/promo` memakai template cadangan. |
| `GEMINI_MODEL` | Satu atau beberapa model dipisah koma. Dicoba berurutan bila model sibuk atau kuota habis. Cek nama model terbaru di AI Studio. |
| `GEMINI_TIMEOUT_S` | Batas waktu per model (default 15 detik). |
| `GEMINI_BUDGET_S` | Batas total satu permintaan promo (default 18 detik), lalu jatuh ke template. |
| `AI_SERVICE_KEY` | Bila diisi, `/v1/promo` dan `/v1/recommend` wajib header `X-API-Key` yang sama. Kosong = tidak dicek. `/health` selalu terbuka. |

## Kontrak API
**GET /health** -> `{"status": "ok", "gemini_key_set": true, "recommender_ready": true}`

**POST /v1/promo**
```json
{"products": [{"name": "Pizza Margherita Klasik", "price": 65000}],
 "channel": "instagram_caption", "style": "promo",
 "custom_note": "Buka sampai jam 9 malam", "store_name": "Pizza Gaza", "store_location": "Malang"}
```
- `products`: 1-10 item. `name` dan `price` (integer rupiah) wajib. `description`, `category` opsional.
- `channel`: `whatsapp_status` | `instagram_caption` | `facebook_post` | `tiktok_caption`. `style`: `santai` | `formal` | `promo`.
- `custom_note` (maks 300 karakter): pesan tambahan seller. Harga yang ditulis di sini boleh muncul di teks.
- `store_name` (maks 100): boleh disebut di teks.
- `store_location` (maks 100): kota/area. Bila kosong, AI dilarang menyebut lokasi atau hashtag lokasi.
- `images` (opsional, maks 3): `{"mime_type": "image/jpeg|png|webp", "data": "<base64>"}`, maks 2 MB per foto. AI hanya menggambarkan yang terlihat di foto, nama dan harga tetap dari katalog. Backend yang membaca file foto lalu mengirim base64.

Respons 200:
```json
{"text": "Yuk pesan! ...", "source": "gemini", "warnings": []}
```
`source` = `gemini` bila teks memuat semua nama dan harga produk, tidak ada harga asing di luar katalog (dan catatan seller), dan memenuhi batas format kanal
(WA maks 4 baris tanpa hashtag; IG 3-5 hashtag; Facebook maks 2 hashtag; TikTok maks 2 baris/150 karakter dengan 2-4 hashtag).
Bila melanggar, layanan mencoba sekali lagi dengan umpan balik, lalu jatuh ke template.
Selain itu `template` (kunci belum diset, layanan gagal/kuota habis/waktu habis, atau hasil tidak sesuai katalog). Kasus itu **tetap 200**, alasannya ada di `warnings`.

**POST /v1/recommend**
```json
{"store_id": "uuid-toko", "k": 4,
 "session_events": [{"product_id": "uuid", "jenis": "VIEW"}, {"product_id": "uuid", "jenis": "ADD_TO_CART"}],
 "purchased_product_ids": [], "exclude_product_ids": ["uuid"]}
```
- `k`: 1-50. `jenis`: `VIEW` | `ADD_TO_CART`. Tiga list opsional, diisi backend dari `X-Session-ID`.

Respons 200:
```json
{"strategy_used": "ITEM_BASED_COSINE", "recommendations": [{"product_id": "uuid", "score": 0.42}]}
```
- `strategy_used`: `ITEM_BASED_COSINE` | `TRUNCATED_SVD` | `POPULARITY_FALLBACK`. Nama, harga, dan gambar dilengkapi backend dari database.
- Skor adalah skor peringkat (bukan persen), hanya urutannya yang bermakna.
- Produk di `exclude_product_ids` tidak dikembalikan. Produk yang hanya di-VIEW boleh muncul lagi. Produk di keranjang dikecualikan lewat `exclude_product_ids` oleh backend.

Antarmuka ke `recsys/inference.py`:
```python
recommend(store_id, k, session_events, purchased_product_ids, exclude_product_ids)
    -> (strategy_used, [(product_id, score), ...])   # toko tak dikenal: KeyError; artefak belum termuat: RuntimeError
```

**Riwayat promosi disimpan oleh backend**; layanan ini tidak menyentuh database.

## Kode error
`200` sukses (termasuk fallback template di `/v1/promo`) | `401` `X-API-Key` salah (hanya bila `AI_SERVICE_KEY` diset) | `422` input tidak valid | `404` `store_id` tidak dikenal model | `503` model belum termuat | `500` kegagalan tak terduga.

## Batasan yang diketahui
- Skor kualitas teks promosi dinilai manual. Hasil `evaluasi_promo.py` dicatat di spreadsheet tim.
- Validasi memeriksa nama, harga, dan format, bukan gaya bahasa atau kebenaran deskripsi foto.
- Gemini memakai tier gratis, jadi ada batas kuota. Saat kuota atau layanan bermasalah, hasilnya template.
- Belum ada rate limit. Backend sebaiknya tidak memanggil `/v1/promo` beruntun cepat dan memakai timeout >= 20 detik.
- Data rekomendasi adalah data dummy, jadi hasilnya mencerminkan pola yang ditanam, bukan perilaku pembeli asli.

## Deploy
`Dockerfile` menyalin `app`, `recsys`, dan `artifacts` (cocok untuk Render / Cloud Run / Hugging Face Spaces).
```bash
docker build -t ai-service .
docker run -p 8000:8000 -e GEMINI_API_KEY="isi-kunci-tim" -e GEMINI_MODEL="gemini-3.5-flash-lite" ai-service
```
Di hosting, isi variabel lewat menu Environment Variables (bukan di kode). Cek hidup: `GET /health`. Hosting gratis bisa "tidur", jadi buka `/health` dulu sebelum demo.
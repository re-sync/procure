# Layanan AI Pizza Gaza, bagian promosi (A26-CS051)

FastAPI: **generator teks promosi** (`POST /v1/promo`), **rekomendasi produk** (`POST /v1/recommend`), dan **cek layanan** (`GET /health`).
Route rekomendasi mengikuti kontrak Viona v0.1 dan memanggil `recsys/inference.py` (milik Viona). Selama file itu belum ada, `/v1/recommend` membalas 503.

## Struktur
```
app/main.py        endpoint + skema kontrak
app/promo.py       prompt few-shot -> Gemini -> validasi nama/harga -> template cadangan
docs/openapi.json  kontrak API (impor ke Postman / dibaca Full Stack)
tests/test_api.py  tes otomatis (Gemini ditiru, tanpa kunci asli)
scripts/uji_promo.py  uji manual ke layanan yang jalan
scripts/evaluasi_promo.py  20 skenario -> hasil_uji_promo.csv (untuk Google Sheets)
```

## Menjalankan
```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
export GEMINI_API_KEY="isi-kunci-tim"   # Windows CMD: set ... | PowerShell: $env:GEMINI_API_KEY="..."
uvicorn app.main:app --reload     # Swagger: http://localhost:8000/docs
pytest
```
Kunci **jangan** masuk kode/repo/grup. Tanpa kunci, `/v1/promo` memakai template cadangan.
Opsional: `AI_SERVICE_KEY` (kalau diisi, `/v1/promo` dan `/v1/recommend` wajib header `X-API-Key` yang sama; kosong = tidak dicek; `/health` selalu terbuka). Opsional: `GEMINI_MODEL` (default `gemini-2.5-flash`; cek nama model terbaru di Google AI Studio) dan `GEMINI_TIMEOUT_S` (default 15 detik; lewat batas -> template cadangan).
Salin `.env.example` sebagai acuan variabel lingkungan.

## Kontrak API
**GET /health** -> `{"status": "ok", "gemini_key_set": true, "recommender_ready": false}`

**POST /v1/promo**
```json
{"products": [{"name": "Pizza Margherita", "price": 35000, "description": "..."}],
 "channel": "whatsapp_status", "style": "santai"}
```
- `products`: 1-10 item; `name` dan `price` (integer rupiah) wajib; `description`, `category` opsional.
- `channel`: `whatsapp_status` | `instagram_caption` | `facebook_post` | `tiktok_caption`. `style`: `santai` | `formal` | `promo`.

Respons 200:
```json
{"text": "Yuk pesan! ...", "source": "gemini", "warnings": []}
```
`source` = `gemini` bila teks memuat semua nama dan harga produk, tidak ada harga lain di luar katalog, dan memenuhi batas format kanal
(WA maks 4 baris tanpa hashtag; IG 3-5 hashtag; Facebook maks 2 hashtag; TikTok maks 2 baris/150 karakter dengan 2-4 hashtag).
Bila melanggar, layanan mencoba sekali lagi dengan umpan balik, lalu jatuh ke template.
Selain itu `template` (kunci belum diset, layanan gagal/kuota habis, atau hasil tidak sesuai katalog).
Kasus itu **tetap 200**, alasannya ada di `warnings`.

**POST /v1/recommend** (kontrak Viona v0.1)
```json
{"store_id": "uuid-toko", "k": 4,
 "session_events": [{"product_id": "uuid", "jenis": "VIEW"}, {"product_id": "uuid", "jenis": "ADD_TO_CART"}],
 "purchased_product_ids": [], "exclude_product_ids": ["uuid"]}
```
- `k`: 1-50. `jenis`: `VIEW` | `ADD_TO_CART`. Tiga list opsional (default kosong), diisi backend dari `X-Session-ID`.

Respons 200:
```json
{"strategy_used": "ITEM_BASED_COSINE", "recommendations": [{"product_id": "uuid", "score": 0.42}]}
```
`strategy_used`: `ITEM_BASED_COSINE` | `TRUNCATED_SVD` | `POPULARITY_FALLBACK`. Nama, harga, dan gambar dilengkapi backend dari database.
Produk di `exclude_product_ids` tidak dikembalikan (disaring sebelum dipotong ke `k`).

Antarmuka yang dipanggil dari `recsys/inference.py`:
```python
recommend(store_id, k, session_events, purchased_product_ids, exclude_product_ids)
    -> (strategy_used, [(product_id, score), ...])   # toko tak dikenal: KeyError; artefak belum termuat: RuntimeError
```

**Riwayat promosi disimpan oleh backend** (tabel `promo_generations`); layanan ini tidak menyentuh database.

## Kode error
`200` sukses (termasuk fallback template di `/v1/promo`) | `401` `X-API-Key` salah (hanya bila `AI_SERVICE_KEY` diset) | `422` input tidak valid | `404` `store_id` tidak dikenal model | `503` model rekomendasi belum termuat | `500` kegagalan tak terduga.

## Batasan yang diketahui
- Gemini belum diuji dengan kunci asli (tes memakai tiruan); uji manual dengan `scripts/uji_promo.py`.
- Contoh few-shot di `promo.py` masih contoh umum, belum dari promosi Pizza Gaza asli.
- Belum ada rate limit; backend sebaiknya tidak memanggil `/v1/promo` beruntun cepat.
- Panggilan Gemini sinkron (bisa beberapa detik); layanan memakai timeout `GEMINI_TIMEOUT_S`, backend tetap sebaiknya punya timeout sendiri (>= 20 detik).

## Deploy
`Dockerfile` disediakan (cocok untuk Render / Railway / Hugging Face Spaces / Cloud Run).
```bash
docker build -t ai-service .
docker run -p 8000:8000 -e GEMINI_API_KEY="isi-kunci-tim" ai-service
```
Di hosting, isi `GEMINI_API_KEY` lewat menu Environment Variables (bukan di kode). Cek hidup: `GET /health`.

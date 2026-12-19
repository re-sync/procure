# Layanan AI pakaiby: Rekomendasi Produk dan Teks Promosi (Tim A26-CS051)

Layanan AI berbasis FastAPI untuk platform katalog dan pencatatan pesanan multi-seller pakaiby (prototype/MVP) pada UMKM Pizza Gaza. Layanan ini menyediakan dua fitur AI:

| Fitur | Endpoint | Dokumentasi |
|---|---|---|
| Rekomendasi produk berbasis machine learning | `POST /v1/recommend` | Bagian A |
| Generator teks promosi berbasis Gemini | `POST /v1/promo` | Bagian B |
| Pemeriksaan status layanan | `GET /health` | Endpoint health check |

Dokumentasi API interaktif (Swagger UI) tersedia di `/docs` saat layanan dijalankan lokal. Di produksi `/docs` sengaja ditutup (lihat A8.6), sehingga spesifikasi API tersedia sebagai file `docs/openapi.json`, sedangkan dokumentasi tambahan rekomendasi produk ada di `docs/api_contract_recommendation.md`.

## Library dan Dependensi

### Dependensi AI Service

| Library | Kegunaan |
|---|---|
| `fastapi` | Framework REST API |
| `uvicorn[standard]` | Menjalankan server FastAPI |
| `pydantic` | Validasi data request dan response |
| `google-genai` | Integrasi Gemini API untuk generator promosi |
| `pytest` | Pengujian otomatis |
| `httpx` | HTTP client dan pengujian API |
| `python-dotenv` | Membaca konfigurasi dari file `.env` |
| `numpy` | Operasi numerik untuk kebutuhan rekomendasi |

### Library Pengembangan Model Rekomendasi

| Library | Versi | Kegunaan |
|---|---|---|
| `pandas` | 3.1.1 | Pengolahan data |
| `numpy` | 2.5.5 | Operasi numerik dan matriks |
| `scikit-learn` | 1.9.1 | Algoritma machine learning dan evaluasi model |
| Jupyter Notebook | 7.6.6 | Menjalankan notebook walkthrough |

**Versi Python.** Pelatihan dan evaluasi dijalankan di Python 3.12.10 (lokal). Server produksi memakai Python 3.12, sedangkan `Dockerfile` memakai Python 3.11. Karena itu artefak model disimpan sebagai JSON, bukan joblib (lihat A8.2).

**Versi library layanan.** `requirements.txt` layanan belum mengunci versi, sehingga versi yang terpasang mengikuti rilis terbaru saat `pip install` dijalankan. Library layanan sengaja tidak memuat pandas dan scikit-learn; keduanya hanya dipakai untuk pelatihan dan evaluasi.

Library pengembangan model rekomendasi dipakai pada preprocessing, pelatihan, evaluasi, dan notebook walkthrough. Nama model Gemini yang dipakai fitur promosi tercantum di B2.

---

# Bagian A. Rekomendasi Produk

## A1. Masalah yang Diselesaikan

Konsumen yang membuka halaman toko menghadapi 100+ produk, sehingga sulit
menemukan menu yang cocok. Seller juga kehilangan peluang penjualan tambahan
karena menu pendamping tidak terlihat.

Model rekomendasi menjawab pertanyaan: *"Produk apa yang cocok ditawarkan
kepada sesi belanja ini?"*. Konsumen tidak perlu login, jadi sesi dikenali lewat
`sesi_id` (UUID acak yang disimpan di browser). Model dilatih offline dari riwayat
pesanan dan event (lihat, keranjang), lalu menampilkan k produk teratas di halaman
toko pada bagian "Rekomendasi untuk Anda". Produk yang sudah dibeli atau sedang
dipesan tidak ditampilkan lagi, dan sesi tanpa riwayat mendapat produk terlaris
di toko itu (fallback popularitas).

Tiga pendekatan dibandingkan dengan metrik dan skema yang sama: popularitas
(baseline), Item-Based Cosine Similarity (Model 1), dan TruncatedSVD (Model 2).
Satu metode tambahan di luar rencana awal, co-occurrence P(B/A), ikut dibandingkan
sebagai pembanding.

## A2. Sumber Data

| Sumber | Kegunaan |
|---|---|
| Database `backend/procura.db` (SQLite) | **Sumber data model.** Dibaca read-only lewat `db_loader.py`, satu toko per evaluasi. Tabel yang dipakai: `products`, `orders`, `order_items`, `event_interaksi` |
| Seeder `backend/scripts/seed_database.py` | Mengisi `procura.db` dari data dummy tim Data Science (`analytics/data/synthetic_dataset.json`, seed 42): 2 toko (Pizza Gaza dan Dapur Frozen Mitra), 121 produk, 300 pesanan, ±1.500 event. Pesanan dipilih acak seragam |
| Seeder `backend/scripts/seed_realistic_3months.py` | Menambah simulasi 3 bulan dengan pola kombo menu untuk satu toko berisi 8 menu (180 pesanan, 884 event). Seed 42, tetapi tanggal dihitung dari waktu seeder dijalankan |
| Katalog publik pizzagaza.com | Referensi nama dan jenis produk, bukan data latih |
| Gemini API | Fitur generator teks promosi (modul terpisah, bukan bagian model rekomendasi) |
| Database demo tim Full Stack (`pizza-gaza-recsys-demo.sqlite`) | Melatih artefak layanan dan menjadi dataset ketiga evaluasi (hasil di A4, konfigurasi tidak disetel ulang). Satu toko Pizza Gaza (`4e2d5c76-...`), 8 produk, 180 pesanan (19 DITOLAK), 900 event (540 VIEW, 360 ADD_TO_CART), 1 Sep sampai 29 Nov 2026. Data pribadi dikeluarkan dan ID sesi disamarkan. Tidak di-commit |
| Export data produksi (`recsys_export.sqlite`, dari tim Full Stack, 19 Des 2026) | Hanya untuk melatih artefak layanan, bukan evaluasi. Dua toko produksi (6 dan 2 produk), 8 pesanan, 12 item pesanan, 59 event (52 VIEW, 7 ADD_TO_CART). Hanya ID dan jenis event, tanpa data pribadi atau harga. Tidak di-commit |

**Tiga dataset dalam evaluasi:**

- **Dataset utama: toko seeder (8 menu).** Dipakai untuk memilih model karena
  memuat pola pembelian yang bisa dipelajari. 161 pesanan valid (180 pesanan, 19
  DITOLAK), 8 produk, rentang 9 Sep sampai 5 Des 2026.
- **Dataset pembanding: data v1 (121 produk, 2 toko).** 300 pesanan, 585 item
  pesanan, ±1.500 event, rentang 19 Okt sampai 18 Nov 2026. Hasil v1 dihitung dari
  file JSON DS (isinya hampir identik dengan isi `procura.db` hasil `seed_database.py`).
  Pembelian di data ini acak seragam.
- **Dataset ketiga: toko demo (Pizza Gaza, 8 menu).** Dari database demo tim
  Full Stack, dievaluasi tanpa setel ulang konfigurasi (hasil di A4).

Artefak layanan dilatih dari `procura.db`, database demo, dan export produksi di atas. Angka evaluasi berasal dari toko seeder, data v1, dan toko demo; export produksi tidak dipakai untuk evaluasi.

**Cara mengulang pengisian data (dari folder `backend`, dengan venv aktif):**

1. `alembic upgrade head` membuat `procura.db` dengan 7 tabel kosong.
2. `python scripts/seed_database.py` mengisi data v1.
3. `python scripts/seed_realistic_3months.py` mengisi simulasi 3 bulan.

**Reproduksibilitas:** seeder kedua memakai seed 42, tetapi tanggal pesanan
dihitung mundur dari waktu seeder dijalankan, dan status pesanan yang berumur
satu hari atau kurang dipilih dengan bobot berbeda. Menjalankan ulang di hari lain
menghasilkan susunan pesanan, cutoff, dan soal uji yang berbeda, sehingga angka bisa
bergeser. Semua angka di README ini dihitung dari snapshot database per 5 Des 2026.

Seluruh data bersifat dummy, bukan data operasional nyata.

## A3. Tahap Preprocessing

Dikerjakan di `db_loader.py` (data dari database), `recsys/data.py` (data v1 dari
JSON), dan `recsys/features.py`, dengan urutan:

1. **Muat tabel** dari `procura.db` (read-only) untuk satu toko, ubah `created_at`
   menjadi datetime, dan pastikan semua jenis event dikenal (VIEW, ADD_TO_CART).
2. **Buang pesanan DITOLAK** karena bukan pembelian sungguhan (toko seeder: 19
   pesanan; data v1: 16 pesanan, 33 item). Event dari sesi tersebut tetap
   dipertahankan sebagai sinyal minat.
3. **Gabungkan item pesanan dengan pesanannya** (toko, sesi, waktu).
4. **Split berdasarkan waktu**: 20% pesanan terbaru menjadi data uji (toko seeder:
   32 dari 161 pesanan; data v1: 57 dari 284). Batas waktunya (cutoff) adalah waktu
   pesanan uji tertua (toko seeder: 15 Nov 2026 06:45; data v1: sekitar 12 Nov 2026).
   Data latih hanya memakai pesanan dan event sebelum cutoff.
5. **Buang event milik sesi uji dari data latih**, walaupun terjadi sebelum cutoff,
   karena event itu berisi produk yang akan dijadikan target uji.
6. **Alarm kebocoran** (`check_no_leakage`, diuji di `tests/test_split.py`): program
   berhenti dengan error bila ada pembelian atau event uji yang menyusup ke data latih.
   Alarm ini dipanggil di kedua jalur (data v1 dan database). Pada jalur database,
   konteks tiap soal uji juga hanya memuat event yang terjadi **sebelum** waktu
   pesanan, sama seperti jalur data v1.
7. **Bangun matriks sesi x produk dari data latih saja**. Bobot per interaksi:
   VIEW = 1, ADD_TO_CART = 3, pembelian = 5 (per baris item, kuantitas tidak dikali),
   dijumlahkan per sesi dan produk. Hasil: toko seeder 144 sesi x 8 produk
   (246 pembelian latih dan 702 event latih); data v1 258 sesi x 121 produk dengan
   1.607 interaksi.
8. **Produk dengan data tidak lengkap**: dataset tidak memuat produk nonaktif atau
   kolom produk yang kosong. Produk tanpa riwayat latih tetap mendapat kolom bernilai 0
   di matriks (`reindex`), sehingga ukuran matriks tetap sama dan produk itu tetap
   menjadi kandidat di urutan bawah.

## A4. Model dan Evaluasi

| Model | Ringkasan |
|---|---|
| Baseline popularitas | Produk paling sering dibeli di toko itu (data latih), per toko |
| Model 1: Item-Based Cosine | Kemiripan cosine antar produk dari matriks; skor kandidat = jumlah kemiripan dengan produk di konteks sesi, dibobot. Hyperparameter: jumlah tetangga (tiap produk hanya menyimpan N tetangga terdekat) |
| Model 2: TruncatedSVD | Matriks dipampatkan ke `n_components` faktor laten (`random_state=42`, dilatih hanya pada data latih). Konteks sesi diproyeksikan ke faktor laten (`transform`) lalu dikembalikan ke skor tiap produk (`inverse_transform`). `n_components` harus lebih kecil dari jumlah produk |
| Pembanding tambahan: co-occurrence P(B/A) | Di luar rencana awal. Dari pesanan latih, hitung peluang produk B dibeli bila A dibeli; skor = jumlah (bobot A x P(B/A)) |

**Skema evaluasi** (sama untuk semua model): setiap item pada pesanan uji
disembunyikan bergantian sebagai target (leave-one-item-out), sehingga 32 pesanan
menghasilkan 65 soal di toko seeder (data v1: 57 pesanan, 105 soal: 78 di Pizza Gaza,
27 di Dapur Frozen Mitra). Konteks tiap soal adalah item lain di pesanan itu ditambah
event sesi tersebut yang terjadi sebelum pesanan, **tanpa event produk target**. Kandidat dibatasi pada toko yang
sama dan produk yang sudah ada di pesanan dibuang. Metrik: hit rate@k dan
precision@k, untuk k = 2 dan k = 4 (halaman toko menampilkan 4 produk). Karena tiap
soal punya satu target, precision@k = hit rate@k / k; keduanya bukan bukti independen.
Pembanding "acak" adalah nilai harapan menebak k produk sembarang dari kandidat yang
tersedia.

**Kriteria pemilihan model** dikunci sebelum melihat hasil dataset utama: hit@4
gabungan tertinggi **dan** di atas peluang acak. Jika tidak ada yang memenuhi, ditulis
"belum ada model yang terbukti lebih baik".

### Hasil dataset utama: toko seeder (8 menu, 65 soal)

| Model | Hit@2 | Precision@2 | Hit@4 | Precision@4 |
|---|---|---|---|---|
| Popularitas | 25 (38,5%) | 19,23% | 45 (69,2%) | 17,31% |
| Cosine (tetangga=2) | 38 (58,5%) | 29,23% | 53 (81,5%) | 20,38% |
| **Cosine (tetangga=4)** | 39 (60,0%) | 30,00% | **55 (84,6%)** | 21,15% |
| Cosine (tetangga=semua) | 40 (61,5%) | 30,77% | 53 (81,5%) | 20,38% |
| SVD (n=2) | 27 (41,5%) | 20,77% | 41 (63,1%) | 15,77% |
| SVD (n=4) | 34 (52,3%) | 26,15% | 49 (75,4%) | 18,85% |
| SVD (n=6) | 38 (58,5%) | 29,23% | 54 (83,1%) | 20,77% |
| Co-occurrence P(B/A) | 40 (61,5%) | 30,77% | 51 (78,5%) | 19,62% |
| acak (referensi) | 19 (29,3%) | 14,64% | 38,1 (58,6%) | 14,64% |

Pengaruh hyperparameter:

- **Jumlah tetangga (cosine):** 2, 4, dan semua tetangga memberi hit@4 53, 55, dan
  53. Selisihnya 1-2 hit, tidak bermakna. Katalog hanya 8 produk, jadi membatasi
  tetangga hampir tidak mengubah apa pun.
- **n_components (SVD):** hit@4 naik dari 41 (n=2) ke 49 (n=4) dan 54 (n=6). Faktor
  yang terlalu sedikit membuang pola pasangan produk. Nilai maksimum yang boleh
  dipakai adalah 7 (dari 8 kolom), sehingga tidak ada ruang untuk naik lebih jauh.

### Hasil dataset pembanding: data v1 (121 produk, 105 soal)

| Model | Hit@2 | Precision@2 | Hit@4 | Precision@4 |
|---|---|---|---|---|
| Popularitas | 6 (5,7%) | 2,86% | 8 (7,6%) | 1,90% |
| Item-based cosine (semua) | 2 (1,9%) | 0,95% | 7 (6,7%) | 1,67% |
| Cosine (tetangga=10) | 3 (2,9%) | 1,43% | 6 (5,7%) | 1,43% |
| Cosine (tetangga=30) | 2 (1,9%) | 0,95% | 7 (6,7%) | 1,67% |
| SVD (n=5) | 6 (5,7%) | 2,86% | 9 (8,6%) | 2,14% |
| SVD (n=10) | 3 (2,9%) | 1,43% | 7 (6,7%) | 1,67% |
| SVD (n=20) | 2 (1,9%) | 0,95% | 4 (3,8%) | 0,95% |
| acak (referensi) | 5,4 (5,1%) | 2,57% | 10,8 (10,3%) | 2,57% |

Di data v1 tidak ada model yang melampaui peluang acak. Satu-satunya tren yang
terlihat: SVD menurun saat n_components dinaikkan (9, 7, 4 di hit@4). Co-occurrence
tidak dievaluasi di data v1.

### Hasil dataset ketiga: toko demo (Pizza Gaza, 8 menu, 67 soal)

Database demo tim Full Stack (satu toko, 8 produk), dievaluasi dengan skema yang sama.
Konfigurasi **tidak disetel ulang**: hanya Item-Based Cosine (tetangga=4), yang terpilih di toko
seeder, dibandingkan dengan popularitas dan peluang acak. Kriteria dikunci sebelum melihat
hasil: hit@4 harus di atas popularitas dan di atas acak. Cutoff 12 Nov 2026 21:21, matriks
latih 141 x 8.

| Model | Hit@2 | Precision@2 | Hit@4 | Precision@4 |
|---|---|---|---|---|
| Popularitas | 23 (34,3%) | 17,16% | 49 (73,1%) | 18,28% |
| Cosine (tetangga=4) | 44 (65,7%) | 32,84% | 59 (88,1%) | 22,01% |
| acak (referensi) | 20,2 (30,2%) | 15,09% | 40,4 (60,3%) | 15,09% |

Cosine memenuhi kriteria di toko ini. Batasannya sama dengan dataset utama: satu pesanan
menghasilkan beberapa soal sehingga soal tidak independen, dan skor tinggi menunjukkan
pipeline menemukan pola yang dibuat generator data dummy, bukan performa di Pizza Gaza
nyata. Skrip: `run_eval_demo.py`.

### Alasan pemilihan model terbaik

Berdasarkan kriteria terkunci, model terpilih adalah **Item-Based Cosine (tetangga=4)**
pada dataset utama: hit@4 tertinggi (55 dari 65) dan jauh di atas peluang acak
(38,1). Perlu dibaca jujur:

- Keunggulannya atas SVD n=6 (54), Cosine tetangga=2/semua (53), dan co-occurrence
  (51) hanya 1-4 hit dari 65 soal. Selisih sekecil itu tidak terbukti bermakna.
  Yang terbukti hanya bahwa kelompok cosine, SVD n=6, dan co-occurrence jelas lebih
  baik daripada popularitas dan peluang acak (di k=2, sekitar dua kali peluang acak).
- Kriteria menentukan pilihan. Kesederhanaan menjadi alasan pendukung: dengan 8
  produk, SVD n=6 hampir tidak memampatkan apa-apa (6 dari 8 dimensi), padahal
  fungsi SVD adalah merangkum banyak produk ke sedikit faktor laten. Cosine lebih
  mudah dijelaskan ke seller dan hasilnya tidak kalah.
- SVD tetap dilaporkan karena merupakan Model 2 pada rencana proyek. Co-occurrence
  ditambahkan di luar rencana dan tidak mengganti model terpilih.
- Di data v1 kriteria tidak terpenuhi oleh model mana pun, sehingga tidak ada model
  yang terbukti lebih baik di data tanpa pola.
- Skor tinggi di dataset utama menunjukkan pipeline mampu menemukan pola kombo yang
  ditanam seeder. Itu bukan bukti performa pada data Pizza Gaza sungguhan.

## A5. Keputusan

| Keputusan | Alasan |
|---|---|
| Data model dibaca dari `procura.db` | Arahan tim Data Science; database adalah sumber yang sama dengan backend |
| Dataset utama = toko seeder 8 menu, data v1 sebagai pembanding | Hanya toko seeder yang memuat pola pembelian yang bisa dipelajari |
| Satuan evaluasi = sesi (bukan konsumen), split waktu per pesanan | Aplikasi tidak punya akun konsumen, dan di dataset satu pesanan = satu `sesi_id` |
| Pembelian DITOLAK dibuang, event-nya dipertahankan | Penolakan oleh seller bukan perubahan minat konsumen |
| Bobot event 1 / 3 / 5 | Sama dengan dokumentasi Data Science (`analytics/README.md`) |
| Model 1 murni interaksi, tanpa teks produk | Spesifikasi menyebut item-based cosine; menambah teks berarti hybrid (di luar scope) |
| Kriteria model terpilih dikunci sebelum melihat hasil | Mencegah memilih model setelah melihat angka |
| Co-occurrence ditambahkan sebagai pembanding | Tidak ada di rencana awal; ikut evaluator dan kriteria yang sama, tidak mengganti model terpilih |
| Hasil dataset v1 dilaporkan gabungan dan per toko | Toko kecil (15 produk) membuat angka gabungan terlihat lebih tinggi |
| Layanan hanya membuang `exclude_product_ids` kiriman backend | Kebijakan produk yang dibuang diatur backend; layanan tidak menyimpan status |

## A6. Keterbatasan

- Data sintetis dan kecil. Pada data v1, produk di tiap pesanan dipilih acak
  seragam sehingga hampir tidak ada pola selera. Pada toko seeder, pola kombo
  ditanam oleh seeder, jadi skor tinggi mencerminkan pola buatan, bukan perilaku
  konsumen nyata. Hasil metrik tidak menjamin performa di data nyata.
- Pola kombo hanya ada di toko 8 menu. Toko Pizza Gaza dan Dapur Frozen Mitra di
  database yang dipakai berisi data v1 (acak).
- Toko seeder hanya punya 8 produk, sehingga hit@4 hampir jenuh (peluang acak
  sudah 58,6%). Hit@2 lebih informatif.
- 65 soal uji berasal dari 32 pesanan, jadi soal-soal itu tidak sepenuhnya
  independen. Selisih satu sampai beberapa hit tidak bermakna.
- Tuning hyperparameter dan pelaporan memakai data uji yang sama, sehingga angka
  konfigurasi terbaik bukan estimasi bersih.
- Tanggal pesanan seeder bergantung pada waktu jalan (lihat bagian A2), jadi angka
  hanya dijamin untuk snapshot 5 Des 2026.
- Nama toko seeder di database kosong; di tabel hasil toko ini diberi label
  "toko seeder (8 menu)".
- Satu pesanan = satu sesi di dataset, sedangkan di aplikasi `sesi_id` disimpan di
  browser dan bisa punya banyak pesanan. Evaluasi leave-last-out per konsumen tidak
  dapat dilakukan.
- Matriks sangat jarang terisi (data v1: sekitar 3,4% sel terisi).
- Event ADD_TO_CART di dataset selalu jatuh pada produk yang akhirnya dibeli. Untuk
  mencegah kebocoran, event produk target dibuang dari konteks uji.
- Fallback popularitas di backend menghitung total kuantitas dari semua status
  pesanan, sedangkan baseline yang dievaluasi di sini menghitung baris item dari
  data latih tanpa pesanan DITOLAK.

## A7. Cara Menjalankan

**Memasang library.** Dari folder `ai-service` dengan virtual environment aktif:

```
pip install -r requirements.txt
pip install pandas==3.1.1 scikit-learn==1.9.1
pip install notebook==7.6.6
```

Baris pertama memasang library layanan. Baris kedua memasang library latih yang sengaja tidak ada di `requirements.txt` (dibutuhkan skrip evaluasi dan pelatihan). Baris ketiga hanya diperlukan untuk membuka notebook walkthrough.

**Menjalankan.** Dari folder `ai-service` dengan virtual environment aktif:

- Tes: `python -m pytest -q`
- Preprocessing data v1: `python -c "from recsys import data; d = data.prepare_data(); print(d['cutoff'], len(d['cases']))"`
- Preprocessing dari database: `python -c "from db_loader import prepare_data_db; d = prepare_data_db(r'..\backend\seed_work.db', '<ID toko 8 menu>'); print(d['cutoff'], len(d['cases']))"`
- Evaluasi dan tabel dataset utama: `python run_eval_db.py`
- Evaluasi data v1: `python run_eval.py`
- Notebook walkthrough alur model: `notebooks/recsys_walkthrough.ipynb`. Buka dengan Jupyter dari folder `ai-service/notebooks`, lalu *Run All* (membaca database secara read-only dan mencari toko 8 menu otomatis)

ID toko 8 menu dicari dengan:
`select store_id, count(*) from products group by store_id having count(*)=8`.

## A8. Layanan Inferensi Rekomendasi

### A8.1 Alur

Model dilatih offline, disimpan sebagai satu file artefak, lalu dimuat layanan AI
(FastAPI) saat start. Layanan AI terpisah dari backend, sesuai Project Plan.
Frontend tidak memanggil layanan ini langsung.

1. Konsumen membuka halaman toko, lalu frontend meminta rekomendasi ke backend.
2. Backend memanggil `POST /v1/recommend` di layanan AI (lewat env `AI_SERVICE_URL`)
   dengan ID toko, jumlah k, event sesi, produk yang sudah dibeli, dan produk yang
   harus dikecualikan.
3. Layanan AI mengembalikan `strategy_used` dan daftar produk beserta skor.
4. Jika layanan AI gagal atau lambat, backend jatuh ke popularitas miliknya sendiri.

Backend punya dua jalur lewat `AI_SERVICE_URL`: terisi berarti memanggil layanan AI,
kosong berarti memakai model joblib lama. Respons jalur joblib tetap bertuliskan
`ITEM_BASED_COSINE`, sehingga dari respons saja kedua jalur tidak bisa dibedakan.
Cara membedakannya adalah memeriksa log layanan AI: harus ada `POST /v1/recommend`.
Di mode production backend, `AI_SERVICE_URL` wajib `https://` dan `AI_SERVICE_KEY`
minimal 32 karakter.

### A8.2 Artefak dan alasan memakai JSON

Artefak adalah satu file JSON berisi, per toko (`store_id`): daftar `product_ids`,
matriks kemiripan (similarity), dan popularitas. Isinya mencakup 6 toko. Artefak dilatih ulang pada 19 Des 2026 dengan menambahkan dua toko produksi:

| Toko | Produk |
|---|---|
| `aaaaaaaa` | 106 |
| `bbbbbbbb` | 15 |
| `eb823b48` | 8 |
| `4e2d5c76-251c-4c97-ba1e-cf77f5d4fe2f` (Pizza Gaza demo) | 8 |
| `4281765e-e8cf-4505-bd54-c2949c155fd9` (produksi, `reseller-contoh`) | 6 |
| `e7b74352-bc60-4614-b7c8-0163b79ba263` (produksi) | 2 |

Dua toko produksi hanya memiliki data sangat kecil (matriks sesi x produk 7 x 6 dan 2 x 2), sehingga retrain ini bertujuan agar toko dikenal layanan, bukan untuk menilai kualitas model.

Model terpilih adalah Item-Based Cosine (tetangga=4), lihat bagian A4.

Alasan memilih JSON dan bukan joblib:

- **Tidak bergantung versi.** Python lokal dan server produksi 3.12, sedangkan
  `Dockerfile` memakai 3.11. File joblib terikat versi Python dan scikit-learn.
- **Aman dimuat.** Memuat joblib bisa menjalankan kode; JSON hanya data.
- **Layanan ringan.** Layanan hanya butuh numpy, tanpa pandas dan scikit-learn.

Format artefak tidak disyaratkan oleh rubrik; ini keputusan teknis tim.

### A8.3 Modul inferensi

`recsys/inference.py`:
`recommend(store_id, k, session_events, purchased_product_ids, exclude_product_ids)`
mengembalikan `(strategy_used, [(product_id, score)])`.

- `strategy_used`: `ITEM_BASED_COSINE` bila ada riwayat, `POPULARITY_FALLBACK` bila tidak.
- Bobot event: VIEW 1, ADD_TO_CART 3, pembelian 5. Nilai ini disalin dari
  `config.py` dan harus tetap sama dengan bobot saat pelatihan.
- Produk dalam `purchased_product_ids` dan `exclude_product_ids` tidak pernah muncul.
- Produk atau event yang tidak dikenal diabaikan.
- Jika kandidat dengan skor > 0 kurang dari k, sisanya diisi skor 0 dan diurutkan
  menurut popularitas.
- Toko tidak dikenal memunculkan `KeyError`; artefak belum termuat memunculkan
  `RuntimeError`.

### A8.4 Endpoint

`POST /v1/recommend` (rincian field ada di `docs/api_contract_recommendation.md`,
versi 0.2). Jika `AI_SERVICE_KEY` diisi, header `X-API-Key` wajib dikirim.

| Status | Arti |
|---|---|
| 200 | Berhasil |
| 401 | Header `X-API-Key` salah atau tidak dikirim (hanya bila `AI_SERVICE_KEY` diisi) |
| 404 | Toko tidak dikenal |
| 422 | Input tidak valid |
| 503 | Artefak belum termuat |
| 500 | Kesalahan server tak terduga |

Endpoint lain: `GET /health` (tanpa autentikasi) dan Swagger di `/docs`
(hanya lokal; di produksi ditutup, lihat A8.6). Batas waktu panggilan rekomendasi
2 detik (promo 20 detik).

#### Penanganan kegagalan

Prinsipnya: kegagalan di layanan AI tidak boleh membuat halaman toko kosong atau error. Layanan membalas dengan kode status yang jelas, dan backend menyiapkan cadangan.

| Kondisi | Perilaku layanan AI | Dampak ke konsumen |
|---|---|---|
| Sesi tanpa riwayat (tidak ada event atau pembelian) | `200`, `strategy_used = POPULARITY_FALLBACK`, produk terlaris toko | Tetap melihat rekomendasi. Ini perilaku normal, bukan error |
| Produk atau event yang tidak dikenal di request | Diabaikan, tidak memicu error | Tidak ada |
| Kandidat berskor > 0 kurang dari k | Sisanya diisi skor 0, diurutkan menurut popularitas | Tetap mendapat k produk |
| Produk sudah dibeli atau ada di `exclude_product_ids` | Tidak pernah ditampilkan | Tidak melihat produk yang sudah dibeli |
| `store_id` tidak dikenal artefak | `404` | Backend jatuh ke popularitas miliknya |
| Input tidak sesuai kontrak | `422` | Backend jatuh ke popularitas miliknya |
| Artefak belum termuat | `503` | Backend jatuh ke popularitas miliknya |
| Kesalahan tak terduga | `500` | Backend jatuh ke popularitas miliknya |
| `X-API-Key` salah atau hilang | `401` | Backend jatuh ke popularitas miliknya |
| Layanan AI lambat (lebih dari 2 detik) atau mati | Tidak ada respons tepat waktu | Backend jatuh ke popularitas miliknya |

Fallback popularitas di backend menghitung dengan cara yang sedikit berbeda dari baseline evaluasi (lihat A6), sehingga urutannya bisa tidak persis sama dengan `POPULARITY_FALLBACK` layanan AI.

**Yang sudah diuji online:** kasus `404` untuk toko produksi (18 Des 2026), dengan aplikasi tetap berjalan memakai fallback backend tanpa galat. Kasus lain di tabel (`422`, `503`, `401`, layanan mati) belum diuji di layanan online (lihat A8.7).

### A8.5 Pelatihan artefak

Artefak dilatih dengan `train_artifacts.py`, yang menerima satu atau beberapa database
SQLite lewat argumen. Pelatihan memakai semua pesanan valid tanpa split uji,
karena artefak ini untuk layanan, bukan evaluasi. Pelatihan dijalankan manual dan belum
otomatis, sengaja, karena data dummy bersifat statis.
Karena pelatihan manual, toko yang dibuat setelah pelatihan belum dikenal artefak dan mendapat `404`
dari layanan AI sampai artefak dilatih ulang dan dideploy. Selama itu backend memakai popularitasnya sendiri, sehingga halaman toko tetap tampil.

Contoh menjalankan, dari folder `ai-service` (urutan argumen penting: bila ada `store_id` yang sama, database yang terakhir menimpa, jadi export produksi ditaruh paling akhir):

`python train_artifacts.py ..\backend\seed_work.db <database demo> <export produksi>`

### A8.6 Hosting

| Item | Keterangan |
|---|---|
| Platform | VPS IDCloudHost (Jakarta), Ubuntu 26.04 LTS, 2 vCPU, RAM 2 GB |
| URL aplikasi | https://pakaiby.com |
| URL layanan AI | https://pakaiby.com/ai |
| Tanggal deploy | 16 Desember 2026 |
| Runtime | Python 3.12 (virtualenv dibuat dengan `uv`), dijalankan sebagai service systemd `pakaiby-ai` |

**Arsitektur singkat.** Layanan AI berjalan di `127.0.0.1:8001` dan tidak dibuka
langsung ke internet. Caddy menjadi reverse proxy dengan HTTPS otomatis (Let's
Encrypt) dan meneruskan `https://pakaiby.com/ai/*` ke layanan ini dengan awalan
`/ai` dihapus. Firewall hanya membuka port 22, 80, dan 443.

**Endpoint**

| Method | Path publik | Fungsi | Autentikasi |
|---|---|---|---|
| GET | `/ai/health` | Cek status layanan | Tidak perlu |
| POST | `/ai/v1/promo` | Generate teks promosi (Gemini, cadangan template) | Header `X-API-Key` |
| POST | `/ai/v1/recommend` | Rekomendasi produk | Header `X-API-Key` |

**Environment variable** (nilai hanya ada di file `.env` server dengan izin 600,
tidak pernah di repositori)

| Variabel | Keterangan |
|---|---|
| `AI_SERVICE_KEY` | Kunci antar-layanan; backend wajib mengirimnya di header `X-API-Key`. Nilainya sama dengan `AI_SERVICE_KEY` di backend |
| `GEMINI_API_KEY` | API key Gemini untuk fitur promosi |
| `GEMINI_MODEL` | Model Gemini, dipisahkan koma; urutan dan isinya lihat B2 |
| `GEMINI_TIMEOUT_S` | Batas waktu per panggilan model (produksi: 15 detik) |

Di sisi backend: `AI_SERVICE_URL=https://pakaiby.com/ai` dan `AI_SERVICE_KEY`
(nilai sama). Timeout backend untuk promosi minimal 20 detik karena satu
permintaan promosi dibatasi 18 detik di layanan AI.

**Cara cek**

```bash
curl https://pakaiby.com/ai/health
```

Respons sehat berisi `"gemini_key_set": true` dan `"recommender_ready": true`.
Perlu dicatat, `recommender_ready` hanya memeriksa bahwa modul rekomendasi ada,
bukan bahwa artefak sudah termuat atau suatu toko dikenal. Permintaan ke
`/ai/v1/promo` atau `/ai/v1/recommend` tanpa `X-API-Key` yang benar ditolak
dengan `401`.

**Apakah `/docs` publik?** Tidak. Di produksi, `/ai/docs`, `/ai/redoc`, dan
`/ai/openapi.json` sengaja diblokir (404) agar struktur API tidak bisa dipetakan
pihak luar. Swagger tersedia saat layanan dijalankan lokal.

### A8.7 Pengujian

- Tes otomatis layanan AI: 62 lulus (`python -m pytest -q` dari folder
  `ai-service`), termasuk 15 tes untuk rekomendasi. Tes backend: 51 lulus.
- Uji lokal dari backend: Pizza Gaza demo tidak mengembalikan 404, serta fallback
  dan cosine berfungsi.

**Uji online 18 Des 2026 (dilaporkan tim Full Stack):** promosi dari dasbor toko demo lulus (teks dari Gemini), dan `GET /ai/health` mengembalikan JSON sehat. Rekomendasi untuk toko yang dibuat di produksi membalas `404 store_id tidak dikenal model`, karena artefak saat itu hanya memuat ID toko dari data seeder dan database demo. Backend tetap berjalan memakai `POPULARITY_FALLBACK` tanpa galat. Kasus ini menjadi dasar retrain.

**Uji ulang online 19 Des 2026 setelah retrain (dilaporkan tim Full Stack):** toko uji `reseller-contoh`.

| No | Skenario | Hasil diharapkan | Hasil aktual | Status |
|---|---|---|---|---|
| 1 | Langsung ke layanan AI: `POST /v1/recommend` dengan satu event `VIEW` | Tidak 404; `ITEM_BASED_COSINE` | `ITEM_BASED_COSINE`; rekomendasi teratas Croissant Butter (skor 0,79), sesuai pola pesanan demo yang membeli keduanya bersama | Lulus |
| 2 | Lewat backend: `GET /api/v1/recommendations/{store_id}` dengan sesi browser asli yang punya event `VIEW` | `ITEM_BASED_COSINE` | `ITEM_BASED_COSINE` | Lulus |
| 3 | Aplikasi: buka halaman toko, lihat beberapa produk, muat ulang | Bagian "Rekomendasi untuk Anda" tampil | Tampil (sebelum retrain selalu tersembunyi) | Lulus |
| 4 | Bagian "Terpopuler" | `POPULARITY_FALLBACK` sesuai desain | `POPULARITY_FALLBACK` | Lulus |

Layanan AI di-restart setelah artefak baru dideploy. Hasil ini membuktikan integrasi berjalan, bukan kualitas model: data toko uji sangat kecil, dan skor 0 pada slot terakhir berarti model tidak punya sinyal untuk produk itu.

**Belum diuji di layanan online:** pembuangan produk yang sudah dibeli atau ada di keranjang, input salah (`422`), dan layanan AI mati total. Toko yang dibuat setelah retrain diperkirakan tetap `404` (lihat A8.8), tetapi ini belum diuji ulang.

### A8.8 Pengembangan lanjut

- Toko yang dibuat setelah retrain belum dikenal artefak dan tetap mendapat `404` dari layanan AI, lalu memakai `POPULARITY_FALLBACK` di backend (cold start belum ditangani). Belum dikerjakan.
- Melatih ulang artefak secara berkala setelah data seller asli bertambah. Belum dikerjakan.
- Pelatihan otomatis terjadwal, pelatihan langsung dari PostgreSQL, dan memuat ulang artefak tanpa restart layanan. Belum dikerjakan.

# Bagian B. Generator Teks Promosi (Gemini)

## B1. Masalah yang Diselesaikan

Seller UMKM perlu menulis teks promosi secara manual untuk WhatsApp, Instagram, Facebook, dan TikTok. Proses ini memakan waktu, sementara teks yang dibuat model bahasa generatif berisiko salah menyebut nama atau harga produk maupun menambahkan klaim yang tidak diberikan.

Fitur ini menghasilkan teks promosi berdasarkan data katalog (nama, harga, deskripsi, dan foto opsional), kemudian memvalidasi hasilnya terhadap data tersebut. Seller tetap dapat mengedit dan menyalin teks sebelum menggunakannya. Fitur ini **tidak melakukan posting otomatis** ke media sosial.

## B2. Sumber

| Sumber | Kegunaan |
|---|---|
| Gemini API melalui Google AI Studio (tier gratis) | Menghasilkan teks promosi |
| Model utama `gemini-3.5-flash-lite`; model cadangan `gemini-3.6-flash` dan `gemini-3.8-flash` | Urutan model yang dicoba oleh layanan |
| `analytics/data/synthetic_dataset.json` (data dummy tim Data Science yang mengacu pada katalog publik Pizza Gaza) | Sumber produk untuk pengujian |
| Foto uji | Digunakan untuk menguji input foto; sumber foto belum dicantumkan karena belum terkonfirmasi |

Seluruh data produk yang digunakan dalam pengujian bersifat dummy. Versi library mengikuti lingkungan Python yang digunakan untuk menjalankan layanan.

## B3. Cara Kerja

1. **Validasi input.** Jumlah produk harus 1–10. Nama produk wajib diisi dan harga harus berupa bilangan bulat dalam rupiah. Kanal dan gaya harus menggunakan pilihan yang telah ditentukan. Foto bersifat opsional, maksimal 3 file dengan format JPEG, PNG, atau WebP dan ukuran maksimal 2 MB per file. Input yang tidak valid menghasilkan `422`.
2. **Penyusunan prompt.** Instruksi utama dilengkapi contoh *few-shot* untuk produk pizza dan non-pizza. Model harus mempertahankan nama serta harga sesuai data, tidak menambahkan produk, harga, diskon, atau klaim yang tidak diberikan, dan hanya menggunakan informasi yang tersedia dari deskripsi atau foto. Lokasi dan hashtag merek hanya boleh digunakan jika informasinya diberikan.
3. **Pemanggilan Gemini.** Layanan mencoba model secara berurutan ketika model sebelumnya gagal digunakan, misalnya karena layanan sibuk atau kuota. Batas waktu yang dikonfigurasi adalah 15 detik per model dan anggaran total 18 detik.
4. **Validasi keluaran.** Hasil diperiksa untuk memastikan nama dan harga sesuai data serta format mengikuti kanal yang dipilih:
   - WhatsApp Status: maksimal 4 baris dan tanpa hashtag.
   - Instagram Caption: 3–5 hashtag.
   - Facebook Post: maksimal 2 hashtag.
   - TikTok Caption: maksimal 2 baris, 150 karakter, dan 2–4 hashtag.
5. **Percobaan ulang.** Jika hasil tidak memenuhi pemeriksaan, model diberi umpan balik dan diminta menghasilkan teks sekali lagi.
6. **Template cadangan.** Jika Gemini gagal, API key tidak tersedia, waktu habis, atau hasil tetap tidak lolos validasi, layanan mengembalikan teks dari template. Respons tetap `200` dengan `source: "template"` dan alasan pada `warnings`.

## B4. Evaluasi

### Tes otomatis

Sebanyak **62 tes otomatis lulus** pada pengujian terakhir:

| File tes | Jumlah tes | Fokus |
|---|---:|---|
| `tests/test_api.py` | 47 | Endpoint dan validasi API; pemanggilan Gemini menggunakan mock |
| `tests/test_inference.py` | 8 | Inferensi rekomendasi |
| `tests/test_split.py` | 7 | Pembagian data dan pemeriksaan kebocoran |
| **Total** | **62** | |

Tes dapat dijalankan dengan:

```bash
python -m pytest -q
```

### Evaluasi generator promosi

Evaluasi pada `scripts/evaluasi_promo.py` mencakup 20 skenario: empat kanal × tiga gaya dengan dua produk (12 skenario), satu produk (4 skenario), dan tiga produk (4 skenario).

| Indikator | Hasil pengujian terakhir |
|---|---:|
| Keluaran yang dilayani Gemini | 20/20 |
| Nama dan harga lolos validasi | 20/20 |
| Format kanal lolos validasi | 20/20 |
| Rata-rata waktu respons | sekitar 1,4 detik |

Pada hasil CSV terakhir, seluruh skenario menggunakan `gemini-3.5-flash-lite`, kolom `warnings` kosong, dan validasi nama/harga serta format bernilai benar. Kolom penilaian kualitas manual (`skor_natural`, `skor_menarik`, dan `skor_sesuai_tone`) belum diisi. Karena itu, hasil tersebut menunjukkan keberhasilan pemeriksaan teknis, bukan penilaian kualitas bahasa oleh pengguna atau penilai.

Temuan dari pengembangan prompt yang telah diperbaiki meliputi hashtag merek yang terbawa dari contoh *few-shot*, klaim yang tidak tersedia dalam data (misalnya “link di bio” atau “terenak”), sapaan waktu yang tidak diminta, dan penyalinan deskripsi produk secara berlebihan. Dua contoh produk non-pizza, yaitu Ayam Bakar Madu dan Dimsum Goreng, juga telah diuji secara manual; jumlah ini masih terbatas.

Keluaran model generatif dapat berbeda antar-pemanggilan. Angka di atas merupakan hasil pada pengujian tersebut dan bukan jaminan bahwa semua keluaran berikutnya akan identik.

## B5. Penanganan Kegagalan

| Skenario | Hasil yang diharapkan |
|---|---|
| `GEMINI_API_KEY` tidak tersedia | Menggunakan template, respons `200`, dan mengisi `warnings` |
| API key Gemini tidak valid | Menggunakan template, respons `200`, dan mencatat kegagalan |
| Model sibuk atau kuota habis | Mencoba model berikutnya, lalu menggunakan template jika tetap gagal |
| Hasil tidak sesuai format atau nama/harga | Mencoba ulang sekali, lalu menggunakan template jika tetap gagal |
| Input tidak valid | Respons `422` |
| `X-API-Key` salah atau tidak dikirim ketika `AI_SERVICE_KEY` diaktifkan | Respons `401` |
| Terjadi kesalahan server yang tidak tertangani | Respons `500` |

## B6. Kontrak API

### `POST /v1/promo`

Contoh request:

```json
{
  "products": [
    {
      "name": "Pizza Margherita Klasik",
      "price": 65000
    }
  ],
  "channel": "instagram_caption",
  "style": "promo",
  "custom_note": "Buka sampai jam 9 malam",
  "store_name": "Pizza Gaza",
  "store_location": "Malang"
}
```

Ketentuan field:

- `products`: 1–10 produk. Setiap produk wajib memiliki `name` dan `price`; `description` dan `category` bersifat opsional.
- `channel`: `whatsapp_status`, `instagram_caption`, `facebook_post`, atau `tiktok_caption`.
- `style`: `santai`, `formal`, atau `promo`.
- `custom_note`: opsional, maksimal 300 karakter. Informasi tambahan ini dapat digunakan dalam teks promosi.
- `store_name`: opsional, maksimal 100 karakter. Nama toko dapat disebutkan dalam teks dan digunakan sebagai hashtag toko.
- `store_location`: opsional, maksimal 100 karakter. Jika tidak diberikan, model tidak boleh mengarang atau menyebut lokasi.
- `images`: opsional, maksimal 3 gambar. Setiap gambar dikirim sebagai `mime_type` dan `data` Base64 tanpa awalan data URI. Format yang didukung JPEG, PNG, dan WebP; ukuran maksimal 2 MB per gambar.

Contoh respons sukses:

```json
{
  "text": "Nikmati Pizza Margherita Klasik dengan harga Rp65.000! ...",
  "source": "gemini",
  "warnings": []
}
```

`source` menunjukkan apakah teks berasal dari `gemini` atau `template`. Layanan AI ini tidak menyimpan riwayat promosi dan tidak mengakses database aplikasi; penyimpanan riwayat ditangani oleh backend.

| Status | Keterangan |
|---|---|
| `200` | Teks berhasil dihasilkan, baik oleh Gemini maupun template |
| `401` | API key internal `X-API-Key` tidak valid atau tidak dikirim ketika autentikasi diaktifkan |
| `422` | Input tidak memenuhi validasi |
| `500` | Kesalahan server yang tidak tertangani |

Variabel environment:

| Variabel | Fungsi |
|---|---|
| `GEMINI_API_KEY` | API key Gemini. Jika kosong, layanan menggunakan template cadangan |
| `GEMINI_MODEL` | Nama model atau daftar model yang dipisahkan koma |
| `GEMINI_TIMEOUT_S` | Batas waktu pemanggilan per model |
| `AI_SERVICE_KEY` | Jika diisi, endpoint yang dilindungi memerlukan header `X-API-Key` yang sesuai |

## B7. Menjalankan dan Skrip

Dari folder `ai-service`, aktifkan virtual environment dan pasang dependensi:

```bash
pip install -r requirements.txt
```

Salin `.env.example` menjadi `.env`, lalu isi konfigurasi yang diperlukan. Untuk menjalankan layanan secara lokal:

```bash
uvicorn app.main:app --reload
```

Dokumentasi API dapat dibuka melalui `http://localhost:8000/docs`, sedangkan pemeriksaan status layanan tersedia di `http://localhost:8000/health`.

Skrip pengujian dan evaluasi yang tersedia:

| Skrip | Kegunaan |
|---|---|
| `scripts/cek_gemini.py` | Memeriksa koneksi ke Gemini |
| `scripts/uji_promo.py` | Menguji generator teks promosi |
| `scripts/uji_foto.py` | Menguji input foto |
| `scripts/evaluasi_promo.py` | Menjalankan evaluasi 20 skenario dan menghasilkan CSV |

Tes otomatis:

```bash
python -m pytest -q
```

## B8. Keterbatasan

- Evaluasi 20 skenario terakhir seluruhnya dilayani oleh `gemini-3.5-flash-lite`; model cadangan belum dievaluasi dengan cakupan yang sama.
- Validasi memeriksa konsistensi nama, harga, dan format kanal. Validasi tersebut tidak menjamin kualitas gaya bahasa atau kebenaran semua informasi yang ditafsirkan dari foto.
- Contoh *few-shot* dan sebagian besar skenario pengujian masih berfokus pada produk pizza. Produk non-pizza baru diuji secara manual pada dua contoh.
- Data yang digunakan untuk pengujian bersifat dummy sehingga hasil evaluasi belum sepenuhnya menggambarkan performa pada penggunaan seller sungguhan.
- Penggunaan Gemini tier gratis mengikuti batas kuota dan ketentuan layanan Google. Pengujian sebaiknya tidak mengirimkan data pribadi atau data operasional yang sensitif.
- Pemanggilan model memiliki batas waktu (*timeout*) untuk membatasi durasi proses. Namun, waktu respons tetap dapat dipengaruhi oleh kondisi layanan Gemini dan proses fallback ketika model utama mengalami kegagalan.

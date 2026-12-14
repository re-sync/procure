# Layanan AI Rekomendasi Produk (Procura, tim A26-CS051)

Modul rekomendasi untuk platform katalog dan pencatatan pesanan multi-seller
(prototype/MVP, data dummy) milik UMKM Pizza Gaza (pizza dan frozen food).
Folder ini berisi paket `recsys` (data, model, evaluasi) dan tes.

## 1. Masalah yang Diselesaikan

Konsumen yang membuka halaman toko menghadapi 100+ produk, sehingga sulit
menemukan menu yang cocok. Seller juga kehilangan peluang penjualan tambahan
karena menu pendamping tidak terlihat.

Model rekomendasi menjawab pertanyaan: *"Produk apa yang cocok ditawarkan
kepada sesi belanja ini?"*. Konsumen tidak perlu login, jadi sesi dikenali lewat
`sesi_id` (UUID acak yang disimpan di browser). Model dilatih offline dari riwayat
pesanan dan event (lihat, keranjang), lalu menampilkan k produk teratas di halaman
toko pada bagian "Saran Menu Pendamping". Produk yang sudah dibeli atau sedang
dipesan tidak ditampilkan lagi, dan sesi tanpa riwayat mendapat produk terlaris
di toko itu (fallback popularitas).

Tiga pendekatan dibandingkan dengan metrik dan skema yang sama: popularitas
(baseline), Item-Based Cosine Similarity (Model 1), dan TruncatedSVD (Model 2).
Satu metode tambahan di luar rencana awal, co-occurrence P(B/A), ikut dibandingkan
sebagai pembanding.

## 2. Sumber Data

| Sumber | Kegunaan |
|---|---|
| Database `backend/procura.db` (SQLite) | **Sumber data model.** Dibaca read-only lewat `db_loader.py`, satu toko per evaluasi. Tabel yang dipakai: `products`, `orders`, `order_items`, `event_interaksi` |
| Seeder `backend/scripts/seed_database.py` | Mengisi `procura.db` dari data dummy tim Data Science (`analytics/data/synthetic_dataset.json`, seed 42): 2 toko (Pizza Gaza dan Dapur Frozen Mitra), 121 produk, 300 pesanan, ±1.500 event. Pesanan dipilih acak seragam |
| Seeder `backend/scripts/seed_realistic_3months.py` | Menambah simulasi 3 bulan dengan pola kombo menu untuk satu toko berisi 8 menu (180 pesanan, 884 event). Seed 42, tetapi tanggal dihitung dari waktu seeder dijalankan |
| Katalog publik pizzagaza.com | Referensi nama dan jenis produk, bukan data latih |
| Gemini API | Fitur generator teks promosi (modul terpisah, bukan bagian model rekomendasi) |
| Database demo tim Full Stack (`pizza-gaza-recsys-demo.sqlite`) | Hanya untuk melatih artefak layanan, bukan untuk evaluasi. Satu toko Pizza Gaza (`4e2d5c76-...`), 8 produk, 180 pesanan (19 DITOLAK), 900 event (540 VIEW, 360 ADD_TO_CART), 1 Sep sampai 29 Nov 2026. Data pribadi dikeluarkan dan ID sesi disamarkan. Tidak di-commit |

**Dua dataset dalam evaluasi:**

- **Dataset utama: toko seeder (8 menu).** Dipakai untuk memilih model karena
  memuat pola pembelian yang bisa dipelajari. 161 pesanan valid (180 pesanan, 19
  DITOLAK), 8 produk, rentang 9 Sep sampai 5 Des 2026.
- **Dataset pembanding: data v1 (121 produk, 2 toko).** 300 pesanan, 585 item
  pesanan, ±1.500 event, rentang 19 Okt sampai 18 Nov 2026. Hasil v1 dihitung dari
  file JSON DS (isinya hampir identik dengan isi `procura.db` hasil `seed_database.py`).
  Pembelian di data ini acak seragam.

Artefak layanan dilatih dari `procura.db` dan database demo di atas, sedangkan angka evaluasi
hanya berasal dari toko seeder dan data v1.

**Cara mengulang pengisian data (dari folder `backend`, dengan venv aktif):**

1. `alembic upgrade head` membuat `procura.db` dengan 7 tabel kosong.
2. `python scripts/seed_database.py` mengisi data v1.
3. `python scripts/seed_realistic_3months.py` mengisi simulasi 3 bulan.

**Reproduksibilitas:** seeder kedua memakai seed 42, tetapi tanggal pesanan
dihitung mundur dari waktu seeder dijalankan, dan status pesanan yang berumur
satu hari atau kurang dipilih dengan bobot berbeda. Menjalankan ulang di hari lain
menghasilkan susunan pesanan, cutoff, dan soal uji yang berbeda, sehingga angka bisa
bergeser. Semua angka di README ini dihitung dari snapshot database per 5 Des 2026
(`seed_work_5des.db`, tidak di-commit).

Seluruh data bersifat dummy, bukan data operasional nyata.

## 3. Tahap Preprocessing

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

## 4. Model dan Evaluasi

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

## 5. Library

| Library | Versi |
|---|---|
| Python | 3.12.10 |
| pandas | 3.1.1 |
| numpy | 2.5.5 |
| scikit-learn | 1.9.1 |
| pytest | 9.2.0 |
| FastAPI | 0.165.0 |
| SQLite (`sqlite3`, bawaan Python) | bawaan Python 3.12.10 |
| Jupyter Notebook (hanya untuk membuka notebook walkthrough) | 7.6.6 |

## 6. Keputusan dan Asumsi

| Keputusan | Alasan |
|---|---|
| Data model dibaca dari `procura.db`, bukan JSON | Arahan tim Data Science; database adalah sumber yang sama dengan backend |
| Dataset utama = toko seeder 8 menu, data v1 sebagai pembanding | Hanya toko seeder yang memuat pola pembelian yang bisa dipelajari |
| Satuan evaluasi = sesi (bukan konsumen), split waktu per pesanan | Aplikasi tidak punya akun konsumen, dan di dataset satu pesanan = satu `sesi_id` |
| Pembelian DITOLAK dibuang, event-nya dipertahankan | Penolakan oleh seller bukan perubahan minat konsumen |
| Bobot event 1 / 3 / 5 | Sama dengan dokumentasi Data Science (`analytics/README.md`) |
| Model 1 murni interaksi, tanpa teks produk | Spesifikasi menyebut item-based cosine; menambah teks berarti hybrid (di luar scope) |
| Kriteria model terpilih dikunci sebelum melihat hasil | Mencegah memilih model setelah melihat angka |
| Co-occurrence ditambahkan sebagai pembanding | Tidak ada di rencana awal; ikut evaluator dan kriteria yang sama, tidak mengganti model terpilih |
| Hasil dataset v1 dilaporkan gabungan dan per toko | Toko kecil (15 produk) membuat angka gabungan terlihat lebih tinggi |
| Layanan hanya membuang `exclude_product_ids` kiriman backend | Kebijakan produk yang dibuang diatur backend; layanan tidak menyimpan status |

## 7. Keterbatasan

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
- Tanggal pesanan seeder bergantung pada waktu jalan (lihat bagian 2), jadi angka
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

## 8. Cara Menjalankan

Dari folder `ai-service` dengan virtual environment aktif:

- Tes: `python -m pytest -q`
- Preprocessing data v1: `python -c "from recsys import data; d = data.prepare_data(); print(d['cutoff'], len(d['cases']))"`
- Preprocessing dari database: `python -c "from db_loader import prepare_data_db; d = prepare_data_db(r'..\backend\seed_work.db', '<ID toko 8 menu>'); print(d['cutoff'], len(d['cases']))"`
- Evaluasi dan tabel dataset utama: `python run_eval_db.py`
- Evaluasi data v1: `python run_eval.py`
- Notebook walkthrough alur model: `notebooks/recsys_walkthrough.ipynb`. Buka dengan Jupyter dari folder `ai-service/notebooks`, lalu *Run All* (membaca database secara read-only dan mencari toko 8 menu otomatis)

ID toko 8 menu dicari dengan:
`select store_id, count(*) from products group by store_id having count(*)=8`.

## 9. Layanan Inferensi

Bagian ini menjelaskan cara model terpilih (Item-Based Cosine, tetangga=4) dipakai di aplikasi.

### 9.1 Alur

Frontend -> backend -> layanan AI (`POST /v1/recommend`) -> backend melengkapi data produk -> frontend.
Layanan AI tidak mengakses database dan tidak menyimpan status. Semua yang dibutuhkan
(event sesi, produk yang sudah dibeli, produk yang dikecualikan) dikirim backend lewat request.
Bila layanan AI gagal atau melewati batas waktu, backend memakai fallback popularitasnya sendiri
supaya halaman toko tidak error.

### 9.2 Artefak

Model dilatih offline, lalu disimpan sebagai satu file JSON: `artifacts/recsys_artifacts.json`.
Per `store_id`, file ini berisi:

| Kunci | Isi |
|---|---|
| `product_ids` | Daftar produk aktif toko itu, urut tetap (alfabet ID) agar baris dan kolom matriks tidak tertukar |
| `similarity` | Matriks kemiripan cosine antar produk (tetangga=4, diagonal 0) |
| `popularity` | Urutan produk terlaris, dipakai untuk fallback |

Alasan memakai JSON, bukan pickle/joblib: JSON hanya berisi angka dan teks, sehingga tidak bergantung
pada versi Python atau scikit-learn di server, dan aman dibuka. Saat layanan berjalan hanya `numpy`
yang dibutuhkan; `pandas` dan `scikit-learn` hanya dipakai saat melatih.

Berbeda dengan evaluasi (bagian 4), artefak layanan dilatih dari **semua pesanan valid**
tanpa menyisihkan data uji, karena tujuannya memakai seluruh pengetahuan yang ada,
bukan mengukur kualitas. Pesanan berstatus DITOLAK tetap dibuang.

### 9.3 Perilaku Inferensi

Fungsi `recsys/inference.py::recommend` menghitung skor tiap produk sebagai
jumlah kemiripan dengan produk di riwayat sesi, dikali bobot aksinya:

| Sinyal | Bobot |
|---|---|
| `VIEW` | 1 |
| `ADD_TO_CART` | 3 |
| `purchased_product_ids` | 5 |

Aturannya:
- **Tanpa riwayat** (atau semua skor 0): `POPULARITY_FALLBACK`, yaitu produk terlaris toko itu.
  Ini bukan error, jadi responsnya tetap 200.
- **Produk yang dibuang** sebelum dipotong ke `k`: semua `purchased_product_ids` dan
  `exclude_product_ids`. Produk pembelian tetap dihitung sebagai sinyal sebelum dibuang.
  Produk yang hanya di-`VIEW` boleh muncul lagi. Produk di keranjang dikeluarkan backend
  lewat `exclude_product_ids`.
- **Produk atau event yang tidak dikenal** (misalnya produk baru setelah artefak dilatih)
  diabaikan diam-diam, bukan error.
- **Pengisi skor 0:** bila kandidat berskor kurang dari `k`, sisanya diisi produk berskor 0
  yang diurutkan menurut popularitas.
- Skor tidak punya batas atas, jadi hanya urutannya yang bermakna dan tidak boleh
  ditampilkan sebagai persentase.

### 9.4 Kode Respons

| Kode | Kapan |
|---|---|
| 200 | Sukses, termasuk sesi tanpa riwayat (fallback) |
| 401 | `X-API-Key` salah (hanya bila `AI_SERVICE_KEY` diisi di server; `/health` tetap terbuka) |
| 404 | `store_id` tidak dikenal artefak |
| 422 | Input tidak valid (`k` di luar 1-50, `store_id` kosong, jenis event tidak dikenal) |
| 503 | Artefak belum termuat |
| 500 | Kegagalan tak terduga |

Dokumentasi interaktif (Swagger/OpenAPI) tersedia di `/docs`. Kontrak lengkap ada di
`docs/api_contract_recommendation.md`.

### 9.5 Melatih Ulang Artefak

Artefak dilatih dengan `train_artifacts.py`, yang menerima satu atau beberapa database SQLite
(tabel `products`, `orders`, `order_items`, `event_interaksi`):

```
cd ai-service
python train_artifacts.py <database1> <database2> ...
```

Tanpa argumen, skrip memakai database bawaan di dalam kode. Toko dari semua database digabung
dalam satu file; bila `store_id` muncul di dua database, skrip memberi peringatan dan memakai yang terakhir.
Artefak saat ini berisi 4 toko: tiga dari database seeder DS dan satu (Pizza Gaza, `4e2d5c76-...`)
dari database demo tim Full Stack.

Artefak menyimpan ID produk, jadi **harus dilatih dari database yang sama dengan yang dipakai
backend**. Bila ID berbeda, produk di request dianggap tidak dikenal dan hasilnya diam-diam
jatuh ke popularitas, atau `store_id` dijawab 404. Setelah melatih ulang, commit file artefak
dan deploy ulang layanan, karena artefak ikut di dalam image.

### 9.6 Deployment

- `Dockerfile` menyalin `app/`, `recsys/`, dan `artifacts/`, lalu menjalankan `uvicorn` di port
  dari variabel `PORT` (bawaan 8000).
- Variabel environment: `AI_SERVICE_KEY` (opsional; bila diisi, header `X-API-Key` wajib untuk
  `/v1/recommend` dan `/v1/promo`) dan `GEMINI_API_KEY` (fitur promosi).
- Pemeriksaan kesehatan: `GET /health`.
- Hosting: (rencana: render. diisi lagi jika nanti fixed)
- Pada hosting gratis yang tidur saat sepi, permintaan pertama bisa lambat. Backend memakai
  fallback popularitasnya sendiri bila layanan melewati batas waktu 2 detik.
- Fitur promosi (Gemini) didokumentasikan terpisah di `README-promo.md`.

### 9.7 Keterbatasan Layanan

- Artefak adalah foto data saat dilatih. Pembelian atau produk baru tidak memengaruhi
  rekomendasi sampai artefak dilatih ulang dan layanan di-deploy ulang. Belum ada jadwal
  latih otomatis.
- Hanya toko di artefak yang dilayani; toko lain dijawab 404.
- Kualitas
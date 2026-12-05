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

## 2. Sumber Data

| Sumber | Kegunaan |
|---|---|
| Data dummy tim Data Science: `analytics/data/synthetic_dataset.json` | Pesanan, item pesanan, event, dan produk untuk latih dan uji. Sintetis, dibangkitkan skrip `analytics/scripts/generate_synthetic_data.py` (seed 42) |
| Katalog publik pizzagaza.com | Referensi nama dan jenis produk, bukan data latih |
| Gemini API | Fitur generator teks promosi (modul terpisah, bukan bagian model rekomendasi) |

Isi dataset: 300 pesanan, 585 item pesanan, 1.500 event (1.223 VIEW dan 277
ADD_TO_CART), 121 produk di 2 toko (106 dan 15 produk). Data dibaca dari
`analytics/data/` dan tidak disalin ke folder ini. Seluruh data bersifat dummy,
bukan data operasional nyata.

## 3. Tahap Preprocessing

Dikerjakan di `recsys/data.py` dan `recsys/features.py`, dengan urutan:

1. **Muat tabel** dari JSON, ubah `created_at` menjadi datetime UTC, dan pastikan
   semua jenis event dikenal (VIEW, ADD_TO_CART).
2. **Buang pesanan DITOLAK** (16 pesanan, 33 item) karena bukan pembelian sungguhan.
   Event dari sesi tersebut tetap dipertahankan sebagai sinyal minat.
3. **Gabungkan item pesanan dengan pesanannya** (toko, sesi, waktu): 552 baris pembelian.
4. **Split berdasarkan waktu**: 20% pesanan terbaru (57 dari 284) menjadi data uji.
   Batas waktunya (cutoff) adalah waktu pesanan uji tertua, sekitar 12 Nov 2026.
   Data latih hanya memakai pesanan dan event sebelum cutoff.
5. **Buang event milik sesi uji dari data latih**, walaupun terjadi sebelum cutoff,
   karena event itu berisi produk yang akan dijadikan target uji.
6. **Alarm kebocoran** (`check_no_leakage`, diuji di `tests/test_split.py`): program
   berhenti dengan error bila ada pembelian atau event uji yang menyusup ke data latih.
7. **Bangun matriks sesi x produk dari data latih saja**. Bobot per interaksi:
   VIEW = 1, ADD_TO_CART = 3, pembelian = 5 (per baris item, kuantitas tidak dikali),
   dijumlahkan per sesi dan produk. Hasilnya 258 sesi x 121 produk, dengan
   1.607 interaksi.
8. **Produk dengan data tidak lengkap**: dataset tidak memuat produk nonaktif atau
   kolom produk yang kosong. Produk tanpa riwayat latih tetap mendapat kolom bernilai 0
   di matriks (`reindex`), sehingga ukuran matriks tetap sama dan produk itu tetap
   menjadi kandidat di urutan bawah.

## 4. Model dan Evaluasi

| Model | Ringkasan |
|---|---|
| Baseline popularitas | Produk paling sering dibeli di toko itu (data latih), per toko |
| Model 1: Item-Based Cosine | Kemiripan cosine antar produk dari matriks; skor kandidat = jumlah kemiripan dengan produk di konteks sesi, dibobot |
| Model 2: TruncatedSVD | [ISI: Chat 2] |

**Skema evaluasi** (sama untuk semua model): setiap item pada pesanan uji
disembunyikan bergantian sebagai target (leave-one-item-out), sehingga 57 pesanan
menghasilkan 105 soal (78 di Pizza Gaza, 27 di Dapur Frozen Mitra). Konteks tiap soal
adalah item lain di pesanan itu ditambah event sesi tersebut, **tanpa event produk
target**. Kandidat dibatasi pada toko yang sama dan produk yang sudah ada di pesanan
dibuang. Metrik: hit rate@k dan precision@k, untuk k = 2 dan k = 4 (halaman toko
menampilkan 4 produk). Karena tiap soal punya satu target, precision@k = hit rate@k / k;
keduanya bukan bukti independen. Sebagai pembanding, dilaporkan juga peluang acak
(menebak k produk sembarang dari kandidat yang tersedia).

Hasil perbandingan (dilaporkan apa adanya):

[ISI: tabel hasil, gabungan dan per toko, dari Chat 2]

Alasan pemilihan model terbaik: [ISI: Chat 2]

## 5. Library

| Library | Versi |
|---|---|
| Python | 3.12.10 |
| pandas | 3.1.1 |
| numpy | 2.5.5 |
| scikit-learn | 1.9.1 |
| pytest | 9.2.0 |
| FastAPI | 0.165.0 |

## 6. Keputusan dan Asumsi

| Keputusan | Alasan |
|---|---|
| Satuan evaluasi = sesi (bukan konsumen), split waktu per pesanan | Aplikasi tidak punya akun konsumen, dan di dataset satu pesanan = satu `sesi_id` |
| Pembelian DITOLAK dibuang, event-nya dipertahankan | Penolakan oleh seller bukan perubahan minat konsumen |
| Bobot event 1 / 3 / 5 | Sama dengan dokumentasi Data Science (`analytics/README.md`) |
| Model 1 murni interaksi, tanpa teks produk | Spesifikasi menyebut item-based cosine; menambah teks berarti hybrid (di luar scope) |
| Hasil dilaporkan gabungan dan per toko, dengan pembanding peluang acak | Toko kecil (15 produk) membuat angka gabungan terlihat lebih tinggi |
| Layanan hanya membuang `exclude_product_ids` kiriman backend | Kebijakan produk yang dibuang diatur backend; layanan tidak menyimpan status |

## 7. Keterbatasan

- Data sintetis dan kecil. Produk di tiap pesanan dipilih acak seragam, sehingga
  hampir tidak ada pola selera yang bisa dipelajari. Hasil metrik tidak menjamin
  performa di data nyata.
- Satu pesanan = satu sesi di dataset, sedangkan di aplikasi `sesi_id` disimpan di
  browser dan bisa punya banyak pesanan. Evaluasi leave-last-out per konsumen tidak
  dapat dilakukan.
- Matriks sangat jarang terisi (sekitar 3,4% sel terisi).
- Jumlah soal uji kecil (105; hanya 27 di toko kedua), sehingga selisih satu atau dua
  hit tidak bermakna.
- Event ADD_TO_CART di dataset selalu jatuh pada produk yang akhirnya dibeli. Untuk
  mencegah kebocoran, event produk target dibuang dari konteks uji.
- Fallback popularitas di backend menghitung total kuantitas dari semua status
  pesanan, sedangkan baseline yang dievaluasi di sini menghitung baris item dari
  data latih tanpa pesanan DITOLAK.

## 8. Cara Menjalankan

Dari folder `ai-service` dengan virtual environment aktif:

- Tes: `python -m pytest -q`
- Preprocessing: `python -c "from recsys import data; d = data.prepare_data(); print(d['cutoff'], len(d['cases']))"`
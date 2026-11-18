# Modul Data Science & Analitik Procura

Dokumentasi pipeline analitik, evaluasi model rekomendasi produk, dan analisis keranjang belanja UMKM.

## Ringkasan Evaluasi Model Rekomendasi (Holdout Evaluation)

Metodologi evaluasi menggunakan skema **Holdout Evaluation** tanpa kebocoran data (*no data leakage*):
- Item pembelian terakhir per sesi/pelanggan diisolasi sebagai ground truth (*target*).
- Konteks historis hanya memanfaatkan interaksi sebelumnya (*view*, *add-to-cart*, dan item sebelum holdout).
- Evaluasi dilakukan secara ketat dengan isolasi per toko (*store-level candidate isolation*).

### Hasil Metrik Presisi & Hit Rate

| Model Rekomendasi | Precision@2 | Precision@4 | Hit Rate (@4) | Keterangan |
| :--- | :---: | :---: | :---: | :--- |
| **Baseline Popularitas** | 2.50% | 2.67% | 10.67% | Fallback jika belum ada interaksi pengguna |
| **Collaborative TruncatedSVD** | 12.33% | 8.17% | 32.67% | Menangkap sinyal kolaboratif preferensi laten |
| **Item-Based Cosine Similarity** | **22.50%** | **14.83%** | **59.33%** | **Model Terbaik**: Presisi tertinggi berbasis profil produk & co-interest |

*Dievaluasi pada 300 sesi transaksi pelanggan.*

## Fitur Analitik Lanjutan (Deep-Dive)

1. **Market Basket Co-occurrence**: Menemukan pasangan item menu yang paling sering dibeli bersamaan untuk rekomendasi paket *bundling* / combo hemat UMKM.
2. **Heatmap Aktivitas Transaksi**: Visualisasi pola waktu pesanan (Hari x Jam) untuk optimalisasi persiapan stok dan jam operasional seller.
3. **Model Benchmark Dashboard**: Visualisasi langsung perbandingan metrik AI di Portal Seller React.

"""Evaluasi kualitas /promo: jalankan 20 skenario, simpan CSV untuk diimpor ke Google Sheets.

Pakai (dari folder ai-service-promo, venv aktif, GEMINI_API_KEY sudah diisi):
    python scripts/evaluasi_promo.py              # jeda 4 detik antar permintaan
    python scripts/evaluasi_promo.py --jeda 8     # kalau kena batas kuota
Hasil: hasil_uji_promo.csv (kolom skor_* diisi manual oleh 2-3 penilai).
Ganti PRODUK_UJI dengan produk Pizza Gaza asli sebelum dipakai untuk laporan.
"""
import argparse
import csv
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app import promo  # noqa: E402

# ---- Produk asli katalog Pizza Gaza (dari analytics/data/synthetic_dataset.json) ----
SATU = [{"name": "Pizza Gaza Special Meat Lovers", "price": 85000,
         "description": "Kombinasi melimpah daging sapi pilihan dan sosis premium dengan lumuran keju mozzarella khas Gaza."}]
DUA = [{"name": "Pizza Margherita Klasik", "price": 65000},
       {"name": "Pizza Pepperoni Supreme", "price": 78000}]
TIGA = [{"name": "Pizza BBQ Smoked Chicken", "price": 75000,
         "description": "Ayam asap empuk dengan saus BBQ khas bergaya smoky"},
        {"name": "Pizza Tuna Melt Spesial", "price": 72000,
         "description": "Tuna lembut bebas amis dengan jagung manis dan mayones gurih"},
        {"name": "Pizza Quattro Formaggi (4 Keju)", "price": 89000, "category": "Pizza"}]

CHANNELS = ["whatsapp_status", "instagram_caption", "facebook_post", "tiktok_caption"]
STYLES = ["santai", "formal", "promo"]


def skenario():
    s = []
    for ch in CHANNELS:           # 12: semua kanal x semua tone, 2 produk
        for st in STYLES:
            s.append((DUA, ch, st))
    for ch in CHANNELS:           # 4: 1 produk dengan deskripsi
        s.append((SATU, ch, "santai"))
    for ch in CHANNELS:           # 4: 3 produk campur makanan dan minuman
        s.append((TIGA, ch, "promo"))
    return s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--jeda", type=float, default=4.0, help="detik antar permintaan")
    ap.add_argument("--out", default="hasil_uji_promo.csv")
    a = ap.parse_args()

    if not os.getenv("GEMINI_API_KEY"):
        print("PERINGATAN: GEMINI_API_KEY belum diisi, semua hasil akan berupa template.\n"
              "Itu berguna untuk uji coba skrip, tapi BUKAN hasil evaluasi AI.\n")

    rows = []
    daftar = skenario()
    for i, (produk, ch, st) in enumerate(daftar, 1):
        t0 = time.time()
        r = promo.generate_promo(produk, ch, st)
        dt = time.time() - t0
        teks = r["text"]
        rows.append({
            "id": i, "channel": ch, "style": st, "n_produk": len(produk),
            "source": r["source"], "warnings": " | ".join(r["warnings"]),
            "lolos_nama_harga": not promo.validate(teks, produk),
            "lolos_format": not promo.validate_format(teks, ch),
            "n_baris": len([l for l in teks.splitlines() if l.strip()]),
            "n_karakter": len(teks), "detik": round(dt, 1), "teks": teks,
            "skor_natural": "", "skor_menarik": "", "skor_sesuai_tone": "",
        })
        print(f"[{i}/{len(daftar)}] {ch:18} {st:7} -> {r['source']}")
        if i < len(daftar) and a.jeda > 0:
            time.sleep(a.jeda)

    with open(a.out, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)

    n = len(rows)
    gem = [r for r in rows if r["source"] == "gemini"]
    print(f"\nRINGKASAN ({n} skenario) -> {a.out}")
    print(f"  Lolos langsung dari Gemini : {len(gem)}/{n} ({100*len(gem)/n:.0f}%)")
    print(f"  Jatuh ke template          : {n-len(gem)}/{n} ({100*(n-len(gem))/n:.0f}%)")
    if gem:
        print(f"  Dari Gemini, nama+harga OK : {sum(r['lolos_nama_harga'] for r in gem)}/{len(gem)}")
        print(f"  Dari Gemini, format OK     : {sum(r['lolos_format'] for r in gem)}/{len(gem)}")
    print("Berikutnya: impor CSV ke Google Sheets, minta 2-3 teman mengisi kolom skor_* (1-5).")    


if __name__ == "__main__":
    main()

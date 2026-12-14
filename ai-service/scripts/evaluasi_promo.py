"""Evaluasi teks promosi (/v1/promo) pada 20 skenario, hasilnya disimpan ke CSV.

Pakai (dari folder ai-service, GEMINI_API_KEY di .env):
    python scripts/evaluasi_promo.py [--jeda 4] [--out hasil_uji_promo.csv]

Kolom skor_* (1-5) diisi manual oleh penilai. Naikkan --jeda bila kena batas kuota.
"""
import argparse
import csv
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
load_dotenv()
from app import promo  # noqa: E402

# ---- Produk uji: data dummy tim DS (analytics/data/synthetic_dataset.json), mengacu katalog Pizza Gaza ----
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
KOLOM = [
    "id", "channel", "style", "n_produk",
    "model_used",
    "source", "warnings",
    "lolos_nama_harga", "lolos_format",
    "n_baris", "n_karakter", "detik", "teks",
    "skor_natural", "skor_menarik", "skor_sesuai_tone"
]


def skenario():
    """20 skenario: 12 (2 produk x 4 kanal x 3 gaya) + 4 (1 produk) + 4 (3 produk)."""
    s = []
    for ch in CHANNELS:
        for st in STYLES:
            s.append((DUA, ch, st))
    for ch in CHANNELS:
        s.append((SATU, ch, "santai"))
    for ch in CHANNELS:
        s.append((TIGA, ch, "promo"))
    return s


def simpan(rows, path):
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=KOLOM)
        w.writeheader()
        w.writerows(rows)


def ringkas(rows, path):
    n = len(rows)
    if not n:
        print("Belum ada hasil.")
        return
    gem = [r for r in rows if r["source"] == "gemini"]
    print(f"\nRINGKASAN ({n} skenario) -> {path}")
    print(f"  Lolos langsung dari Gemini : {len(gem)}/{n} ({100 * len(gem) / n:.0f}%)")
    print(f"  Jatuh ke template          : {n - len(gem)}/{n} ({100 * (n - len(gem)) / n:.0f}%)")
    if gem:
        print(f"  Dari Gemini, nama+harga OK : {sum(r['lolos_nama_harga'] for r in gem)}/{len(gem)}")
        print(f"  Dari Gemini, format OK     : {sum(r['lolos_format'] for r in gem)}/{len(gem)}")
    print(f"  Rata-rata waktu            : {sum(r['detik'] for r in rows) / n:.1f} detik")
    print("Berikutnya: impor CSV ke Google Sheets, minta 2-3 penilai mengisi kolom skor_* (1-5).")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--jeda", type=float, default=4.0, help="detik antar permintaan (default 4)")
    ap.add_argument("--out", default="hasil_uji_promo.csv", help="nama file CSV hasil")
    a = ap.parse_args()

    if not os.getenv("GEMINI_API_KEY"):
        sys.exit("GEMINI_API_KEY belum diisi (cek file .env). Dihentikan agar tidak menghasilkan "
                 "CSV berisi template yang keliru dianggap hasil evaluasi AI.")
    print("Model :", os.getenv("GEMINI_MODEL", "(default di promo.py)"))

    rows = []
    daftar = skenario()
    try:
        for i, (produk, ch, st) in enumerate(daftar, 1):
            t0 = time.time()
            r = promo.generate_promo(produk, ch, st)
            teks = r["text"]
            rows.append({
                "id": i, "channel": ch, "style": st, "n_produk": len(produk),
                "source": r["source"], "warnings": " | ".join(r["warnings"]),
                "lolos_nama_harga": not promo.validate(teks, produk),
                "lolos_format": not promo.validate_format(teks, ch),
                "n_baris": len([l for l in teks.splitlines() if l.strip()]),
                "n_karakter": len(teks), "detik": round(time.time() - t0, 1), "teks": teks,
                "skor_natural": "", "skor_menarik": "", "skor_sesuai_tone": "",
                "model_used": r.get("model_used", ""),
            })
            print(f"[{i}/{len(daftar)}] {ch:18} {st:7} -> {r['source']}")
            if i < len(daftar) and a.jeda > 0:
                time.sleep(a.jeda)
    except KeyboardInterrupt:
        print("\nDihentikan. Hasil sebagian tetap disimpan.")

    simpan(rows, a.out)
    ringkas(rows, a.out)


if __name__ == "__main__":
    main()
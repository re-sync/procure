"""Uji manual /promo ke layanan yang sedang jalan. Catat hasilnya di Google Sheets tim.
Pakai:  python scripts/uji_promo.py [http://localhost:8000]
"""
import sys
import httpx

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
P1 = {"name": "Pizza Margherita", "price": 35000}
P2 = {"name": "Nugget Ayam", "price": 25000}

KASUS = [
    ("1 produk, WA, santai", {"products": [P1]}),
    ("2 produk, IG, promo", {"products": [P1, P2], "channel": "instagram_caption", "style": "promo"}),
    ("1 produk, WA, formal", {"products": [P1], "style": "formal"}),
    ("produk kosong (harus 422)", {"products": []}),
    ("11 produk (harus 422)", {"products": [P1] * 11}),
]

for nama, body in KASUS:
    r = httpx.post(f"{BASE}/v1/promo", json=body, timeout=60)
    print(f"\n=== {nama} -> HTTP {r.status_code}")
    if r.status_code == 200:
        d = r.json()
        print("source  :", d["source"])
        print("warnings:", d["warnings"])
        print("teks    :", d["text"])
print("\nSkenario gagal lain: jalankan ulang layanan TANPA GEMINI_API_KEY (harus source=template),")
print("dan dengan kunci sengaja salah (harus tetap 200 + template).")

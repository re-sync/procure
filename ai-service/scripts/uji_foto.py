"""Uji /v1/promo dengan foto. Pakai: python scripts/uji_foto.py path\\ke\\foto.jpg"""
import base64
import sys

import httpx

path = sys.argv[1]
mime = "image/png" if path.lower().endswith(".png") else "image/webp" if path.lower().endswith(".webp") else "image/jpeg"
data = base64.b64encode(open(path, "rb").read()).decode()
nama = sys.argv[2] if len(sys.argv) > 2 else "Pizza Margherita Klasik"
harga = int(sys.argv[3]) if len(sys.argv) > 3 else 65000
body = {
    "products": [{"name": nama, "price": harga}],
    "images": [{"mime_type": mime, "data": data}],
    "channel": "instagram_caption",
    "style": "promo",
}
r = httpx.post("http://localhost:8000/v1/promo", json=body, timeout=90)
print(r.status_code)
d = r.json()
print("source  :", d.get("source"))
print("warnings:", d.get("warnings"))
print("teks    :", d.get("text"))
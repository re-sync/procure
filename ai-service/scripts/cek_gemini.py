"""Cek cepat: apakah API key dan model Gemini bisa dipakai? Jalankan: python scripts/cek_gemini.py"""
import os

from dotenv import load_dotenv

load_dotenv()
from google import genai

daftar = [m.strip() for m in os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").split(",") if m.strip()]
print("key terpasang:", bool(os.getenv("GEMINI_API_KEY")))
if not os.getenv("GEMINI_API_KEY"):
    raise SystemExit("GEMINI_API_KEY belum diisi di .env")

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
for model in daftar:
    try:
        r = client.models.generate_content(model=model, contents="Balas satu kata: halo")
        print(f"[OK]    {model}: {r.text.strip()}")
    except Exception as e:
        print(f"[GAGAL] {model}: {type(e).__name__} -> {str(e)[:160]}")
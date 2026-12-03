"""Modul AI promosi: prompt few-shot -> Gemini -> validasi nama/harga -> template cadangan."""
import os
import re
from typing import List

CHANNELS = {
    "whatsapp_status": "status WhatsApp: singkat (maks 4 baris), hangat, boleh 1-3 emoji, TANPA hashtag",
    "instagram_caption": "caption Instagram: 3-5 baris, menarik, emoji secukupnya, tutup dengan 3-5 hashtag relevan",
    "facebook_post": "postingan Facebook: 3-5 baris, ramah dan informatif, emoji secukupnya, maksimal 2 hashtag",
    "tiktok_caption": "caption TikTok: sangat singkat (maks 2 baris dan 150 karakter), seru, 2-4 hashtag",
}

# Batas format per kanal: baris tidak kosong, jumlah karakter, jumlah hashtag (min, maks)
CHANNEL_RULES = {
    "whatsapp_status":   {"max_lines": 4, "max_chars": 400, "hashtags": (0, 0)},
    "instagram_caption": {"max_lines": 6, "max_chars": 900, "hashtags": (3, 5)},
    "facebook_post":     {"max_lines": 6, "max_chars": 900, "hashtags": (0, 2)},
    "tiktok_caption":    {"max_lines": 2, "max_chars": 150, "hashtags": (2, 4)},
}
STYLES = {
    "santai": "gaya santai dan akrab",
    "formal": "gaya sopan dan profesional",
    "promo": "gaya promosi semangat dengan ajakan beli (call to action) yang jelas",
}

FEW_SHOT = """Contoh 1
Produk: Pizza Margherita (Rp35.000)
Kanal: status WhatsApp | Gaya: santai
Hasil: Lagi pengen yang simpel tapi enak? 🍕 Pizza Margherita cuma Rp35.000! Chat sekarang, kami siapin. 😋

Contoh 2
Produk: Nugget Ayam (Rp25.000), Sosis Sapi (Rp30.000)
Kanal: caption Instagram | Gaya: promo
Hasil: Stok camilan buat keluarga! 🍗🌭 Nugget Ayam Rp25.000 dan Sosis Sapi Rp30.000, tinggal goreng, langsung jadi. Pesan sekarang sebelum kehabisan! #frozenfood #camilan #pizzagaza"""


def rupiah(n: int) -> str:
    return "Rp" + f"{int(n):,}".replace(",", ".")


def build_prompt(products: List[dict], channel: str, style: str) -> str:
    daftar = "\n".join(
        f"- {p['name']} ({rupiah(p['price'])})" + (f": {p['description']}" if p.get("description") else "")
        for p in products
    )
    return (
        "Kamu penulis materi promosi untuk UMKM kuliner di Indonesia. Tulis dalam Bahasa Indonesia.\n"
        "ATURAN WAJIB: sebut SETIAP nama produk persis seperti di daftar dan cantumkan harganya persis "
        "dalam format Rp..., jangan menambah produk, harga, diskon, atau klaim yang tidak ada di daftar. "
        "Keluarkan hanya teks promosinya, tanpa penjelasan tambahan.\n\n"
        f"{FEW_SHOT}\n\n"
        f"Sekarang buat untuk:\nProduk:\n{daftar}\n"
        f"Kanal: {CHANNELS[channel]}\nGaya: {STYLES[style]}\nHasil:"
    )


def template_promo(products: List[dict], channel: str, style: str) -> str:
    """Cadangan berbasis aturan: selalu memuat nama dan harga sesuai katalog."""
    baris = ", ".join(f"{p['name']} {rupiah(p['price'])}" for p in products)
    if channel == "instagram_caption":
        return (f"Siap dipesan! 🍕 {baris}. Pesan sekarang sebelum kehabisan!\n"
                "#pizzagaza #frozenfood #umkm")
    if channel == "facebook_post":
        return f"Yuk pesan! 🍕 {baris}. Hubungi kami untuk pemesanan.\n#pizzagaza"
    if channel == "tiktok_caption":
        return f"{baris} 🍕 Pesan sekarang! #pizzagaza #fyp"
    return f"Yuk pesan! 🍕 {baris}. Chat sekarang, kami siapkan."


def _angka(teks: str) -> str:
    return re.sub(r"[.,]", "", teks)


def validate(text: str, products: List[dict]) -> List[str]:
    """Kembalikan daftar masalah; kosong berarti nama dan harga semua produk muncul
    dan tidak ada harga 'Rp...' lain yang tidak ada di katalog."""
    low = text.lower()
    issues = []
    for p in products:
        if p["name"].lower() not in low:
            issues.append(f"nama '{p['name']}' tidak ada")

    # semua angka yang berdiri sendiri di teks (35.000 -> 35000), bukan potongan angka lain
    angka_di_teks = {_angka(m) for m in re.findall(r"\d[\d.,]*\d|\d", low)}
    for p in products:
        if str(int(p["price"])) not in angka_di_teks:
            issues.append(f"harga {rupiah(p['price'])} untuk '{p['name']}' tidak ada")

    harga_katalog = {str(int(p["price"])) for p in products}
    for m in re.findall(r"rp\.?\s?(\d[\d.,]*\d|\d)", low):
        if _angka(m) not in harga_katalog:
            issues.append(f"harga Rp{m} tidak ada di katalog")
    return issues


def validate_format(text: str, channel: str) -> List[str]:
    """Cek batas panjang dan jumlah hashtag sesuai kanal; kosong berarti lolos."""
    r = CHANNEL_RULES[channel]
    issues = []
    n_baris = len([l for l in text.splitlines() if l.strip()])
    if n_baris > r["max_lines"]:
        issues.append(f"terlalu panjang ({n_baris} baris, maks {r['max_lines']})")
    if len(text) > r["max_chars"]:
        issues.append(f"terlalu panjang ({len(text)} karakter, maks {r['max_chars']})")
    n_tag = len(re.findall(r"#\w+", text))
    lo, hi = r["hashtags"]
    if n_tag < lo or n_tag > hi:
        issues.append(f"jumlah hashtag {n_tag}, seharusnya {lo}-{hi}")
    return issues


def _call_gemini(prompt: str) -> str:
    from google import genai  # impor di sini agar layanan tetap hidup tanpa paket/kunci

    from google.genai import types

    # timeout supaya worker tidak tergantung bila Gemini lambat (detik -> milidetik)
    timeout_ms = int(float(os.getenv("GEMINI_TIMEOUT_S", "15")) * 1000)
    client = genai.Client(
        api_key=os.environ["GEMINI_API_KEY"],
        http_options=types.HttpOptions(timeout=timeout_ms),
    )
    resp = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"), contents=prompt
    )
    return (resp.text or "").strip()


def generate_promo(products: List[dict], channel: str, style: str) -> dict:
    """Selalu mengembalikan teks. source='gemini' bila lolos validasi, selain itu 'template'."""
    fallback = lambda note: {
        "text": template_promo(products, channel, style),
        "source": "template",
        "warnings": [note],
    }
    if not os.getenv("GEMINI_API_KEY"):
        return fallback("GEMINI_API_KEY belum diset, memakai template cadangan")

    prompt = build_prompt(products, channel, style)
    last_issue = ""
    for attempt in range(2):  # satu percobaan ulang bila hasil tidak sesuai katalog/format
        p = prompt if not last_issue else (
            prompt + f"\n\nPERBAIKI, hasil sebelumnya bermasalah: {last_issue}. Tulis ulang dan patuhi semua aturan.")
        try:
            text = _call_gemini(p)
        except Exception as e:  # gangguan layanan, kuota habis, dsb.
            return fallback(f"Layanan AI gagal ({type(e).__name__}), memakai template cadangan")
        issues = validate(text, products) + validate_format(text, channel)
        if text and not issues:
            return {"text": text, "source": "gemini", "warnings": []}
        last_issue = "; ".join(issues) or "teks kosong"
    return fallback(f"Hasil AI tidak sesuai aturan ({last_issue}), memakai template cadangan")

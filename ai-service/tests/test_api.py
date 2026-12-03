from fastapi.testclient import TestClient
from app.main import app
from app import promo

PRODUK = [{"name": "Pizza Margherita", "price": 35000}, {"name": "Nugget Ayam", "price": 25000}]
client = TestClient(app)


def test_health():
    d = client.get("/health").json()
    assert d["status"] == "ok" and "gemini_key_set" in d


def test_recommend_masih_kerangka():
    assert client.post("/recommend", json={"user_id": 1}).status_code == 503
    assert client.post("/recommend", json={"k": 0}).status_code == 422


def test_promo_tanpa_produk_ditolak():
    assert client.post("/promo", json={"products": []}).status_code == 422


def test_promo_lebih_dari_10_produk_ditolak():
    assert client.post("/promo", json={"products": PRODUK * 6}).status_code == 422


def test_promo_channel_salah_ditolak():
    assert client.post("/promo", json={"products": PRODUK, "channel": "tiktok"}).status_code == 422


def test_promo_tanpa_kunci_pakai_template(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    d = client.post("/promo", json={"products": PRODUK, "channel": "instagram_caption"}).json()
    assert d["source"] == "template" and d["warnings"]
    assert promo.validate(d["text"], PRODUK) == []


def test_promo_layanan_gagal_pakai_template(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini", lambda p: (_ for _ in ()).throw(RuntimeError("kuota habis")))
    d = promo.generate_promo(PRODUK, "whatsapp_status", "santai")
    assert d["source"] == "template" and d["warnings"]


def test_promo_hasil_salah_harga_ditolak(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini", lambda p: "Pizza Margherita cuma Rp1.000! Nugget Ayam Rp25.000")
    assert promo.generate_promo(PRODUK, "whatsapp_status", "santai")["source"] == "template"


def test_promo_diskon_karangan_ditolak(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini",
                        lambda p: "Pizza Margherita Rp35.000, Nugget Ayam Rp25.000, diskon Rp5.000!")
    assert promo.generate_promo(PRODUK, "whatsapp_status", "santai")["source"] == "template"


def test_promo_harga_mirip_tidak_dianggap_cocok():
    # 350000 mengandung 35000 sebagai potongan, tidak boleh lolos
    assert promo.validate("Pizza Margherita Rp350.000, Nugget Ayam Rp25.000", PRODUK)


def test_promo_hasil_benar_diterima(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini", lambda p: "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000, yuk pesan!")
    d = promo.generate_promo(PRODUK, "whatsapp_status", "santai")
    assert d["source"] == "gemini" and d["warnings"] == []


# ---------- Validasi format per kanal ----------
import pytest


@pytest.mark.parametrize("channel", ["whatsapp_status", "instagram_caption", "facebook_post", "tiktok_caption"])
def test_template_lolos_aturan_format_semua_kanal(channel):
    teks = promo.template_promo(PRODUK, channel, "santai")
    assert promo.validate(teks, PRODUK) == []
    assert promo.validate_format(teks, channel) == []


def test_format_wa_tidak_boleh_hashtag_atau_kepanjangan():
    assert promo.validate_format("Yuk pesan! #pizza", "whatsapp_status")
    assert promo.validate_format("\n".join(["baris"] * 5), "whatsapp_status")


def test_format_instagram_butuh_3_sampai_5_hashtag():
    assert promo.validate_format("Enak! #a #b", "instagram_caption")
    assert not promo.validate_format("Enak! #a #b #c", "instagram_caption")
    assert promo.validate_format("Enak! #a #b #c #d #e #f", "instagram_caption")


def test_format_tiktok_maks_150_karakter():
    assert promo.validate_format("x" * 151 + " #a #b", "tiktok_caption")
    assert not promo.validate_format("Pesan sekarang! #a #b", "tiktok_caption")


def test_gemini_melanggar_format_dicoba_ulang_lalu_diterima(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    hasil = iter([
        "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000 #a #b #c",          # WA tidak boleh hashtag
        "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000, yuk pesan!",       # benar
    ])
    prompts = []
    monkeypatch.setattr(promo, "_call_gemini", lambda p: (prompts.append(p), next(hasil))[1])
    d = promo.generate_promo(PRODUK, "whatsapp_status", "santai")
    assert d["source"] == "gemini" and len(prompts) == 2
    assert "PERBAIKI" in prompts[1] and "hashtag" in prompts[1]


def test_gemini_selalu_melanggar_format_jatuh_ke_template(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini",
                        lambda p: "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000 #a #b #c")
    d = promo.generate_promo(PRODUK, "whatsapp_status", "santai")
    assert d["source"] == "template" and "hashtag" in d["warnings"][0]

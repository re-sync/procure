from fastapi.testclient import TestClient
from app.main import app
from app import promo, main
import pytest

PRODUK = [{"name": "Pizza Margherita", "price": 35000}, {"name": "Nugget Ayam", "price": 25000}]
client = TestClient(app)


def test_health():
    d = client.get("/health").json()
    assert d["status"] == "ok" and "gemini_key_set" in d


def test_recommend_tanpa_inference_503(monkeypatch):
    monkeypatch.setattr(main, "_load_inference", lambda: None)
    assert client.post("/v1/recommend", json={"store_id": "s1"}).status_code == 503


@pytest.mark.parametrize("body", [
    {"store_id": "s1", "k": 0},
    {"store_id": "s1", "k": 51},
    {"store_id": ""},
    {"k": 4},
    {"store_id": "s1", "session_events": [{"product_id": "a", "jenis": "BELI"}]},
])
def test_recommend_input_salah_422(body):
    assert client.post("/v1/recommend", json=body).status_code == 422


class FakeInference:
    def __init__(self, hasil=None, error=None):
        self.hasil, self.error, self.args = hasil, error, None

    def recommend(self, *args):
        self.args = args
        if self.error:
            raise self.error
        return self.hasil


def _pakai(monkeypatch, fake):
    monkeypatch.setattr(main, "_load_inference", lambda: fake)


def test_recommend_sukses_sesuai_kontrak(monkeypatch):
    fake = FakeInference(("ITEM_BASED_COSINE", [("a", 0.9), ("b", 0.5)]))
    _pakai(monkeypatch, fake)
    r = client.post("/v1/recommend", json={"store_id": "s1", "k": 4,
                                           "session_events": [{"product_id": "x", "jenis": "VIEW"}]})
    assert r.status_code == 200
    assert r.json() == {"strategy_used": "ITEM_BASED_COSINE",
                        "recommendations": [{"product_id": "a", "score": 0.9}, {"product_id": "b", "score": 0.5}]}
    assert fake.args[0] == "s1" and fake.args[1] == 4


def test_recommend_exclude_dibuang_lalu_dipotong_ke_k(monkeypatch):
    fake = FakeInference(("TRUNCATED_SVD", [("A", 0.9), ("b", 0.8), ("c", 0.7), ("d", 0.6)]))
    _pakai(monkeypatch, fake)
    r = client.post("/v1/recommend", json={"store_id": "s1", "k": 2, "exclude_product_ids": ["a"]}).json()
    assert [i["product_id"] for i in r["recommendations"]] == ["b", "c"]


def test_recommend_strategy_di_luar_kontrak_500(monkeypatch):
    _pakai(monkeypatch, FakeInference(("RANDOM", [("a", 1.0)])))
    assert client.post("/v1/recommend", json={"store_id": "s1"}).status_code == 500


def test_recommend_toko_tidak_dikenal_404(monkeypatch):
    _pakai(monkeypatch, FakeInference(error=KeyError("s9")))
    assert client.post("/v1/recommend", json={"store_id": "s9"}).status_code == 404


def test_recommend_artefak_belum_termuat_503(monkeypatch):
    _pakai(monkeypatch, FakeInference(error=RuntimeError("belum termuat")))
    assert client.post("/v1/recommend", json={"store_id": "s1"}).status_code == 503


def test_recommend_error_tak_terduga_500(monkeypatch):
    _pakai(monkeypatch, FakeInference(error=ValueError("boom")))
    assert client.post("/v1/recommend", json={"store_id": "s1"}).status_code == 500


def test_api_key_dipakai_bila_env_diset(monkeypatch):
    monkeypatch.setenv("AI_SERVICE_KEY", "rahasia")
    body = {"products": PRODUK}
    assert client.post("/v1/promo", json=body).status_code == 401
    assert client.post("/v1/promo", json=body, headers={"X-API-Key": "salah"}).status_code == 401
    assert client.post("/v1/promo", json=body, headers={"X-API-Key": "rahasia"}).status_code == 200
    assert client.get("/health").status_code == 200  # health tetap terbuka


def test_tanpa_env_api_key_tidak_dicek(monkeypatch):
    monkeypatch.delenv("AI_SERVICE_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    assert client.post("/v1/promo", json={"products": PRODUK}).status_code == 200


def test_promo_tanpa_produk_ditolak():
    assert client.post("/v1/promo", json={"products": []}).status_code == 422


def test_promo_lebih_dari_10_produk_ditolak():
    assert client.post("/v1/promo", json={"products": PRODUK * 6}).status_code == 422


def test_promo_channel_salah_ditolak():
    assert client.post("/v1/promo", json={"products": PRODUK, "channel": "tiktok"}).status_code == 422


def test_promo_tanpa_kunci_pakai_template(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    d = client.post("/v1/promo", json={"products": PRODUK, "channel": "instagram_caption"}).json()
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

# ---------- custom_note, store_name, batas waktu ----------
def test_promo_custom_note_dan_store_name_masuk_prompt(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    prompts = []
    monkeypatch.setattr(promo, "_call_gemini", lambda p: (prompts.append(p), "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000 di Pizza Gaza!")[1])
    r = client.post("/v1/promo", json={"products": PRODUK, "custom_note": "Buka sampai jam 9 malam", "store_name": "Pizza Gaza"})
    assert r.status_code == 200 and r.json()["source"] == "gemini"
    assert "Buka sampai jam 9 malam" in prompts[0] and "Pizza Gaza" in prompts[0]


def test_promo_harga_dari_catatan_seller_boleh_muncul(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini", lambda p: "Pizza Margherita Rp35.000, Nugget Ayam Rp25.000. Ongkir Rp5.000!")
    d = client.post("/v1/promo", json={"products": PRODUK, "custom_note": "Gratis ongkir potongan Rp5.000"}).json()
    assert d["source"] == "gemini"


def test_promo_harga_asing_tanpa_catatan_tetap_ditolak(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini", lambda p: "Pizza Margherita Rp35.000, Nugget Ayam Rp25.000. Ongkir Rp5.000!")
    assert client.post("/v1/promo", json={"products": PRODUK}).json()["source"] == "template"


def test_promo_catatan_terlalu_panjang_422():
    assert client.post("/v1/promo", json={"products": PRODUK, "custom_note": "x" * 301}).status_code == 422


def test_promo_batas_waktu_total_pakai_template(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setenv("GEMINI_BUDGET_S", "0")  # anggaran waktu habis sejak awal
    monkeypatch.setattr(promo, "_call_gemini", lambda p: "Pizza Margherita 1 Nugget Ayam 2")  # hasil jelek -> coba ulang
    d = client.post("/v1/promo", json={"products": PRODUK}).json()
    assert d["source"] == "template"

def test_promo_lokasi_hanya_boleh_bila_diberikan(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    prompts = []
    monkeypatch.setattr(promo, "_call_gemini", lambda p: (prompts.append(p), "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000, yuk pesan!")[1])
    client.post("/v1/promo", json={"products": PRODUK})
    client.post("/v1/promo", json={"products": PRODUK, "store_location": "Malang"})
    assert "Lokasi toko TIDAK diketahui" in prompts[0]
    assert "Lokasi toko: Malang" in prompts[1] and "TIDAK diketahui" not in prompts[1]

# ---------- foto produk (opsional) ----------
import base64 as _b64

FOTO = {"mime_type": "image/jpeg", "data": _b64.b64encode(b"\xff\xd8\xff fake-jpeg").decode()}


def test_promo_dengan_foto_dikirim_ke_gemini(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    diterima = {}

    def palsu(prompt, images=None):
        diterima["prompt"], diterima["images"] = prompt, images
        return "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000, yuk pesan!"

    monkeypatch.setattr(promo, "_call_gemini", palsu)
    r = client.post("/v1/promo", json={"products": PRODUK, "images": [FOTO]})
    assert r.status_code == 200 and r.json()["source"] == "gemini"
    assert diterima["images"][0]["mime_type"] == "image/jpeg"
    assert isinstance(diterima["images"][0]["data"], bytes)
    assert "Foto produk dilampirkan" in diterima["prompt"]


def test_promo_tanpa_foto_tetap_seperti_semula(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setattr(promo, "_call_gemini", lambda p: "Pizza Margherita Rp35.000 dan Nugget Ayam Rp25.000, yuk pesan!")
    r = client.post("/v1/promo", json={"products": PRODUK})
    assert r.status_code == 200 and r.json()["source"] == "gemini"


def test_promo_foto_dengan_template_cadangan_ada_catatan(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    d = client.post("/v1/promo", json={"products": PRODUK, "images": [FOTO]}).json()
    assert d["source"] == "template" and any("Foto" in w for w in d["warnings"])


@pytest.mark.parametrize("foto", [
    {"mime_type": "image/gif", "data": FOTO["data"]},
    {"mime_type": "image/jpeg", "data": "bukan-base64!!"},
    {"mime_type": "image/jpeg", "data": ""},
    {"mime_type": "image/jpeg", "data": _b64.b64encode(b"x" * (2 * 1024 * 1024 + 1)).decode()},
])
def test_promo_foto_tidak_valid_422(foto):
    assert client.post("/v1/promo", json={"products": PRODUK, "images": [foto]}).status_code == 422


def test_promo_lebih_dari_3_foto_422():
    assert client.post("/v1/promo", json={"products": PRODUK, "images": [FOTO] * 4}).status_code == 422
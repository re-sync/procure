"""Layanan AI Pizza Gaza (FastAPI, stateless, tidak mengakses database).

Endpoint:
    POST /v1/promo       Membuat teks promosi dengan Gemini.
    POST /v1/recommend   Rekomendasi produk. Model ada di recsys/inference.py.
    GET  /health         Status layanan.

Kontrak /v1/recommend mengikuti dokumen kontrak tim.
"""
from dotenv import load_dotenv

load_dotenv()

import base64
import binascii
import importlib
import os
import secrets
from typing import List, Literal, Optional, Tuple

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, field_validator

from .promo import generate_promo

app = FastAPI(title="Layanan AI Pizza Gaza", version="1.1.0")


# ---------- Keamanan antar-layanan (opsional) ----------
def verify_api_key(x_api_key: Optional[str] = Header(None)):
    """Kalau env AI_SERVICE_KEY diisi, header X-API-Key wajib cocok. Kosong = pengecekan mati (lokal)."""
    expected = os.getenv("AI_SERVICE_KEY")
    if expected and not secrets.compare_digest(x_api_key or "", expected):
        raise HTTPException(401, "API key tidak valid")


# ---------- Skema /v1/promo ----------
class PromoProduct(BaseModel):
    name: str = Field(..., min_length=1)
    price: int = Field(..., ge=0)
    description: Optional[str] = None
    category: Optional[str] = None


MAX_IMAGE_BYTES = 2 * 1024 * 1024  # 2 MB per foto (setelah didekode)


class PromoImage(BaseModel):
    mime_type: Literal["image/jpeg", "image/png", "image/webp"]
    data: str = Field(..., min_length=1, description="isi foto dalam base64 (tanpa awalan data:)")

    @field_validator("data")
    @classmethod
    def _cek_base64(cls, v: str) -> str:
        try:
            raw = base64.b64decode(v, validate=True)
        except (binascii.Error, ValueError):
            raise ValueError("data foto bukan base64 yang valid")
        if not raw:
            raise ValueError("data foto kosong")
        if len(raw) > MAX_IMAGE_BYTES:
            raise ValueError("ukuran foto melebihi 2 MB")
        return v


class PromoRequest(BaseModel):
    products: List[PromoProduct] = Field(..., min_length=1, max_length=10)
    images: List[PromoImage] = Field(default_factory=list, max_length=3, description="foto produk opsional, maks 3")
    channel: Literal["whatsapp_status", "instagram_caption", "facebook_post", "tiktok_caption"] = "whatsapp_status"
    style: Literal["santai", "formal", "promo"] = "santai"
    custom_note: Optional[str] = Field(None, max_length=300, description="pesan khusus tambahan dari seller")
    store_name: Optional[str] = Field(None, max_length=100, description="nama toko, boleh disebut di teks")
    store_location: Optional[str] = Field(None, max_length=100, description="kota/area toko (opsional); bila kosong AI dilarang menyebut lokasi")
    model_config = {"json_schema_extra": {"examples": [{
        "products": [
            {"name": "Pizza Margherita Klasik", "price": 65000},
            {"name": "Pizza Pepperoni Supreme", "price": 78000},
        ],
        "channel": "instagram_caption",
        "style": "promo",
        "store_name": "Pizza Gaza",
    }]}}


class PromoResponse(BaseModel):
    text: str
    source: Literal["gemini", "template"]
    warnings: List[str]


# ---------- Skema /v1/recommend ----------
class SessionEvent(BaseModel):
    product_id: str = Field(..., min_length=1)
    jenis: Literal["VIEW", "ADD_TO_CART"]


class RecommendRequest(BaseModel):
    store_id: str = Field(..., min_length=1)
    k: int = Field(4, ge=1, le=50)
    session_events: List[SessionEvent] = Field(default_factory=list)
    purchased_product_ids: List[str] = Field(default_factory=list)
    exclude_product_ids: List[str] = Field(default_factory=list)
    model_config = {"json_schema_extra": {"examples": [{
        "store_id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        "k": 4,
        "session_events": [{"product_id": "00000001-0000-4000-8000-000000000000", "jenis": "ADD_TO_CART"}],
        "exclude_product_ids": ["00000001-0000-4000-8000-000000000000"],
    }]}}


class RecommendItem(BaseModel):
    product_id: str
    score: float


class RecommendResponse(BaseModel):
    strategy_used: Literal["ITEM_BASED_COSINE", "TRUNCATED_SVD", "POPULARITY_FALLBACK"]
    recommendations: List[RecommendItem]


# ---------- Jembatan ke recsys/inference.py ----------
def _load_inference():
    """Muat modul recsys.inference.

    Mengembalikan None bila modul belum ada atau tidak punya fungsi recommend (-> 503).

    Kontrak fungsi recommend:
        recommend(store_id, k, session_events, purchased_product_ids, exclude_product_ids)
            -> (strategy_used, [(product_id, score), ...])
    Toko tidak dikenal: raise KeyError. Artefak belum termuat: raise RuntimeError.
    """
    try:
        mod = importlib.import_module("recsys.inference")
    except ImportError:
        return None
    return mod if hasattr(mod, "recommend") else None


def _norm(x: str) -> str:
    return str(x).strip().lower()


# ---------- Endpoint ----------
@app.get("/health")
def health():
    return {
        "status": "ok",
        "gemini_key_set": bool(os.getenv("GEMINI_API_KEY")),
        "recommender_ready": _load_inference() is not None,
    }


@app.post("/v1/promo", response_model=PromoResponse, dependencies=[Depends(verify_api_key)],
          responses={401: {"description": "X-API-Key salah (hanya bila AI_SERVICE_KEY diset)"}})
def promo(req: PromoRequest):
    images = [{"mime_type": i.mime_type, "data": base64.b64decode(i.data)} for i in req.images]
    return generate_promo([p.model_dump() for p in req.products], req.channel, req.style, images or None,
                          req.custom_note or None, req.store_name or None, req.store_location or None)


@app.post("/v1/recommend", response_model=RecommendResponse, dependencies=[Depends(verify_api_key)],
          responses={401: {"description": "X-API-Key salah (hanya bila AI_SERVICE_KEY diset)"},
                     404: {"description": "store_id tidak dikenal model"},
                     503: {"description": "Artefak model belum termuat"},
                     500: {"description": "Kegagalan tak terduga"}})
def recommend(req: RecommendRequest):
    inference = _load_inference()
    if inference is None:
        raise HTTPException(503, "Model rekomendasi belum tersedia")
    try:
        strategy, hasil = inference.recommend(
            req.store_id, req.k,
            [e.model_dump() for e in req.session_events],
            req.purchased_product_ids, req.exclude_product_ids,
        )
    except KeyError:
        raise HTTPException(404, "store_id tidak dikenal model")
    except RuntimeError:
        raise HTTPException(503, "Artefak model belum termuat")
    except Exception:
        raise HTTPException(500, "Kegagalan tak terduga pada model rekomendasi")

    # Pengaman: buang produk exclude (kalau model lupa), lalu potong ke k.
    buang = {_norm(i) for i in req.exclude_product_ids}
    items: List[Tuple[str, float]] = [(str(pid), float(s)) for pid, s in hasil if _norm(pid) not in buang]
    try:
        return RecommendResponse(
            strategy_used=strategy,
            recommendations=[RecommendItem(product_id=p, score=s) for p, s in items[: req.k]],
        )
    except ValueError:  # mis. strategy di luar 3 nilai kontrak
        raise HTTPException(500, "Respons model tidak sesuai kontrak")
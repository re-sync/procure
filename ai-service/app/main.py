"""Layanan AI Pizza Gaza: POST /v1/promo (Jihan), POST /v1/recommend (route Jihan, model Viona), GET /health.

Kontrak /v1/recommend mengikuti dokumen Viona (v0.1). Layanan ini stateless dan tidak mengakses database.
"""
import importlib
import os
import secrets
from typing import List, Literal, Optional, Tuple

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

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


class PromoRequest(BaseModel):
    products: List[PromoProduct] = Field(..., min_length=1, max_length=10)
    channel: Literal["whatsapp_status", "instagram_caption", "facebook_post", "tiktok_caption"] = "whatsapp_status"
    style: Literal["santai", "formal", "promo"] = "santai"


class PromoResponse(BaseModel):
    text: str
    source: Literal["gemini", "template"]
    warnings: List[str]


# ---------- Skema /v1/recommend (kontrak Viona v0.1) ----------
class SessionEvent(BaseModel):
    product_id: str = Field(..., min_length=1)
    jenis: Literal["VIEW", "ADD_TO_CART"]


class RecommendRequest(BaseModel):
    store_id: str = Field(..., min_length=1)
    k: int = Field(4, ge=1, le=50)
    session_events: List[SessionEvent] = Field(default_factory=list)
    purchased_product_ids: List[str] = Field(default_factory=list)
    exclude_product_ids: List[str] = Field(default_factory=list)


class RecommendItem(BaseModel):
    product_id: str
    score: float


class RecommendResponse(BaseModel):
    strategy_used: Literal["ITEM_BASED_COSINE", "TRUNCATED_SVD", "POPULARITY_FALLBACK"]
    recommendations: List[RecommendItem]


# ---------- Jembatan ke recsys/inference.py (Viona) ----------
def _load_inference():
    """Muat modul recsys.inference. Mengembalikan None bila belum ada / belum bisa dimuat (-> 503).

    Fungsi yang diharapkan dari Viona (nama bisa disesuaikan di sini):
        recommend(store_id, k, session_events, purchased_product_ids, exclude_product_ids)
            -> (strategy_used: str, [(product_id: str, score: float), ...])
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
    return generate_promo([p.model_dump() for p in req.products], req.channel, req.style)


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

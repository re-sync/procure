"""Layanan AI Pizza Gaza (bagian Jihan): /promo, /health, dan kontrak /recommend.

/recommend di sini masih KERANGKA (balas 503). Viona mengisi modelnya nanti
dengan mengganti isi fungsi `recommend` di bawah.
"""
import os
from typing import List, Literal, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from .promo import generate_promo

app = FastAPI(title="Layanan AI Pizza Gaza", version="1.0.0")


# ---------- Skema /promo (kontrak API) ----------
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


# ---------- Skema /recommend (kontrak; isi model dipegang Viona) ----------
class RecommendRequest(BaseModel):
    user_id: Optional[int] = Field(None, description="ID konsumen; kosong/tidak dikenal -> Terpopuler")
    seller_id: Optional[int] = Field(None, description="Batasi ke produk toko ini")
    k: int = Field(5, ge=1, le=20)
    model: Optional[Literal["popular", "cosine", "svd"]] = Field(
        None, description="Kosong = model terbaik hasil training")
    exclude_product_ids: List[int] = Field(default_factory=list,
                                           description="Produk yang sudah dibeli/ingin dibuang")


class RecommendItem(BaseModel):
    product_id: int
    name: str
    category: str
    price: int
    score: float


class RecommendResponse(BaseModel):
    user_id: Optional[int]
    model_used: str
    fallback: bool
    items: List[RecommendItem]


# ---------- Endpoint ----------
@app.get("/health")
def health():
    return {"status": "ok", "gemini_key_set": bool(os.getenv("GEMINI_API_KEY"))}


@app.post("/promo", response_model=PromoResponse)
def promo(req: PromoRequest):
    return generate_promo([p.model_dump() for p in req.products], req.channel, req.style)


@app.post("/recommend", response_model=RecommendResponse,
          responses={503: {"description": "Model rekomendasi belum tersedia"}})
def recommend(req: RecommendRequest):
    # TODO (Viona): muat artefak model dan kembalikan top-k sesuai RecommendResponse.
    raise HTTPException(503, "Model rekomendasi belum tersedia")

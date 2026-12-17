from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import PromoChannel


class PromoGenerateRequest(BaseModel):
    store_id: str = Field(..., max_length=64, description="ID store milik seller")
    product_id: Optional[str] = Field(default=None, max_length=64, description="Optional ID produk yang dipromosikan")
    channel: PromoChannel = Field(..., description="Channel promosi: WHATSAPP_STATUS atau INSTAGRAM_CAPTION")
    # Batas sama dengan layanan AI (300), supaya catatan panjang tidak membuat panggilan AI ditolak
    custom_note: Optional[str] = Field(default=None, max_length=300, description="Catatan khusus/konteks promo tambahan")
    # Harus sama dengan kunci STYLES di ai-service/app/promo.py. Literal = nilai lain ditolak 422,
    # jadi field ini tidak bisa dipakai menyisipkan teks bebas ke prompt AI.
    style: Literal["santai", "formal", "promo"] = Field(default="santai", description="Gaya bahasa: santai, formal, atau promo")


class PromoGenerateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    store_id: str
    product_id: Optional[str] = None
    channel: PromoChannel
    generated_text: str
    source: str = Field(description="'AI_MODEL', 'AI_TEMPLATE', atau 'RULE_BASED_FALLBACK'")
    warnings: List[str] = Field(default_factory=list, description="Catatan dari layanan AI, boleh ditampilkan ke seller")
    created_at: datetime


class PromoHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    store_id: str
    product_id: Optional[str] = None
    channel: PromoChannel
    generated_text: str
    created_at: datetime

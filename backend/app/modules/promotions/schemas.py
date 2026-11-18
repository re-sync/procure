from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import PromoChannel


class PromoGenerateRequest(BaseModel):
    store_id: str = Field(..., description="ID store milik seller")
    product_id: Optional[str] = Field(default=None, description="Optional ID produk yang dipromosikan")
    channel: PromoChannel = Field(..., description="Channel promosi: WHATSAPP_STATUS atau INSTAGRAM_CAPTION")
    custom_note: Optional[str] = Field(default=None, description="Catatan khusus/konteks promo tambahan")


class PromoGenerateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    store_id: str
    product_id: Optional[str] = None
    channel: PromoChannel
    generated_text: str
    source: str = Field(description="'GEMINI_LLM' atau 'RULE_BASED_FALLBACK'")
    created_at: datetime


class PromoHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    store_id: str
    product_id: Optional[str] = None
    channel: PromoChannel
    generated_text: str
    created_at: datetime

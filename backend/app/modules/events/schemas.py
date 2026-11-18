from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import EventType


class EventCreate(BaseModel):
    store_id: str = Field(..., max_length=64, description="ID store tujuan")
    product_id: str = Field(..., max_length=64, description="ID product yang diinteraksikan")
    jenis: EventType = Field(..., description="Jenis interaksi: VIEW atau ADD_TO_CART")
    sesi_id: Optional[str] = Field(default=None, max_length=128, description="ID sesi visitor (opsional jika dikirim via header)")


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    store_id: str
    product_id: str
    sesi_id: str
    jenis: EventType
    created_at: datetime

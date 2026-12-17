from datetime import datetime
from typing import List, Optional
import re

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.entities import Order, OrderItem, Store
from app.models.enums import OrderStatus


PHONE_PATTERN = re.compile(r"\+?[0-9][0-9 \-]{6,18}")


class OrderItemCreate(BaseModel):
    product_id: str = Field(..., max_length=64)
    # Stock is also checked at checkout; this cap stops absurd numbers before they reach the database.
    quantity: int = Field(..., gt=0, le=999, description="Kuantitas 1 sampai 999")


class OrderCreate(BaseModel):
    store_id: str = Field(..., max_length=64)
    customer_name: str = Field(..., min_length=2, max_length=128)
    customer_phone: str = Field(..., min_length=8, max_length=20)
    customer_address: str = Field(..., min_length=5, max_length=500)
    notes: Optional[str] = Field(default=None, max_length=500)
    items: List[OrderItemCreate] = Field(..., min_length=1, max_length=50, description="1 sampai 50 jenis item")
    sesi_id: Optional[str] = Field(default=None, max_length=64)

    @field_validator("customer_name", "customer_address")
    @classmethod
    def not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Tidak boleh kosong")
        return v.strip()

    @field_validator("customer_phone")
    @classmethod
    def phone_digits(cls, v: str) -> str:
        # The seller contacts the buyer on WhatsApp, so it has to look like a phone number.
        v = v.strip()
        if not PHONE_PATTERN.fullmatch(v):
            raise ValueError("Nomor HP hanya boleh berisi angka (boleh diawali +)")
        return v


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    product_id: str
    product_name: str
    price_at_purchase: int
    quantity: int
    subtotal: int


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    store_id: str
    sesi_id: str
    customer_name: str
    customer_phone: str
    customer_address: str
    total_amount: int
    status: OrderStatus
    notes: Optional[str] = None
    created_at: datetime
    items: List[OrderItemOut]
    whatsapp_redirect_url: Optional[str] = None
    # Dipakai halaman status pesanan untuk tombol "Kembali ke toko". Slug & nama toko sudah publik
    # (ada di URL toko), jadi tidak membuka data baru.
    store_slug: Optional[str] = None
    store_name: Optional[str] = None

    @classmethod
    def from_order(
        cls,
        order: Order,
        whatsapp_redirect_url: Optional[str] = None,
        store: Optional[Store] = None,
    ) -> "OrderOut":
        return cls(
            id=order.id,
            store_id=order.store_id,
            sesi_id=order.sesi_id,
            customer_name=order.customer_name,
            customer_phone=order.customer_phone,
            customer_address=order.customer_address,
            total_amount=order.total_amount,
            status=order.status,
            notes=order.notes,
            created_at=order.created_at,
            items=[OrderItemOut.model_validate(item) for item in (order.items or [])],
            whatsapp_redirect_url=whatsapp_redirect_url,
            store_slug=store.slug if store else None,
            store_name=store.name if store else None,
        )


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
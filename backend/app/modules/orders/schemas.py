from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field

from app.models.entities import Order, OrderItem
from app.models.enums import OrderStatus


class OrderItemCreate(BaseModel):
    product_id: str
    quantity: int = Field(..., gt=0, description="Kuantitas minimal 1")


class OrderCreate(BaseModel):
    store_id: str
    customer_name: str = Field(..., min_length=2, max_length=128)
    customer_phone: str = Field(..., min_length=8, max_length=20)
    customer_address: str = Field(..., min_length=5)
    notes: Optional[str] = None
    items: List[OrderItemCreate] = Field(..., min_length=1, description="Minimal 1 item")
    sesi_id: Optional[str] = None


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

    @classmethod
    def from_order(cls, order: Order, whatsapp_redirect_url: Optional[str] = None) -> "OrderOut":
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
        )


class OrderStatusUpdate(BaseModel):
    status: OrderStatus

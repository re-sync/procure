import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, status
from sqlmodel import Session

from app.common.rate_limit import rate_limit
from app.database import get_db
from app.dependencies import CurrentSeller, get_current_seller
from app.models.entities import Store
from app.models.enums import OrderStatus
from app.modules.orders.schemas import (
    OrderCreate,
    OrderOut,
    OrderStatusUpdate,
)
from app.modules.orders.service import (
    build_whatsapp_url,
    checkout_order,
    get_order_by_id,
    list_seller_orders,
    update_order_status,
)

router = APIRouter()


# --- Public Endpoints ---


@router.post(
    "/checkout",
    response_model=OrderOut,
    status_code=status.HTTP_201_CREATED,
    summary="Guest checkout order",
    dependencies=[Depends(rate_limit("orders_checkout", max_requests=20, window_seconds=60))],
)
def checkout(
    payload: OrderCreate,
    x_session_id: Optional[str] = Header(default=None, alias="X-Session-ID"),
    session: Session = Depends(get_db),
) -> OrderOut:
    clean_header = x_session_id.strip() if x_session_id and x_session_id.strip() else None
    clean_body = payload.sesi_id.strip() if payload.sesi_id and payload.sesi_id.strip() else None
    sesi_id = clean_header or clean_body or str(uuid.uuid4())

    order = checkout_order(session=session, payload=payload, sesi_id=sesi_id)
    store = session.get(Store, order.store_id)
    wa_url = build_whatsapp_url(store, order) if store else None
    return OrderOut.from_order(order, whatsapp_redirect_url=wa_url, store=store)


# --- Seller Endpoints ---


@router.get(
    "",
    response_model=List[OrderOut],
    status_code=status.HTTP_200_OK,
    summary="List seller orders",
)
@router.get(
    "/",
    response_model=List[OrderOut],
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def list_orders(
    status: Optional[OrderStatus] = None,
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> List[OrderOut]:
    orders = list_seller_orders(
        session=session,
        store_id=current_seller.store_id,
        status=status,
    )
    return [OrderOut.from_order(o) for o in orders]


@router.patch(
    "/{id}/status",
    response_model=OrderOut,
    status_code=status.HTTP_200_OK,
    summary="Update order status (Seller)",
)
def update_status(
    id: str,
    payload: OrderStatusUpdate,
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> OrderOut:
    order = update_order_status(
        session=session,
        store_id=current_seller.store_id,
        order_id=id,
        new_status=payload.status,
    )
    store = session.get(Store, order.store_id)
    wa_url = build_whatsapp_url(store, order) if store else None
    return OrderOut.from_order(order, whatsapp_redirect_url=wa_url, store=store)


# --- Public Order Tracking / Invoice ---


@router.get(
    "/{id}",
    response_model=OrderOut,
    status_code=status.HTTP_200_OK,
    summary="Get order details / invoice for guest tracking",
)
def get_order(
    id: str,
    session: Session = Depends(get_db),
) -> OrderOut:
    order = get_order_by_id(session=session, order_id=id)
    store = session.get(Store, order.store_id)
    wa_url = build_whatsapp_url(store, order) if store else None
    return OrderOut.from_order(order, whatsapp_redirect_url=wa_url, store=store)

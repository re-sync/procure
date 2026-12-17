import re
import urllib.parse
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy import update
from sqlalchemy.orm import selectinload
from sqlmodel import Session, select

from app.models.entities import Order, OrderItem, Product, Store
from app.models.enums import OrderStatus
from app.modules.auth.verification import store_is_public
from app.modules.orders.schemas import OrderCreate


def normalize_phone_number(phone: str) -> str:
    """Normalize phone number to international 628... format."""
    digits = re.sub(r"\D", "", phone or "")
    if digits.startswith("0"):
        return "62" + digits[1:]
    elif digits.startswith("62"):
        return digits
    elif digits.startswith("8"):
        return "62" + digits
    return digits


def build_whatsapp_url(store: Store, order: Order) -> str:
    """Generate WhatsApp click-to-chat URL with pre-filled order summary."""
    clean_phone = normalize_phone_number(store.phone)
    lines = [
        f"Halo {store.name}, saya ingin konfirmasi pesanan baru:",
        f"Order ID: {order.id}",
        f"Nama: {order.customer_name}",
        f"No. HP: {order.customer_phone}",
        f"Alamat: {order.customer_address}",
        "",
        "Detail Pesanan:",
    ]
    for item in (order.items or []):
        lines.append(f"- {item.product_name} x {item.quantity} = Rp {item.subtotal:,}")
    lines.append("")
    lines.append(f"Total Bayar: Rp {order.total_amount:,}")
    if order.notes:
        lines.append(f"Catatan: {order.notes}")

    message = "\n".join(lines)
    encoded_message = urllib.parse.quote(message)
    return f"https://wa.me/{clean_phone}?text={encoded_message}"


def checkout_order(session: Session, payload: OrderCreate, sesi_id: str) -> Order:
    """
    Guest checkout order engine:
    1. Validates store existence.
    2. Validates product store ownership, active status, and inventory.
    3. Atomically deducts stock.
    4. Calculates price strictly from database records (price tampering protection).
    5. Creates Order and OrderItem records in a single transaction.
    """
    store = session.get(Store, payload.store_id)
    # Toko yang pemiliknya belum verifikasi email tidak menerima pesanan (bila fitur aktif)
    if not store or not store_is_public(session, store):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Store not found",
        )

    # Consolidate duplicate product entries in payload
    consolidated_items: dict[str, int] = {}
    for item in payload.items:
        consolidated_items[item.product_id] = consolidated_items.get(item.product_id, 0) + item.quantity

    # Validate all products before changing stock. Apply updates in a consistent lock order.
    products = {}
    for prod_id, qty in sorted(consolidated_items.items()):
        product = session.get(Product, prod_id)
        if not product or product.store_id != store.id or not product.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Produk tidak valid atau tidak tersedia: {prod_id}",
            )

        if product.stock < qty:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Stok tidak mencukupi untuk produk: {product.name}",
            )

        products[prod_id] = product.name

    reserved_items = {}
    for prod_id, name in products.items():
        qty = consolidated_items[prod_id]
        reserved = session.execute(
            update(Product)
            .where(
                Product.id == prod_id,
                Product.store_id == store.id,
                Product.is_active.is_(True),
                Product.stock >= qty,
            )
            .values(stock=Product.stock - qty)
            .returning(Product.name, Product.price)
            .execution_options(synchronize_session=False)
        ).one_or_none()
        if reserved is None:
            session.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Stok atau ketersediaan produk berubah: {name}",
            )
        reserved_items[prod_id] = reserved

    order = Order(
        store_id=store.id,
        sesi_id=sesi_id,
        customer_name=payload.customer_name.strip(),
        customer_phone=payload.customer_phone.strip(),
        customer_address=payload.customer_address.strip(),
        total_amount=sum(reserved_items[prod_id].price * qty for prod_id, qty in consolidated_items.items()),
        status=OrderStatus.MENUNGGU_KONFIRMASI,
        notes=payload.notes.strip() if payload.notes else None,
    )
    session.add(order)
    session.flush()

    for prod_id, qty in consolidated_items.items():
        name, price = reserved_items[prod_id]
        order_item = OrderItem(
            order_id=order.id,
            product_id=prod_id,
            product_name=name,
            price_at_purchase=price,
            quantity=qty,
            subtotal=price * qty,
        )
        session.add(order_item)

    session.commit()
    session.refresh(order)
    return order


VALID_TRANSITIONS = {
    OrderStatus.MENUNGGU_KONFIRMASI: {OrderStatus.DIKONFIRMASI, OrderStatus.DITOLAK},
    OrderStatus.DIKONFIRMASI: {OrderStatus.SELESAI, OrderStatus.DITOLAK},
    OrderStatus.DITOLAK: set(),
    OrderStatus.SELESAI: set(),
}


def update_order_status(
    session: Session,
    store_id: str,
    order_id: str,
    new_status: OrderStatus,
) -> Order:
    """
    Seller status update engine with stock rollback:
    - Validates order ownership.
    - Validates status transition workflow.
    - Restores inventory when order is rejected (DITOLAK).
    """
    order = session.exec(
        select(Order).options(selectinload(Order.items)).where(Order.id == order_id)
    ).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    if order.store_id != store_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Order does not belong to this store",
        )

    if order.status == new_status:
        return order

    allowed = VALID_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Transisi status dari {order.status.value} ke {new_status.value} tidak diizinkan",
        )

    # CRITICAL STOCK ROLLBACK RULE
    if new_status == OrderStatus.DITOLAK and order.status != OrderStatus.DITOLAK:
        for item in (order.items or []):
            product = session.get(Product, item.product_id)
            if product:
                product.stock += item.quantity
                session.add(product)

    order.status = new_status
    session.add(order)
    session.commit()
    session.refresh(order)
    return order


def get_order_by_id(
    session: Session,
    order_id: str,
    store_id: Optional[str] = None,
) -> Order:
    """Fetch order by ID with optional tenant store check."""
    order = session.exec(
        select(Order).options(selectinload(Order.items)).where(Order.id == order_id)
    ).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    if store_id and order.store_id != store_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Order does not belong to this store",
        )

    return order


def list_seller_orders(
    session: Session,
    store_id: str,
    status: Optional[OrderStatus] = None,
) -> List[Order]:
    """List orders for a seller store ordered by created_at DESC."""
    statement = (
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.store_id == store_id)
        .order_by(Order.created_at.desc())
    )
    if status:
        statement = statement.where(Order.status == status)

    orders = session.exec(statement).all()
    return list(orders)

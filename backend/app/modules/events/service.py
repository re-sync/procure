from fastapi import HTTPException, status
from sqlmodel import Session

from app.models.entities import EventInteraksi, Product, Store
from app.models.enums import EventType


def log_interaction_event(
    session: Session,
    store_id: str,
    product_id: str,
    jenis: EventType,
    sesi_id: str,
) -> EventInteraksi:
    store = session.get(Store, store_id)
    if not store:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Store '{store_id}' not found",
        )

    product = session.get(Product, product_id)
    if not product or product.store_id != store.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product '{product_id}' not found in store '{store_id}'",
        )

    event = EventInteraksi(
        store_id=store_id,
        product_id=product_id,
        sesi_id=sesi_id,
        jenis=jenis,
    )
    session.add(event)
    session.commit()
    session.refresh(event)
    return event

import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Header, status
from sqlmodel import Session

from app.database import get_db
from app.modules.events.schemas import EventCreate, EventOut
from app.modules.events.service import log_interaction_event

router = APIRouter()


@router.post(
    "",
    response_model=EventOut,
    status_code=status.HTTP_201_CREATED,
    summary="Record customer interaction event",
)
@router.post(
    "/",
    response_model=EventOut,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def record_event(
    payload: EventCreate,
    x_session_id: Optional[str] = Header(default=None, alias="X-Session-ID"),
    session: Session = Depends(get_db),
) -> EventOut:
    clean_header = x_session_id.strip() if x_session_id and x_session_id.strip() else None
    clean_body = payload.sesi_id.strip() if payload.sesi_id and payload.sesi_id.strip() else None
    sesi_id = clean_header or clean_body or str(uuid.uuid4())

    event = log_interaction_event(
        session=session,
        store_id=payload.store_id,
        product_id=payload.product_id,
        jenis=payload.jenis,
        sesi_id=sesi_id,
    )
    return EventOut.model_validate(event)

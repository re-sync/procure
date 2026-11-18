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
    sesi_id = x_session_id or payload.sesi_id
    if not sesi_id or not sesi_id.strip():
        sesi_id = str(uuid.uuid4())
    else:
        sesi_id = sesi_id.strip()

    event = log_interaction_event(
        session=session,
        store_id=payload.store_id,
        product_id=payload.product_id,
        jenis=payload.jenis,
        sesi_id=sesi_id,
    )
    return EventOut.model_validate(event)

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session

from app.database import get_db
from app.modules.stores.schemas import StorePublicOut
from app.modules.stores.service import get_store_by_slug

router = APIRouter()


@router.get(
    "/{slug}",
    response_model=StorePublicOut,
    status_code=status.HTTP_200_OK,
    summary="Get public store information by slug",
)
def get_store(slug: str, session: Session = Depends(get_db)) -> StorePublicOut:
    store = get_store_by_slug(session, slug)
    if not store:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Store with slug '{slug}' not found",
        )
    return StorePublicOut.model_validate(store)

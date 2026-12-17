from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session

from app.database import get_db
from app.dependencies import CurrentSeller, get_current_seller
from app.modules.stores.schemas import StorePublicOut, StoreUpdate
from app.modules.auth.verification import store_is_public
from app.modules.stores.service import get_store_by_slug, update_store

router = APIRouter()


@router.get(
    "/{slug}",
    response_model=StorePublicOut,
    status_code=status.HTTP_200_OK,
    summary="Get public store information by slug",
)
def get_store(slug: str, session: Session = Depends(get_db)) -> StorePublicOut:
    store = get_store_by_slug(session, slug)
    # Toko dari akun yang emailnya belum diverifikasi diperlakukan seperti tidak ada (bila fitur aktif)
    if not store or not store_is_public(session, store):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Store with slug '{slug}' not found",
        )
    return StorePublicOut.model_validate(store)


@router.patch(
    "/me",
    response_model=StorePublicOut,
    summary="Update the signed-in seller's own store",
)
def update_my_store(
    payload: StoreUpdate,
    current: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> StorePublicOut:
    # Only touch fields the client sent, so the tagline form can't wipe the setup fields.
    data = payload.model_dump(exclude_unset=True)

    for key in ("address", "description", "tagline", "promo"):
        if key in data:
            data[key] = (data[key] or "").strip() or None

    if "instagram" in data:
        data["instagram"] = f"@{data['instagram']}" if data["instagram"] else None

    if "categories" in data:
        data["categories"] = ",".join(data["categories"] or []) or None

    store = update_store(session, current.store, data)
    return StorePublicOut.model_validate(store)
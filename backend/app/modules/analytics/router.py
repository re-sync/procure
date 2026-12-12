from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from sqlmodel import Session

from app.database import get_db
from app.dependencies import CurrentSeller, get_current_seller
from app.modules.analytics.schemas import (
    SellerDeepDiveResponse,
    SellerSummaryResponse,
)
from app.modules.analytics.service import (
    get_seller_deep_dive,
    get_seller_summary,
)

router = APIRouter()


@router.get(
    "/seller/summary",
    response_model=SellerSummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Get analytics summary and KPIs for the authenticated seller's store",
)
def get_seller_summary_endpoint(
    days: Optional[int] = Query(default=None, ge=1, le=365, description="Filter periode dalam hari terakhir (mis. 7, 30, 90)"),
    category: Optional[str] = Query(
        default=None,
        max_length=64,
        description="Filter kategori produk (nilai dari available_categories); dihitung per item",
    ),
    session: Session = Depends(get_db),
    current_seller: CurrentSeller = Depends(get_current_seller),
) -> SellerSummaryResponse:
    return get_seller_summary(
        session=session, store_id=current_seller.store_id, days=days, category=category
    )


@router.get(
    "/seller/deep-dive",
    response_model=SellerDeepDiveResponse,
    status_code=status.HTTP_200_OK,
    summary="Get advanced data science deep-dive analytics (heatmap, market basket, recommendation metrics)",
)
def get_seller_deep_dive_endpoint(
    days: Optional[int] = Query(default=None, ge=1, le=365, description="Filter periode dalam hari terakhir (mis. 7, 30, 90)"),
    session: Session = Depends(get_db),
    current_seller: CurrentSeller = Depends(get_current_seller),
) -> SellerDeepDiveResponse:
    return get_seller_deep_dive(session=session, store_id=current_seller.store_id, days=days)

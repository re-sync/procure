from fastapi import APIRouter, Depends, status
from sqlmodel import Session

from app.database import get_db
from app.dependencies import CurrentSeller, get_current_seller
from app.modules.analytics.schemas import SellerSummaryResponse
from app.modules.analytics.service import get_seller_summary

router = APIRouter()


@router.get(
    "/seller/summary",
    response_model=SellerSummaryResponse,
    status_code=status.HTTP_200_OK,
    summary="Get analytics summary and KPIs for the authenticated seller's store",
)
def get_seller_summary_endpoint(
    session: Session = Depends(get_db),
    current_seller: CurrentSeller = Depends(get_current_seller),
) -> SellerSummaryResponse:
    return get_seller_summary(session=session, store_id=current_seller.store_id)

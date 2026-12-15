from typing import Optional
from fastapi import APIRouter, Depends, Header, Query, Request
from sqlmodel import Session

from app.database import get_db
from app.modules.recommendations.schemas import RecommendationResponse
from app.modules.recommendations.service import get_popular_products, get_recommendations

router = APIRouter()


@router.get(
    "/{store_id}/popular",
    response_model=RecommendationResponse,
    summary="Get popular in-stock products for a store",
)
def get_store_popular_products(
    store_id: str,
    k: int = Query(default=4, ge=1, le=50),
    session: Session = Depends(get_db),
) -> RecommendationResponse:
    return get_popular_products(session, store_id, k, sold_in_stock_only=True)


@router.get(
    "/{store_id}",
    response_model=RecommendationResponse,
    summary="Get product recommendations for a store",
)
@router.get(
    "/{store_id}/",
    response_model=RecommendationResponse,
    include_in_schema=False,
)
def get_store_recommendations(
    store_id: str,
    k: int = Query(default=4, ge=1, le=50, description="Jumlah rekomendasi yang diinginkan"),
    strategy: Optional[str] = Query(default=None, description="Strategi rekomendasi (opsional)"),
    sesi_id: Optional[str] = Query(default=None, description="Session ID query fallback"),
    x_session_id: Optional[str] = Header(default=None, alias="X-Session-ID"),
    request: Request = None,
    session: Session = Depends(get_db),
) -> RecommendationResponse:
    artifacts = None
    if request and hasattr(request.app, "state"):
        artifacts = getattr(request.app.state, "rec_artifacts", None)

    effective_sesi_id = x_session_id or sesi_id

    return get_recommendations(
        session=session,
        store_id=store_id,
        sesi_id=effective_sesi_id,
        k=k,
        artifacts=artifacts,
        strategy=strategy,
    )

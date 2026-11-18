from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ProductRecommendationItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    price: int
    category: str
    taste_profile: Optional[str] = None
    image_url: Optional[str] = None
    score: float = Field(..., description="Skor relevansi atau popularitas")


class RecommendationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    store_id: str
    strategy_used: str  # "ITEM_BASED_COSINE", "TRUNCATED_SVD", atau "POPULARITY_FALLBACK"
    recommendations: List[ProductRecommendationItem]

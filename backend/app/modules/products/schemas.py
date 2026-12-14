from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

# Sanity limits. Without an upper bound a seller could list a product at Rp 100 trillion, which breaks
# totals in the dashboard, pollutes the analytics and AI training data, and passes JavaScript's safe-integer range.
MAX_PRICE = 100_000_000  # Rp 100 juta per item (enough for electronics like a high-end GPU)
MAX_STOCK = 100_000


def _check_image_url(v: Optional[str]) -> Optional[str]:
    # Only our own uploads or a normal web address. Blocks javascript:, data: and other schemes.
    if v is None or v.strip() == "":
        return v
    v = v.strip()
    if v.startswith("/uploads/") or v.lower().startswith(("https://", "http://")):
        return v
    raise ValueError("URL gambar harus diawali https:// atau berasal dari unggahan")


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: Optional[str] = Field(default=None, max_length=1000)
    price: int = Field(..., gt=0, le=MAX_PRICE, description="Harga dalam Rupiah, 1 sampai 100 juta")
    stock: int = Field(default=0, ge=0, le=MAX_STOCK, description="Stok 0 sampai 100.000")
    category: str = Field(..., min_length=1, max_length=64)
    taste_profile: Optional[str] = Field(default=None, max_length=128)
    main_ingredients: Optional[str] = Field(default=None, max_length=255)
    image_url: Optional[str] = Field(default=None, max_length=2048)
    is_active: bool = True

    @field_validator("name", "category")
    @classmethod
    def validate_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Field cannot be empty or whitespace only")
        return v.strip()

    @field_validator("image_url")
    @classmethod
    def validate_image_url(cls, v: Optional[str]) -> Optional[str]:
        return _check_image_url(v)


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=128)
    description: Optional[str] = Field(default=None, max_length=1000)
    price: Optional[int] = Field(default=None, gt=0, le=MAX_PRICE)
    stock: Optional[int] = Field(default=None, ge=0, le=MAX_STOCK)
    category: Optional[str] = Field(default=None, min_length=1, max_length=64)
    taste_profile: Optional[str] = Field(default=None, max_length=128)
    main_ingredients: Optional[str] = Field(default=None, max_length=255)
    image_url: Optional[str] = Field(default=None, max_length=2048)
    is_active: Optional[bool] = None

    @field_validator("image_url")
    @classmethod
    def validate_image_url(cls, v: Optional[str]) -> Optional[str]:
        return _check_image_url(v)

    @field_validator("name", "category")
    @classmethod
    def validate_optional_non_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            if not v.strip():
                raise ValueError("Field cannot be empty or whitespace only")
            return v.strip()
        return v


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    store_id: str
    name: str
    description: Optional[str] = None
    price: int
    stock: int
    category: str
    taste_profile: Optional[str] = None
    main_ingredients: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool
    created_at: datetime


class ProductListResponse(BaseModel):
    items: List[ProductOut]
    total: int
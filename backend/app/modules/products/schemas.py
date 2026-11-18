from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: Optional[str] = None
    price: int = Field(..., gt=0, description="Harga dalam Rupiah harus lebih besar dari 0")
    stock: int = Field(default=0, ge=0, description="Stok minimal 0")
    category: str = Field(..., min_length=1, max_length=64)
    taste_profile: Optional[str] = Field(default=None, max_length=128)
    main_ingredients: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool = True

    @field_validator("name", "category")
    @classmethod
    def validate_non_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Field cannot be empty or whitespace only")
        return v.strip()


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=128)
    description: Optional[str] = None
    price: Optional[int] = Field(default=None, gt=0)
    stock: Optional[int] = Field(default=None, ge=0)
    category: Optional[str] = Field(default=None, min_length=1, max_length=64)
    taste_profile: Optional[str] = Field(default=None, max_length=128)
    main_ingredients: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None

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

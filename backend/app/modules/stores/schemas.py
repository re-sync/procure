import re
from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

StoreTheme = Literal["warm", "terracotta", "forest", "ocean", "amber"]
INSTAGRAM_HANDLE = re.compile(r"[A-Za-z0-9._]{1,30}")


class StorePublicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    slug: str
    phone: str
    address: Optional[str] = None
    description: Optional[str] = None
    tagline: Optional[str] = None
    theme: Optional[str] = None
    promo: Optional[str] = None
    instagram: Optional[str] = None
    categories: Optional[str] = None
    created_at: datetime


class StoreUpdate(BaseModel):
    """Partial update: only the fields the client actually sends are changed."""

    address: Optional[str] = Field(default=None, max_length=255)
    description: Optional[str] = Field(default=None, max_length=160)
    tagline: Optional[str] = Field(default=None, max_length=70)
    theme: Optional[StoreTheme] = None
    promo: Optional[str] = Field(default=None, max_length=60)
    instagram: Optional[str] = Field(default=None, max_length=31)
    categories: Optional[List[str]] = Field(default=None, max_length=20)

    @field_validator("instagram")
    @classmethod
    def instagram_handle_only(cls, v: Optional[str]) -> Optional[str]:
        # Only a bare handle is accepted. A full URL here would let a seller turn the
        # storefront's "Pesan via Instagram" button into a link to any site.
        if v is None:
            return v
        handle = v.strip().lstrip("@")
        if handle and not INSTAGRAM_HANDLE.fullmatch(handle):
            raise ValueError("Username Instagram tidak valid")
        return handle

    @field_validator("categories")
    @classmethod
    def clean_categories(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is None:
            return v
        cleaned = [c.strip() for c in v if c and c.strip()]
        if any(len(c) > 64 for c in cleaned):
            raise ValueError("Nama kategori terlalu panjang")
        # Stored as comma-separated text, so a comma inside a name would split it in two.
        if any("," in c for c in cleaned):
            raise ValueError("Nama kategori tidak boleh berisi koma")
        seen, unique = set(), []
        for c in cleaned:  # de-duplicate case-insensitively, keep first spelling and order
            if c.lower() not in seen:
                seen.add(c.lower())
                unique.append(c)
        return unique
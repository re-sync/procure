from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    full_name: str
    phone: str
    role: str
    created_at: datetime


class StoreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    name: str
    slug: str
    phone: str
    address: Optional[str] = None
    created_at: datetime


class RegisterRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=6, max_length=72)
    full_name: str
    phone: str
    store_name: str
    store_slug: str
    address: Optional[str] = None


class LoginRequest(BaseModel):
    email: str
    password: str = Field(..., max_length=72)


class TokenResponse(BaseModel):
    access_token: str
    token: str
    token_type: str = "bearer"
    user: UserOut
    store: StoreOut


class AuthSellerOut(BaseModel):
    user: UserOut
    store: StoreOut

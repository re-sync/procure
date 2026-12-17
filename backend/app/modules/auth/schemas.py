from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.config import get_settings


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    full_name: str
    phone: str
    role: str
    created_at: datetime
    email_verified_at: Optional[datetime] = None

    @computed_field
    @property
    def email_verified(self) -> bool:
        # Bila fitur verifikasi dimatikan, semua akun dianggap terverifikasi (frontend tidak menampilkan banner).
        return (not get_settings().EMAIL_VERIFICATION_ENABLED) or self.email_verified_at is not None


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
    # The refresh token is deliberately NOT part of any response body. It only travels in the
    # HttpOnly cookie (procura_refresh_token), so page scripts, including injected ones, cannot read it.
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    store: StoreOut


class RefreshRequest(BaseModel):
    refresh_token: Optional[str] = None


class TokenVerifyResponse(BaseModel):
    valid: bool
    user_id: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    store_id: Optional[str] = None
    expires_at: Optional[datetime] = None
    token_type: Optional[str] = None


class AuthSellerOut(BaseModel):
    user: UserOut
    store: StoreOut


class VerifyEmailRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=128)


class VerifyEmailResponse(BaseModel):
    verified: bool = True
    email: str


class MessageResponse(BaseModel):
    message: str


class SessionResponse(AuthSellerOut):
    access_token: str
    token_type: str = "bearer"

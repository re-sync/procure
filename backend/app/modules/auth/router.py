from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Request, Response, status
from sqlmodel import Session, select

from app.common.rate_limit import rate_limit
from app.common.security import (
    create_access_token,
    create_refresh_token,
    decode_access_token,
    decode_refresh_token,
)
from app.config import get_settings
from app.database import get_db
from app.dependencies import CurrentSeller, get_current_seller
from app.models.entities import Store, User
from app.modules.auth.schemas import (
    AuthSellerOut,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    SessionResponse,
    StoreOut,
    TokenResponse,
    TokenVerifyResponse,
    UserOut,
    MessageResponse,
    VerifyEmailRequest,
    VerifyEmailResponse,
)
from app.modules.auth.service import authenticate_seller, register_seller
from app.modules.auth.verification import (
    is_verification_enabled,
    issue_and_send,
    resend_for_user,
    verify_email_token,
)

router = APIRouter()

REFRESH_COOKIE_NAME = "procura_refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/auth"


def _set_refresh_cookie(response: Response, request: Request, token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=request.url.scheme == "https",
        samesite="lax",
        max_age=get_settings().REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path=REFRESH_COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=REFRESH_COOKIE_NAME, path=REFRESH_COOKIE_PATH)


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new seller and store",
    dependencies=[Depends(rate_limit("auth_register", max_requests=10, window_seconds=60))],
)
def register(
    req: RegisterRequest,
    request: Request,
    response: Response,
    session: Session = Depends(get_db),
) -> TokenResponse:
    user, store, access_token, refresh_token = register_seller(session, req)
    if is_verification_enabled():
        # Gagal kirim email tidak menggagalkan pendaftaran; seller bisa kirim ulang dari dasbor.
        issue_and_send(session, user)
    _set_refresh_cookie(response, request, refresh_token)
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(user),
        store=StoreOut.model_validate(store),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate seller",
    dependencies=[Depends(rate_limit("auth_login", max_requests=20, window_seconds=60))],
)
def login(
    req: LoginRequest,
    request: Request,
    response: Response,
    session: Session = Depends(get_db),
) -> TokenResponse:
    user, store, access_token, refresh_token = authenticate_seller(session, req.email, req.password)
    _set_refresh_cookie(response, request, refresh_token)
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(user),
        store=StoreOut.model_validate(store),
    )


@router.get(
    "/me",
    response_model=AuthSellerOut,
    status_code=status.HTTP_200_OK,
    summary="Get current seller profile",
)
def get_me(
    current_seller: CurrentSeller = Depends(get_current_seller),
) -> AuthSellerOut:
    return AuthSellerOut(
        user=UserOut.model_validate(current_seller.user),
        store=StoreOut.model_validate(current_seller.store),
    )


@router.post(
    "/verify-email",
    response_model=VerifyEmailResponse,
    summary="Verify a seller's email using the token from the emailed link",
    dependencies=[Depends(rate_limit("auth_verify_email", max_requests=20, window_seconds=60))],
)
def verify_email(req: VerifyEmailRequest, session: Session = Depends(get_db)) -> VerifyEmailResponse:
    user = verify_email_token(session, req.token)
    return VerifyEmailResponse(verified=True, email=user.email)


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Send a new verification link to the signed-in seller",
    dependencies=[Depends(rate_limit("auth_resend_verification", max_requests=5, window_seconds=600))],
)
def resend_verification(
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> MessageResponse:
    if not is_verification_enabled():
        return MessageResponse(message="Verifikasi email tidak aktif.")
    if current_seller.user.email_verified_at:
        return MessageResponse(message="Email sudah terverifikasi.")
    if not resend_for_user(session, current_seller.user):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Email verifikasi gagal dikirim. Coba lagi beberapa saat lagi.",
        )
    return MessageResponse(message="Tautan verifikasi baru sudah dikirim ke emailmu.")


@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    summary="Clear refresh token cookie",
)
def logout(response: Response) -> dict:
    _clear_refresh_cookie(response)
    return {"message": "Logged out"}


@router.post(
    "/refresh",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Refresh access token using a refresh token",
    dependencies=[Depends(rate_limit("auth_refresh", max_requests=30, window_seconds=60))],
)
def refresh_token(
    request: Request,
    response: Response,
    req: Optional[RefreshRequest] = Body(default=None),
    session: Session = Depends(get_db),
) -> TokenResponse:
    raw_refresh_token = (req.refresh_token if req else None) or request.cookies.get(REFRESH_COOKIE_NAME)
    return _rotate_session(request, response, session, raw_refresh_token)


@router.post(
    "/session",
    response_model=SessionResponse,
    summary="Restore a browser session if a valid refresh cookie is present",
    responses={204: {"description": "No active browser session"}},
    dependencies=[Depends(rate_limit("auth_refresh", max_requests=30, window_seconds=60))],
)
def restore_session(request: Request, response: Response, session: Session = Depends(get_db)):
    raw_refresh_token = request.cookies.get(REFRESH_COOKIE_NAME)
    if raw_refresh_token:
        try:
            tokens = _rotate_session(request, response, session, raw_refresh_token)
        except HTTPException as exc:
            if exc.status_code not in (status.HTTP_401_UNAUTHORIZED, status.HTTP_404_NOT_FOUND):
                raise
        else:
            response.headers["Cache-Control"] = "no-store"
            return SessionResponse(access_token=tokens.access_token, user=tokens.user, store=tokens.store)

    anonymous = Response(status_code=status.HTTP_204_NO_CONTENT, headers={"Cache-Control": "no-store"})
    if raw_refresh_token is not None:
        _clear_refresh_cookie(anonymous)
    return anonymous


def _rotate_session(
    request: Request,
    response: Response,
    session: Session,
    raw_refresh_token: Optional[str],
) -> TokenResponse:
    payload = decode_refresh_token(raw_refresh_token) if raw_refresh_token else None
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = session.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    store_id = payload.get("store_id")
    if store_id:
        store = session.exec(
            select(Store).where(Store.id == store_id, Store.user_id == user.id)
        ).first()
    else:
        store = session.exec(
            select(Store).where(Store.user_id == user.id)
        ).first()

    if not store:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Store not found for this seller",
        )

    # Issue new tokens
    token_data = {
        "sub": user.id,
        "email": user.email,
        "role": user.role.value if hasattr(user.role, "value") else str(user.role),
        "store_id": store.id,
    }
    new_access_token = create_access_token(token_data)
    new_refresh_token = create_refresh_token({"sub": user.id, "store_id": store.id})
    _set_refresh_cookie(response, request, new_refresh_token)

    return TokenResponse(
        access_token=new_access_token,
        token_type="bearer",
        user=UserOut.model_validate(user),
        store=StoreOut.model_validate(store),
    )


@router.post(
    "/verify-token",
    response_model=TokenVerifyResponse,
    status_code=status.HTTP_200_OK,
    summary="Verify if a JWT token is valid and return its claims",
)
def verify_token_endpoint(
    token: str = "",
) -> TokenVerifyResponse:
    """Verify a JWT token (access or refresh) and return its decoded claims."""
    if not token:
        return TokenVerifyResponse(valid=False)

    payload = decode_access_token(token)
    if not payload:
        return TokenVerifyResponse(valid=False)

    exp_timestamp = payload.get("exp")
    expires_at = datetime.fromtimestamp(exp_timestamp, tz=timezone.utc) if exp_timestamp else None

    return TokenVerifyResponse(
        valid=True,
        user_id=payload.get("sub"),
        email=payload.get("email"),
        role=payload.get("role"),
        store_id=payload.get("store_id"),
        expires_at=expires_at,
        token_type=payload.get("type", "access"),
    )

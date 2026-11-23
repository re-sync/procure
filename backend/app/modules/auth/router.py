from fastapi import APIRouter, Depends, status
from sqlmodel import Session

from app.common.rate_limit import rate_limit
from app.database import get_db
from app.dependencies import CurrentSeller, get_current_seller
from app.modules.auth.schemas import (
    AuthSellerOut,
    LoginRequest,
    RegisterRequest,
    StoreOut,
    TokenResponse,
    UserOut,
)
from app.modules.auth.service import authenticate_seller, register_seller

router = APIRouter()


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new seller and store",
    dependencies=[Depends(rate_limit("auth_register", max_requests=10, window_seconds=60))],
)
def register(req: RegisterRequest, session: Session = Depends(get_db)) -> TokenResponse:
    user, store, token = register_seller(session, req)
    return TokenResponse(
        access_token=token,
        token=token,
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
def login(req: LoginRequest, session: Session = Depends(get_db)) -> TokenResponse:
    user, store, token = authenticate_seller(session, req.email, req.password)
    return TokenResponse(
        access_token=token,
        token=token,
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

from typing import Tuple
from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.common.security import create_access_token, create_refresh_token, hash_password, verify_password
from app.models.entities import Store, User
from app.models.enums import UserRole
from app.modules.auth.schemas import RegisterRequest

# Alamat yang dipakai halaman By sendiri. Toko dengan slug ini tidak akan pernah bisa dibuka pembeli.
RESERVED_SLUGS = {"seller", "order", "verify-email", "api", "ai", "uploads", "assets", "stock", "admin"}


def register_seller(session: Session, req: RegisterRequest) -> Tuple[User, Store, str, str]:
    normalized_email = req.email.lower().strip()
    normalized_slug = req.store_slug.lower().strip()
    if normalized_slug in RESERVED_SLUGS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Alamat toko ini tidak bisa dipakai. Pilih alamat lain.",
        )

    # Check email uniqueness
    existing_user = session.exec(
        select(User).where(User.email == normalized_email)
    ).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is already registered",
        )

    # Check store slug uniqueness
    existing_store = session.exec(
        select(Store).where(Store.slug == normalized_slug)
    ).first()
    if existing_store:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Store slug is already registered",
        )

    # Atomic creation of User and Store
    user = User(
        email=normalized_email,
        password_hash=hash_password(req.password),
        full_name=req.full_name.strip(),
        phone=req.phone.strip(),
        role=UserRole.SELLER,
    )
    session.add(user)
    session.flush()

    store = Store(
        user_id=user.id,
        name=req.store_name.strip(),
        slug=normalized_slug,
        phone=req.phone.strip(),
        address=req.address,
    )
    session.add(store)
    session.commit()
    session.refresh(user)
    session.refresh(store)

    token_data = {
        "sub": user.id,
        "email": user.email,
        "role": user.role.value if hasattr(user.role, "value") else str(user.role),
        "store_id": store.id,
    }
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token({"sub": user.id, "store_id": store.id})
    return user, store, access_token, refresh_token


def authenticate_seller(session: Session, email: str, password: str) -> Tuple[User, Store, str, str]:
    normalized_email = email.lower().strip()
    user = session.exec(select(User).where(User.email == normalized_email)).first()

    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    store = session.exec(select(Store).where(Store.user_id == user.id)).first()
    if not store:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Store not found for this seller",
        )

    token_data = {
        "sub": user.id,
        "email": user.email,
        "role": user.role.value if hasattr(user.role, "value") else str(user.role),
        "store_id": store.id,
    }
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token({"sub": user.id, "store_id": store.id})
    return user, store, access_token, refresh_token

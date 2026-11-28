from dataclasses import dataclass
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import Session, select

from app.common.security import decode_access_token
from app.database import get_db
from app.models.entities import Store, User

security_scheme = HTTPBearer(auto_error=False)


@dataclass
class CurrentSeller:
    user: User
    store: Store

    @property
    def store_id(self) -> str:
        return self.store.id

    @property
    def user_id(self) -> str:
        return self.user.id


def get_current_seller(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    session: Session = Depends(get_db),
) -> CurrentSeller:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    payload = decode_access_token(token)
    if not payload or payload.get("type") == "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials or token expired",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id: Optional[str] = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = session.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    store_id: Optional[str] = payload.get("store_id")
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

    return CurrentSeller(user=user, store=store)

from typing import Optional
from sqlmodel import Session, select

from app.models.entities import Store


def get_store_by_slug(session: Session, slug: str) -> Optional[Store]:
    return session.exec(select(Store).where(Store.slug == slug)).first()

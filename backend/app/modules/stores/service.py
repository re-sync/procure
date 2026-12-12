from typing import Optional
from sqlmodel import Session, select

from app.models.entities import Store


def get_store_by_slug(session: Session, slug: str) -> Optional[Store]:
    return session.exec(select(Store).where(Store.slug == slug)).first()



def update_store(session: Session, store: Store, updates: dict) -> Store:
    for key, value in updates.items():
        setattr(store, key, value)
    session.add(store)
    session.commit()
    session.refresh(store)
    return store
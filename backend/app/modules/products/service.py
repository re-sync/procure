from typing import Optional
from fastapi import HTTPException, status
from sqlmodel import Session, delete, or_, select, update

from app.models.entities import EventInteraksi, OrderItem, Product, Promotion, Store
from app.modules.auth.verification import store_is_public
from app.modules.products.schemas import ProductCreate, ProductUpdate


def get_public_products(
    session: Session,
    store_id_or_slug: str,
    category: Optional[str] = None,
    search: Optional[str] = None,
    active_only: bool = True,
) -> list[Product]:
    store = session.exec(
        select(Store).where(
            or_(Store.slug == store_id_or_slug, Store.id == store_id_or_slug)
        )
    ).first()
    if not store or not store_is_public(session, store):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Store '{store_id_or_slug}' not found",
        )

    statement = select(Product).where(Product.store_id == store.id)
    if active_only:
        statement = statement.where(Product.is_active == True)
    if category and category.strip() and category.strip().lower() not in ("all", "semua"):
        statement = statement.where(Product.category == category.strip())
    if search and search.strip():
        search_filter = f"%{search.strip()}%"
        statement = statement.where(
            or_(
                Product.name.ilike(search_filter),
                Product.description.ilike(search_filter),
            )
        )

    return list(session.exec(statement.order_by(Product.name.asc())).all())


def get_seller_products(
    session: Session,
    store_id: str,
    category: Optional[str] = None,
    search: Optional[str] = None,
) -> list[Product]:
    statement = select(Product).where(Product.store_id == store_id)
    if category and category.strip() and category.strip().lower() not in ("all", "semua"):
        statement = statement.where(Product.category == category.strip())
    if search and search.strip():
        search_filter = f"%{search.strip()}%"
        statement = statement.where(
            or_(
                Product.name.ilike(search_filter),
                Product.description.ilike(search_filter),
            )
        )
    return list(session.exec(statement.order_by(Product.created_at.desc())).all())


def get_product_by_id(session: Session, store_id: str, product_id: str) -> Product:
    statement = select(Product).where(
        Product.id == product_id,
        Product.store_id == store_id,
    )
    product = session.exec(statement).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )
    return product


def create_product(
    session: Session,
    store_id: str,
    product_data: ProductCreate,
) -> Product:
    product = Product(
        store_id=store_id,
        **product_data.model_dump(),
    )
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


def update_product(
    session: Session,
    store_id: str,
    product_id: str,
    update_data: ProductUpdate,
) -> Product:
    statement = select(Product).where(
        Product.id == product_id,
        Product.store_id == store_id,
    )
    product = session.exec(statement).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    update_dict = update_data.model_dump(exclude_unset=True)
    for field, value in update_dict.items():
        setattr(product, field, value)

    session.add(product)
    session.commit()
    session.refresh(product)
    return product


def delete_product(session: Session, store_id: str, product_id: str) -> None:
    statement = select(Product).where(
        Product.id == product_id,
        Product.store_id == store_id,
    )
    product = session.exec(statement).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    has_order_history = session.exec(
        select(OrderItem.id).where(OrderItem.product_id == product_id).limit(1)
    ).first()
    if has_order_history:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Menu tidak dapat dihapus karena sudah memiliki riwayat pesanan. Nonaktifkan saja agar tidak tampil di etalase.",
        )

    session.exec(delete(EventInteraksi).where(EventInteraksi.product_id == product_id))
    session.exec(
        update(Promotion).where(Promotion.product_id == product_id).values(product_id=None)
    )
    session.delete(product)
    session.commit()

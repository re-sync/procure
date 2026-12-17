import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlmodel import Field, Relationship, SQLModel

from app.models.enums import EventType, OrderStatus, PromoChannel, UserRole


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


# 1. Tabel users
class User(SQLModel, table=True):
    __tablename__ = "users"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    email: str = Field(unique=True, index=True, max_length=128)
    password_hash: str = Field(max_length=255)
    full_name: str = Field(max_length=128)
    phone: str = Field(max_length=20)
    role: UserRole = Field(default=UserRole.SELLER, max_length=20)
    created_at: datetime = Field(default_factory=utc_now)
    # Diisi saat seller mengklik tautan verifikasi email. None = belum diverifikasi.
    email_verified_at: Optional[datetime] = Field(default=None)

    stores: List["Store"] = Relationship(back_populates="user")


# 1b. Tabel email_verification_tokens
class EmailVerificationToken(SQLModel, table=True):
    __tablename__ = "email_verification_tokens"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    user_id: str = Field(foreign_key="users.id", index=True, max_length=64)
    # Hanya hash SHA-256 dari token yang disimpan. Token asli hanya ada di email, jadi bocornya
    # database tidak memberi siapa pun tautan verifikasi yang masih bisa dipakai.
    token_hash: str = Field(unique=True, index=True, max_length=64)
    expires_at: datetime
    used_at: Optional[datetime] = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now)


# 2. Tabel stores
class Store(SQLModel, table=True):
    __tablename__ = "stores"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    user_id: str = Field(foreign_key="users.id", index=True, max_length=64)
    name: str = Field(max_length=128)
    slug: str = Field(unique=True, index=True, max_length=64)
    phone: str = Field(max_length=20)
    address: Optional[str] = Field(default=None)
    tagline: Optional[str] = Field(default=None, max_length=70)


    tagline: Optional[str] = Field(default=None, max_length=70)
    description: Optional[str] = Field(default=None, max_length=160)
    theme: Optional[str] = Field(default=None, max_length=20)
    promo: Optional[str] = Field(default=None, max_length=60)
    instagram: Optional[str] = Field(default=None, max_length=64)
    # Comma-separated list of category labels picked during onboarding.
    categories: Optional[str] = Field(default=None)

    created_at: datetime = Field(default_factory=utc_now)

    created_at: datetime = Field(default_factory=utc_now)

    user: Optional[User] = Relationship(back_populates="stores")
    products: List["Product"] = Relationship(back_populates="store")
    orders: List["Order"] = Relationship(back_populates="store")
    events: List["EventInteraksi"] = Relationship(back_populates="store")
    promotions: List["Promotion"] = Relationship(back_populates="store")


# 3. Tabel products
class Product(SQLModel, table=True):
    __tablename__ = "products"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    store_id: str = Field(foreign_key="stores.id", index=True, max_length=64)
    name: str = Field(max_length=128, index=True)
    description: Optional[str] = Field(default=None)
    price: int = Field(description="Harga dalam Rupiah")
    stock: int = Field(default=0)
    category: str = Field(max_length=64, index=True)
    taste_profile: Optional[str] = Field(default=None, max_length=128)
    main_ingredients: Optional[str] = Field(default=None)
    image_url: Optional[str] = Field(default=None)
    is_active: bool = Field(default=True, index=True)
    created_at: datetime = Field(default_factory=utc_now)

    store: Optional[Store] = Relationship(back_populates="products")
    order_items: List["OrderItem"] = Relationship(back_populates="product")
    events: List["EventInteraksi"] = Relationship(back_populates="product")
    promotions: List["Promotion"] = Relationship(back_populates="product")


# 4. Tabel orders
class Order(SQLModel, table=True):
    __tablename__ = "orders"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    store_id: str = Field(foreign_key="stores.id", index=True, max_length=64)
    sesi_id: str = Field(index=True, max_length=128, description="Browser session UUID untuk evaluasi precision@k")
    customer_name: str = Field(max_length=128)
    customer_phone: str = Field(index=True, max_length=20, description="Nomor WhatsApp customer")
    customer_address: str = Field(description="Alamat pengiriman")
    total_amount: int = Field(description="Total kalkulasi server")
    status: OrderStatus = Field(default=OrderStatus.MENUNGGU_KONFIRMASI, max_length=32, index=True)
    notes: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now, index=True)

    store: Optional[Store] = Relationship(back_populates="orders")
    items: List["OrderItem"] = Relationship(back_populates="order")


# 5. Tabel order_items
class OrderItem(SQLModel, table=True):
    __tablename__ = "order_items"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    order_id: str = Field(foreign_key="orders.id", index=True, max_length=64)
    product_id: str = Field(foreign_key="products.id", index=True, max_length=64)
    product_name: str = Field(max_length=128, description="Snapshot nama saat transaksi")
    price_at_purchase: int = Field(description="Snapshot harga saat transaksi")
    quantity: int = Field(default=1)
    subtotal: int = Field(description="price_at_purchase * quantity")

    order: Optional[Order] = Relationship(back_populates="items")
    product: Optional[Product] = Relationship(back_populates="order_items")


# 6. Tabel event_interaksi
class EventInteraksi(SQLModel, table=True):
    __tablename__ = "event_interaksi"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    store_id: str = Field(foreign_key="stores.id", index=True, max_length=64)
    product_id: str = Field(foreign_key="products.id", index=True, max_length=64)
    sesi_id: str = Field(index=True, max_length=128, description="Session browser visitor")
    jenis: EventType = Field(max_length=32)
    created_at: datetime = Field(default_factory=utc_now, index=True)

    store: Optional[Store] = Relationship(back_populates="events")
    product: Optional[Product] = Relationship(back_populates="events")


# 7. Tabel promotions
class Promotion(SQLModel, table=True):
    __tablename__ = "promotions"

    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True, max_length=64)
    store_id: str = Field(foreign_key="stores.id", index=True, max_length=64)
    product_id: Optional[str] = Field(default=None, foreign_key="products.id", max_length=64)
    channel: PromoChannel = Field(max_length=32)
    generated_text: str = Field(description="Materi promosi LLM")
    created_at: datetime = Field(default_factory=utc_now)

    store: Optional[Store] = Relationship(back_populates="promotions")
    product: Optional[Product] = Relationship(back_populates="promotions")

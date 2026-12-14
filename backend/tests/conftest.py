import sys
from pathlib import Path
from typing import Generator
import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, Session, create_engine
from sqlalchemy.pool import StaticPool

# Ensure backend and root directory are in sys.path
backend_dir = Path(__file__).resolve().parent.parent
root_dir = backend_dir.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.main import app
from app.common.rate_limit import reset_rate_limits
from app.database import get_db
from app.models.entities import User, Store, Product
from app.models.enums import UserRole


@pytest.fixture(autouse=True)
def ai_service_off_by_default(monkeypatch):
    """Tests must not depend on a developer's backend/.env.

    With AI_SERVICE_URL set in .env, every test would try to reach a real AI service. Tests that need
    the AI service turn it on themselves with a fake (see tests/test_ai_integration.py).
    """
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "AI_SERVICE_URL", "")
    monkeypatch.setattr(get_settings(), "AI_SERVICE_KEY", "")


@pytest.fixture(autouse=True)
def clear_rate_limits_between_tests():
    reset_rate_limits()
    yield
    reset_rate_limits()


@pytest.fixture(name="session")
def session_fixture() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    SQLModel.metadata.drop_all(engine)


@pytest.fixture(name="client")
def client_fixture(session: Session) -> Generator[TestClient, None, None]:
    def get_db_override():
        return session

    app.dependency_overrides[get_db] = get_db_override
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


@pytest.fixture(name="sample_seller")
def sample_seller_fixture(session: Session) -> User:
    user = User(
        email="test_seller@procura.test",
        password_hash="hashed_pw_test",
        full_name="Test Seller",
        phone="081234567890",
        role=UserRole.SELLER,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


@pytest.fixture(name="sample_store")
def sample_store_fixture(session: Session, sample_seller: User) -> Store:
    store = Store(
        user_id=sample_seller.id,
        name="Toko Test Procura",
        slug="toko-test-procura",
        phone="081234567890",
        address="Jl. Malioboro No. 1, Yogyakarta",
    )
    session.add(store)
    session.commit()
    session.refresh(store)
    return store


@pytest.fixture(name="sample_product")
def sample_product_fixture(session: Session, sample_store: Store) -> Product:
    product = Product(
        store_id=sample_store.id,
        name="Produk Test Kopi Susu",
        description="Kopi susu enak dan segar",
        price=18000,
        stock=20,
        category="Minuman",
        taste_profile="Manis, Creamy",
        main_ingredients="Kopi robusta, susu segar, gula aren",
        image_url="https://images.unsplash.com/photo-1541167760496-1628856ab772",
        is_active=True,
    )
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


@pytest.fixture(name="seller_token")
def seller_token_fixture(sample_seller: User, sample_store: Store) -> str:
    from app.common.security import create_access_token
    token = create_access_token({
        "sub": sample_seller.id,
        "store_id": sample_store.id,
        "role": sample_seller.role.value,
    })
    return token


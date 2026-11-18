from typing import Generator
from sqlmodel import create_engine, Session
from app.config import get_settings

settings = get_settings()

connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
    connect_args=connect_args,
)


def get_db() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session

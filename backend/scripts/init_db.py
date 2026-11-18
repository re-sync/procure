import sys
from pathlib import Path

# Ensure backend root is in sys.path
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from sqlmodel import SQLModel
from app.database import engine
# Import all models to register them on SQLModel.metadata
import app.models  # noqa: F401


def init_db() -> None:
    print("Creating all tables in the database...")
    SQLModel.metadata.create_all(engine)
    print("All tables created successfully.")


if __name__ == "__main__":
    init_db()

import sys
from pathlib import Path

# Ensure backend root is in sys.path
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text

from app.database import engine


def init_db() -> None:
    print("Applying database migrations via Alembic...")
    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    cfg.set_main_option("sqlalchemy.url", engine.url.render_as_string(hide_password=False))

    tables = set(inspect(engine).get_table_names())
    has_version = False
    if "alembic_version" in tables:
        with engine.connect() as conn:
            has_version = conn.execute(text("SELECT version_num FROM alembic_version LIMIT 1")).first() is not None

    if "users" in tables and not has_version:
        command.stamp(cfg, "head")

    command.upgrade(cfg, "head")
    print("Database migrations applied successfully.")


if __name__ == "__main__":
    init_db()

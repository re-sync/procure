"""add store setup fields (description, theme, promo, instagram, categories)

Revision ID: 7b3e9c1d2a40
Revises: 54f6782ddae0
Create Date: 2026-12-08 23:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '7b3e9c1d2a40'
down_revision: Union[str, Sequence[str], None] = '54f6782ddae0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("stores") as batch_op:
        batch_op.add_column(sa.Column("description", sa.String(length=160), nullable=True))
        batch_op.add_column(sa.Column("theme", sa.String(length=20), nullable=True))
        batch_op.add_column(sa.Column("promo", sa.String(length=60), nullable=True))
        batch_op.add_column(sa.Column("instagram", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("categories", sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("stores") as batch_op:
        batch_op.drop_column("categories")
        batch_op.drop_column("instagram")
        batch_op.drop_column("promo")
        batch_op.drop_column("theme")
        batch_op.drop_column("description")

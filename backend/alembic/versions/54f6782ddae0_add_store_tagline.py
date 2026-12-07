"""add store tagline

Revision ID: 54f6782ddae0
Revises: 445ee277c63a
Create Date: 2026-12-06 12:19:13.748839

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = '54f6782ddae0'
down_revision: Union[str, Sequence[str], None] = '445ee277c63a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("stores") as batch_op:
        batch_op.add_column(sa.Column("tagline", sa.String(length=70), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("stores") as batch_op:
        batch_op.drop_column("tagline")

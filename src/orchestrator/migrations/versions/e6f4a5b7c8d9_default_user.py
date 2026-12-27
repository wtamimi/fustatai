"""the demo account becomes a normal user

Revision ID: e6f4a5b7c8d9
Revises: d5e3f4a6b7c8
Create Date: 2026-12-25

It keeps everything it owns. scripts/seed.py gives it its password.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'e6f4a5b7c8d9'
down_revision: Union[str, Sequence[str], None] = 'd5e3f4a6b7c8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DEFAULT_USER_ID = '01900000-0000-7000-8000-000000000001'


def upgrade() -> None:
    op.drop_column('user', 'is_demo', schema='auth')


def downgrade() -> None:
    op.add_column('user', sa.Column('is_demo', sa.Boolean(), nullable=False, server_default='false'), schema='auth')
    op.execute(f"UPDATE auth.\"user\" SET is_demo = true WHERE id = '{DEFAULT_USER_ID}'")

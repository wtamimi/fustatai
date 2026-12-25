"""library version per user, and a claim on a conversation while a run writes to it

Revision ID: c4d2e3f5a6b7
Revises: b3c1d2e3f4a5
Create Date: 2026-12-25

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'c4d2e3f5a6b7'
down_revision: Union[str, Sequence[str], None] = 'b3c1d2e3f4a5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('user', sa.Column('library_version', sa.Integer(), nullable=False, server_default='0'), schema='auth')
    op.add_column('thread', sa.Column('run_id', sa.String(36)), schema='runtime')
    op.add_column('thread', sa.Column('busy_until', sa.DateTime(timezone=True)), schema='runtime')
    # No run survives an upgrade, so nothing is busy any more.
    op.execute("UPDATE runtime.thread SET status = 'idle' WHERE status = 'busy'")


def downgrade() -> None:
    op.drop_column('thread', 'busy_until', schema='runtime')
    op.drop_column('thread', 'run_id', schema='runtime')
    op.drop_column('user', 'library_version', schema='auth')

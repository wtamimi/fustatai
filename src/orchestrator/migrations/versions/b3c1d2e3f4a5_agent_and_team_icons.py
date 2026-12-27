"""icons: a preset tile for each agent and, if picked, for each orchestrator

Revision ID: b3c1d2e3f4a5
Revises: a2b0c0d0e0f1
Create Date: 2026-12-24

Existing agents get a starting tile, with the colours spread over each owner's agents.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b3c1d2e3f4a5'
down_revision: Union[str, Sequence[str], None] = 'a2b0c0d0e0f1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# A copy, so this migration keeps working if the presets change later.
STARTING_TILES = [
    'teal-star', 'aubergine-daisy', 'copper-petals', 'turquoise-compass',
    'cream-spark', 'cobalt-star', 'sand-daisy', 'olive-petals',
    'teal-petals', 'aubergine-compass', 'copper-spark', 'turquoise-star',
    'cream-daisy', 'cobalt-petals', 'sand-compass', 'olive-spark',
]


def upgrade() -> None:
    op.add_column('orchestrator', sa.Column('icon', sa.String(40)), schema='agents')
    op.add_column('agent', sa.Column('icon', sa.String(40)), schema='agents')
    connection = op.get_bind()
    rows = connection.execute(sa.text("SELECT id, owner_id FROM agents.agent ORDER BY owner_id, created_at, id")).all()
    position: dict = {}
    for agent_id, owner_id in rows:
        index = position.get(owner_id, 0)
        position[owner_id] = index + 1
        connection.execute(
            sa.text("UPDATE agents.agent SET icon = :icon WHERE id = :id"),
            {"icon": STARTING_TILES[index % len(STARTING_TILES)], "id": agent_id},
        )
    op.alter_column('agent', 'icon', nullable=False, schema='agents')


def downgrade() -> None:
    op.drop_column('agent', 'icon', schema='agents')
    op.drop_column('orchestrator', 'icon', schema='agents')

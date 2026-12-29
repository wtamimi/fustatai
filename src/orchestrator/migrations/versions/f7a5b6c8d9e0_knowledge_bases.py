"""knowledge bases: documents that agents can search

Revision ID: f7a5b6c8d9e0
Revises: e6f4a5b7c8d9
Create Date: 2026-12-29

Needs pgvector on the PostgreSQL server. scripts/setup_database.py checks that first.
"""
from typing import Sequence, Union

from alembic import op
from pgvector.sqlalchemy import Vector
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'f7a5b6c8d9e0'
down_revision: Union[str, Sequence[str], None] = 'e6f4a5b7c8d9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _id(name: str = 'id', **options) -> sa.Column:
    return sa.Column(name, postgresql.UUID(as_uuid=True), primary_key=True, **options)


def _owned() -> list[sa.Column]:
    return [
        _id(),
        sa.Column('owner_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('auth.user.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('created_by', sa.String(255)),
        sa.Column('modified_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('modified_by', sa.String(255)),
    ]


def _link(name: str, target: str, **options) -> sa.Column:
    return sa.Column(name, postgresql.UUID(as_uuid=True), sa.ForeignKey(target, ondelete='CASCADE'), nullable=False, **options)


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    # Every model so far is one that agents run on.
    op.add_column('api_key', sa.Column('kind', sa.String(20), nullable=False, server_default='chat'), schema='config')

    op.create_table(
        'knowledge_base',
        *_owned(),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('api_key_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('config.api_key.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('vector_size', sa.Integer()),
        sa.UniqueConstraint('owner_id', 'name', name='uq_knowledge_base_owner_name'),
        schema='agents',
    )
    op.create_table(
        'knowledge_document',
        *_owned(),
        _link('knowledge_base_id', 'agents.knowledge_base.id', index=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('kind', sa.String(10), nullable=False),
        sa.Column('url', sa.Text()),
        sa.Column('size', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('status', sa.String(10), nullable=False, server_default='waiting'),
        sa.Column('progress', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('error', sa.Text()),
        sa.Column('reading_id', postgresql.UUID(as_uuid=True)),
        sa.Column('passages', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('read_at', sa.DateTime(timezone=True)),
        sa.Column('text_hash', sa.String(64)),
        sa.Column('unread', postgresql.JSONB()),
        schema='agents',
    )
    op.create_table(
        'knowledge_chunk',
        _id(),
        _link('owner_id', 'auth.user.id', index=True),
        _link('knowledge_base_id', 'agents.knowledge_base.id', index=True),
        _link('document_id', 'agents.knowledge_document.id', index=True),
        sa.Column('reading_id', postgresql.UUID(as_uuid=True), nullable=False, index=True),
        sa.Column('page', sa.Integer()),
        sa.Column('position', sa.Integer(), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('embedding', Vector(), nullable=False),
        schema='agents',
    )
    op.create_table(
        'agent_knowledge_base',
        _id('agent_id'),
        _id('knowledge_base_id'),
        sa.ForeignKeyConstraint(['agent_id'], ['agents.agent.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['knowledge_base_id'], ['agents.knowledge_base.id'], ondelete='CASCADE'),
        schema='agents',
    )


def downgrade() -> None:
    for table in ('agent_knowledge_base', 'knowledge_chunk', 'knowledge_document', 'knowledge_base'):
        op.drop_table(table, schema='agents')
    # Without knowledge bases nothing uses these, and earlier versions would offer them to agents.
    op.execute("DELETE FROM config.api_key WHERE kind = 'embedding'")
    op.drop_column('api_key', 'kind', schema='config')
    # The extension stays: something else in this database may use it.

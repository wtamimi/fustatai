"""v2: users and ownership, skills, deep agents, sub-agent links, designer layout, persisted threads

Revision ID: a2b0c0d0e0f1
Revises: 31f392f4e451
Create Date: 2026-12-23

Rows from v1 can hold real model keys, so they go to a private account, "v1-owner", and not to the shared
demo account. Give it a password with `uv run scripts/set_password.py v1-owner`.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'a2b0c0d0e0f1'
down_revision: Union[str, Sequence[str], None] = '31f392f4e451'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DEMO_USER_ID = '01900000-0000-7000-8000-000000000001'
V1_OWNER_ID = '01900000-0000-7000-8000-000000000002'
OWNED_TABLES = [('config', 'api_key'), ('config', 'mcp_server'), ('agents', 'agent'), ('agents', 'orchestrator')]


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS auth")
    op.execute("CREATE SCHEMA IF NOT EXISTS runtime")

    op.create_table(
        'user',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('username', sa.String(50), nullable=False, unique=True),
        sa.Column('display_name', sa.String(100)),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('is_demo', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('last_login_at', sa.DateTime(timezone=True)),
        schema='auth',
    )
    # "!" is not a valid hash, so nobody can sign in to the demo account with a password.
    op.execute(
        f"INSERT INTO auth.\"user\" (id, username, display_name, password_hash, is_demo) "
        f"VALUES ('{DEMO_USER_ID}', 'demo', 'Demo user', '!', true)"
    )

    has_rows = " OR ".join(f"EXISTS (SELECT 1 FROM {schema}.{table})" for schema, table in OWNED_TABLES)
    op.execute(
        f"INSERT INTO auth.\"user\" (id, username, display_name, password_hash) "
        f"SELECT '{V1_OWNER_ID}', 'v1-owner', 'Everything from v1', '!' WHERE {has_rows}"
    )

    for schema, table in OWNED_TABLES:
        op.add_column(table, sa.Column('owner_id', postgresql.UUID(as_uuid=True), nullable=True), schema=schema)
        op.execute(f"UPDATE {schema}.{table} SET owner_id = '{V1_OWNER_ID}'")
        op.alter_column(table, 'owner_id', nullable=False, schema=schema)
        op.create_foreign_key(f'fk_{table}_owner', table, 'user', ['owner_id'], ['id'],
                              source_schema=schema, referent_schema='auth', ondelete='CASCADE')
        op.create_index(f'ix_{schema}_{table}_owner_id', table, ['owner_id'], schema=schema)

    # API key names are unique per user now, not globally.
    op.execute("ALTER TABLE config.api_key DROP CONSTRAINT IF EXISTS api_key_name_key")
    op.create_unique_constraint('uq_api_key_owner_name', 'api_key', ['owner_id', 'name'], schema='config')

    op.add_column('agent', sa.Column('agent_type', sa.String(20), nullable=False, server_default='standard'), schema='agents')
    op.add_column('agent', sa.Column('settings', postgresql.JSONB(), nullable=False, server_default='{}'), schema='agents')
    op.add_column('orchestrator', sa.Column('layout', postgresql.JSONB(), nullable=False, server_default='{}'), schema='agents')

    op.create_table(
        'skill',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('owner_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('auth.user.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('name', sa.String(64), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('files', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('created_by', sa.String(255)),
        sa.Column('modified_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('modified_by', sa.String(255)),
        sa.UniqueConstraint('owner_id', 'name', name='uq_skill_owner_name'),
        schema='agents',
    )
    op.create_table(
        'agent_skill',
        sa.Column('agent_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('agents.agent.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('skill_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('agents.skill.id', ondelete='CASCADE'), primary_key=True),
        schema='agents',
    )
    op.create_table(
        'orchestrator_skill',
        sa.Column('orchestrator_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('agents.orchestrator.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('skill_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('agents.skill.id', ondelete='CASCADE'), primary_key=True),
        schema='agents',
    )
    op.create_table(
        'agent_sub_agent',
        sa.Column('agent_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('agents.agent.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('sub_agent_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('agents.agent.id', ondelete='RESTRICT'), primary_key=True),
        schema='agents',
    )
    op.create_table(
        'thread',
        sa.Column('thread_id', sa.String(64), primary_key=True),
        sa.Column('owner_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('auth.user.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('assistant_id', sa.String(64), index=True),
        sa.Column('title', sa.String(255)),
        sa.Column('status', sa.String(20), nullable=False, server_default='idle'),
        sa.Column('metadata', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        schema='runtime',
    )


def downgrade() -> None:
    op.drop_table('thread', schema='runtime')
    op.drop_table('agent_sub_agent', schema='agents')
    op.drop_table('orchestrator_skill', schema='agents')
    op.drop_table('agent_skill', schema='agents')
    op.drop_table('skill', schema='agents')
    op.drop_column('orchestrator', 'layout', schema='agents')
    op.drop_column('agent', 'settings', schema='agents')
    op.drop_column('agent', 'agent_type', schema='agents')
    op.drop_constraint('uq_api_key_owner_name', 'api_key', schema='config')
    for schema, table in OWNED_TABLES:
        op.drop_index(f'ix_{schema}_{table}_owner_id', table_name=table, schema=schema)
        op.drop_constraint(f'fk_{table}_owner', table, schema=schema)
        op.drop_column(table, 'owner_id', schema=schema)
    op.create_unique_constraint('api_key_name_key', 'api_key', ['name'], schema='config')
    op.drop_table('user', schema='auth')
    op.execute("DROP SCHEMA IF EXISTS runtime")
    op.execute("DROP SCHEMA IF EXISTS auth")

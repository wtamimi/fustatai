"""model keys and tool settings encrypted, sign-ins that can be ended, a prefix for a tool's names

Revision ID: d5e3f4a6b7c8
Revises: c4d2e3f5a6b7
Create Date: 2026-12-25

Encrypts with SECRETS_KEY, or with the key kept in ~/.fustatai/secrets_key, which is made here if there is
none. Run it as the user who runs the service, so that both find the same file. Going back needs that key too.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from src.core.encryption import decrypt, encrypt

revision: str = 'd5e3f4a6b7c8'
down_revision: Union[str, Sequence[str], None] = 'c4d2e3f5a6b7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _rewrite(table: str, column: str, change) -> None:
    connection = op.get_bind()
    for row_id, name, value in connection.execute(sa.text(f"SELECT id, name, {column} FROM config.{table}")).all():
        if value:
            connection.execute(sa.text(f"UPDATE config.{table} SET {column} = :value WHERE id = :id"),
                               {"value": change(name, value), "id": row_id})


def _decrypt(name: str, value: str) -> str:
    text = decrypt(value)
    if text is None:
        raise RuntimeError(f"\"{name}\" was encrypted with another key. Nothing was changed. Put the old key back "
                           "in SECRETS_KEY or its file, or delete that model or tool in the app, and try again.")
    return text


def upgrade() -> None:
    op.create_table(
        'session',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('auth.user.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        schema='auth',
    )
    op.add_column('mcp_server', sa.Column('tool_prefix', sa.String(20), nullable=False, server_default=''), schema='config')

    op.alter_column('api_key', 'secret_key', type_=sa.Text(), schema='config')
    _rewrite('api_key', 'secret_key', lambda _, value: encrypt(value))
    op.alter_column('mcp_server', 'config_json', type_=sa.Text(), schema='config', postgresql_using='config_json::text')
    _rewrite('mcp_server', 'config_json', lambda _, value: encrypt(value))


def downgrade() -> None:
    _rewrite('mcp_server', 'config_json', _decrypt)
    op.alter_column('mcp_server', 'config_json', type_=postgresql.JSONB(), schema='config', postgresql_using='config_json::jsonb')
    _rewrite('api_key', 'secret_key', _decrypt)
    op.alter_column('api_key', 'secret_key', type_=sa.String(255), schema='config')

    op.drop_column('mcp_server', 'tool_prefix', schema='config')
    op.drop_table('session', schema='auth')

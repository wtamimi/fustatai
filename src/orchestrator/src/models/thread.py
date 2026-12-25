from sqlalchemy import Column, DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.sql import func
from src.models.base import Base


class Thread(Base):
    """A conversation. Its messages and state live in the LangGraph Postgres checkpointer."""
    __tablename__ = 'thread'
    __table_args__ = {'schema': 'runtime'}

    thread_id = Column(String(64), primary_key=True)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('auth.user.id', ondelete='CASCADE'), nullable=False, index=True)
    assistant_id = Column(String(64), index=True)
    title = Column(String(255))
    status = Column(String(20), nullable=False, default='idle', server_default='idle')
    metadata_ = Column('metadata', JSONB, nullable=False, default=dict, server_default='{}')
    # The run that is writing to this conversation, and until when that holds unless the run renews it
    run_id = Column(String(36))
    busy_until = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())

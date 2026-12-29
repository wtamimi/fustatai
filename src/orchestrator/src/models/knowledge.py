from pgvector.sqlalchemy import Vector
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship
from uuid6 import uuid7
from src.models.base import Base, OwnedModel

# What happens to a document. While one that was ready is read again, agents still find what it held before.
WAITING, READING, READY, FAILED = "waiting", "reading", "ready", "failed"


class KnowledgeBase(OwnedModel):
    """Documents that agents can search. Its embedding model is fixed once it holds one."""
    __tablename__ = 'knowledge_base'
    __table_args__ = (
        UniqueConstraint('owner_id', 'name', name='uq_knowledge_base_owner_name'),
        {'schema': 'agents'},
    )

    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=False, default='')
    # A connection of the kind "embedding"
    api_key_id = Column(ForeignKey('config.api_key.id', ondelete='RESTRICT'), nullable=False)
    # How many numbers its model makes of a passage. Known once the first document is read.
    vector_size = Column(Integer)

    api_key = relationship("ApiKey")


class KnowledgeDocument(OwnedModel):
    """A file or web page. Only its text is kept."""
    __tablename__ = 'knowledge_document'
    __table_args__ = {'schema': 'agents'}

    knowledge_base_id = Column(ForeignKey('agents.knowledge_base.id', ondelete='CASCADE'), nullable=False, index=True)
    name = Column(String(255), nullable=False)  # of the file, or the title of the page
    kind = Column(String(10), nullable=False)  # pdf, docx, md, txt or web
    url = Column(Text)
    size = Column(Integer, nullable=False, default=0, server_default='0')  # bytes
    status = Column(String(10), nullable=False, default=WAITING, server_default=WAITING)
    progress = Column(Integer, nullable=False, default=0, server_default='0')  # percent, while it is read
    error = Column(Text)
    # Each time it is read, its passages get the id of that reading. Searches only see the one named here.
    reading_id = Column(UUID(as_uuid=True))
    passages = Column(Integer, nullable=False, default=0, server_default='0')
    read_at = Column(DateTime(timezone=True))
    text_hash = Column(String(64))
    # The text that still has to be read, [[page or null, text], ...]. Emptied once its passages are saved.
    unread = Column(JSONB)


class KnowledgeChunk(Base):
    """A passage with its vector. LangChain's PGVectorStore writes and searches this table: see core/knowledge.py."""
    __tablename__ = 'knowledge_chunk'
    __table_args__ = {'schema': 'agents'}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid7)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('auth.user.id', ondelete='CASCADE'), nullable=False, index=True)
    knowledge_base_id = Column(ForeignKey('agents.knowledge_base.id', ondelete='CASCADE'), nullable=False, index=True)
    document_id = Column(ForeignKey('agents.knowledge_document.id', ondelete='CASCADE'), nullable=False, index=True)
    reading_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    page = Column(Integer)
    position = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    # Without a size, because each embedding model has its own. So a search always has to stay inside one knowledge base.
    embedding = Column(Vector(), nullable=False)


class AgentKnowledgeBase(Base):
    __tablename__ = 'agent_knowledge_base'
    __table_args__ = {'schema': 'agents'}

    agent_id = Column(ForeignKey('agents.agent.id', ondelete='CASCADE'), primary_key=True)
    knowledge_base_id = Column(ForeignKey('agents.knowledge_base.id', ondelete='CASCADE'), primary_key=True)

    knowledge_base = relationship("KnowledgeBase")

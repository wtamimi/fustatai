from sqlalchemy import Column, String, UniqueConstraint
from src.core.encryption import EncryptedText
from src.models.base import OwnedModel

CHAT, EMBEDDING = "chat", "embedding"


class ApiKey(OwnedModel):
    """A model connection: provider, model, secret key and optional base URL."""
    __tablename__ = 'api_key'
    __table_args__ = (
        UniqueConstraint('owner_id', 'name', name='uq_api_key_owner_name'),
        {'schema': 'config'},
    )

    name = Column(String(100), nullable=False)
    # chat: agents run on it; embedding: it reads documents for knowledge bases
    kind = Column(String(20), nullable=False, default=CHAT, server_default=CHAT)
    provider_name = Column(String(100), nullable=False)
    model_name = Column(String(100), nullable=False)
    base_url = Column(String(255), nullable=True)
    secret_key = Column(EncryptedText, nullable=False)

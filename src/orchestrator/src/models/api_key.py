from sqlalchemy import Column, String, UniqueConstraint
from src.core.encryption import EncryptedText
from src.models.base import OwnedModel


class ApiKey(OwnedModel):
    """An LLM connection: provider, model, secret key and optional base URL."""
    __tablename__ = 'api_key'
    __table_args__ = (
        UniqueConstraint('owner_id', 'name', name='uq_api_key_owner_name'),
        {'schema': 'config'},
    )

    name = Column(String(100), nullable=False)
    provider_name = Column(String(100), nullable=False)
    model_name = Column(String(100), nullable=False)
    base_url = Column(String(255), nullable=True)
    secret_key = Column(EncryptedText, nullable=False)

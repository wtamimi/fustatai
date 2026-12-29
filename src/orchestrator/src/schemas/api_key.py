from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field, model_validator
from src.core.encryption import Lost
from src.schemas.common import OrmModel

Kind = Literal["chat", "embedding"]
SUPPORTED_PROVIDERS = ["openai", "anthropic", "google", "gemini", "groq", "ollama", "practice"]


def needs_key(provider: str) -> bool:
    """Ollama may have a key, for its cloud, but works without one."""
    return not provider.strip().lower().startswith(("ollama", "practice"))


class ApiKeyBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    provider_name: str
    model_name: str
    base_url: str | None = None


class ApiKeyCreate(ApiKeyBase):
    secret_key: str = ""
    # chat: agents run on it; embedding: it reads documents for knowledge bases. It never changes afterwards.
    kind: Kind = "chat"


class ApiKeyUpdate(ApiKeyBase):
    # Leave empty to keep the stored secret. It is needed again when the provider or the address changes.
    secret_key: str | None = None


class ApiKey(ApiKeyBase, OrmModel):
    """Never carries the key itself, only whether there is one."""
    id: UUID
    kind: Kind = "chat"
    # lost: there is one, but it can't be read any more and has to be entered again
    key_state: Literal["saved", "none", "lost"]

    @model_validator(mode="before")
    @classmethod
    def _without_key(cls, row):
        if isinstance(row, (dict, cls)):
            return row
        fields = {name: getattr(row, name) for name in ("id", "kind", "name", "provider_name", "model_name", "base_url")}
        return fields | {"key_state": "lost" if isinstance(row.secret_key, Lost) else "saved" if row.secret_key else "none"}

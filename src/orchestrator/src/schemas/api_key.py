from uuid import UUID
from pydantic import BaseModel, Field, model_validator
from src.schemas.common import OrmModel

SUPPORTED_PROVIDERS = ["openai", "anthropic", "google", "gemini", "groq", "ollama"]


def needs_key(provider: str) -> bool:
    return not provider.strip().lower().startswith("ollama")


def mask_secret(secret: str | None) -> str:
    if not secret:
        return ""
    if len(secret) <= 8:
        return "••••"
    return f"{secret[:3]}••••{secret[-4:]}"


class ApiKeyBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    provider_name: str
    model_name: str
    base_url: str | None = None


class ApiKeyCreate(ApiKeyBase):
    secret_key: str = ""


class ApiKeyUpdate(ApiKeyBase):
    # Leave empty to keep the stored secret. It is needed again when the provider or the address changes.
    secret_key: str | None = None


class ApiKey(ApiKeyBase, OrmModel):
    """Never carries the secret itself, only a masked hint."""
    id: UUID
    secret_key_hint: str = ""

    @model_validator(mode="before")
    @classmethod
    def _mask(cls, data):
        if not isinstance(data, dict):
            data = {
                "id": data.id,
                "name": data.name,
                "provider_name": data.provider_name,
                "model_name": data.model_name,
                "base_url": data.base_url,
                "secret_key_hint": mask_secret(getattr(data, "secret_key", "")),
            }
        else:
            data = {k: v for k, v in data.items() if k != "secret_key"} | {
                "secret_key_hint": data.get("secret_key_hint") or mask_secret(data.get("secret_key"))
            }
        return data

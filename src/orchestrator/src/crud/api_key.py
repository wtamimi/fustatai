from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.crud.common import library_changed
from src.models.api_key import ApiKey
from src.orchestrator.core.llm_provider import ENDPOINTS, PROVIDER_ALIASES
from src.schemas.api_key import ApiKeyCreate, ApiKeyUpdate, needs_key


async def get_api_keys(db: AsyncSession, owner_id: UUID):
    result = await db.execute(select(ApiKey).where(ApiKey.owner_id == owner_id).order_by(ApiKey.name))
    return result.scalars().all()


async def get_api_key(db: AsyncSession, key_id: UUID, owner_id: UUID):
    result = await db.execute(select(ApiKey).where(ApiKey.id == key_id, ApiKey.owner_id == owner_id))
    return result.scalar_one_or_none()


class KeyNeeded(ValueError):
    """There is no key for this provider, or the saved one was entered for another provider or address and isn't sent to the new one."""


async def create_api_key(db: AsyncSession, api_key: ApiKeyCreate, owner_id: UUID, actor: str):
    if needs_key(api_key.provider_name) and not api_key.secret_key.strip():
        raise KeyNeeded("Enter the API key: this provider needs one.")
    db_obj = ApiKey(**api_key.model_dump(), owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


def _target(provider: str, base_url: str | None) -> tuple[str, str]:
    """Where a key is sent. Older rows spell providers differently, e.g. "OpenAI" or "gemini"."""
    provider = provider.strip().lower()
    provider = PROVIDER_ALIASES.get(provider, provider)
    return provider, (base_url or "").strip() or ENDPOINTS.get(provider, "")


async def update_api_key(db: AsyncSession, key_id: UUID, api_key: ApiKeyUpdate, owner_id: UUID, actor: str):
    # Locked, so that nobody changes the address between the check below and the save.
    db_obj = await db.scalar(select(ApiKey).where(ApiKey.id == key_id, ApiKey.owner_id == owner_id).with_for_update())
    if not db_obj:
        return None
    data = api_key.model_dump()
    if not data.get("secret_key"):
        if _target(data["provider_name"], data["base_url"]) == _target(db_obj.provider_name, db_obj.base_url):
            data.pop("secret_key")  # keep the stored secret
        elif needs_key(data["provider_name"]):
            raise KeyNeeded("Enter the API key again: the provider or the endpoint changed.")
        else:
            data["secret_key"] = ""
    for field, value in data.items():
        setattr(db_obj, field, value)
    db_obj.modified_by = actor
    await library_changed(db, owner_id)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def delete_api_key(db: AsyncSession, key_id: UUID, owner_id: UUID):
    db_obj = await get_api_key(db, key_id, owner_id)
    if not db_obj:
        return None
    await db.delete(db_obj)
    await library_changed(db, owner_id)
    await db.commit()
    return db_obj

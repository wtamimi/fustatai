from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.api_key import ApiKey
from src.schemas.api_key import ApiKeyCreate, ApiKeyUpdate


async def get_api_keys(db: AsyncSession, owner_id: UUID):
    result = await db.execute(select(ApiKey).where(ApiKey.owner_id == owner_id).order_by(ApiKey.name))
    return result.scalars().all()


async def get_api_key(db: AsyncSession, key_id: UUID, owner_id: UUID):
    result = await db.execute(select(ApiKey).where(ApiKey.id == key_id, ApiKey.owner_id == owner_id))
    return result.scalar_one_or_none()


async def create_api_key(db: AsyncSession, api_key: ApiKeyCreate, owner_id: UUID, actor: str):
    db_obj = ApiKey(**api_key.model_dump(), owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def update_api_key(db: AsyncSession, key_id: UUID, api_key: ApiKeyUpdate, owner_id: UUID, actor: str):
    db_obj = await get_api_key(db, key_id, owner_id)
    if not db_obj:
        return None
    data = api_key.model_dump()
    if not data.get("secret_key"):
        data.pop("secret_key", None)  # keep the stored secret
    for field, value in data.items():
        setattr(db_obj, field, value)
    db_obj.modified_by = actor
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def delete_api_key(db: AsyncSession, key_id: UUID, owner_id: UUID):
    db_obj = await get_api_key(db, key_id, owner_id)
    if not db_obj:
        return None
    await db.delete(db_obj)
    await db.commit()
    return db_obj

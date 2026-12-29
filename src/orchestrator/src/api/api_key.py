import logging
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser, actor
from src.core.database import get_db
from src.crud.api_key import (
    KeyNeeded, ModelInUse, NoEmbeddings, create_api_key, delete_api_key, get_api_key, get_api_keys, update_api_key,
)
from src.models.user import User
from src.schemas.api_key import SUPPORTED_PROVIDERS, ApiKey, ApiKeyCreate, ApiKeyUpdate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api-keys", tags=["API Keys"])


@router.get("/", response_model=list[ApiKey])
async def list_api_keys(db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await get_api_keys(db, user.id)


@router.get("/providers", response_model=list[str])
async def list_providers():
    return SUPPORTED_PROVIDERS


@router.get("/{key_id}", response_model=ApiKey)
async def read_api_key(key_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    key = await get_api_key(db, key_id, user.id)
    if not key:
        raise HTTPException(status_code=404, detail="API Key not found")
    return key


@router.post("/", response_model=ApiKey)
async def create(key: ApiKeyCreate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        created = await create_api_key(db, key, user.id, actor(user))
    except (KeyNeeded, NoEmbeddings) as error:
        raise HTTPException(status_code=400, detail=str(error))
    except IntegrityError:
        raise HTTPException(status_code=409, detail="You already have a model connection with that name")
    logger.info("%s created model %r (%s)", user.username, created.name, created.id)
    return created


@router.put("/{key_id}", response_model=ApiKey)
async def update(key_id: UUID, key: ApiKeyUpdate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        updated = await update_api_key(db, key_id, key, user.id, actor(user))
    except (KeyNeeded, NoEmbeddings) as error:
        raise HTTPException(status_code=400, detail=str(error))
    except ModelInUse as error:
        raise HTTPException(status_code=409, detail=str(error))
    except IntegrityError:
        raise HTTPException(status_code=409, detail="You already have a model connection with that name")
    if not updated:
        raise HTTPException(status_code=404, detail="API Key not found")
    logger.info("%s changed model %r (%s)", user.username, updated.name, key_id)
    return updated


@router.delete("/{key_id}", response_model=ApiKey)
async def delete(key_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        deleted = await delete_api_key(db, key_id, user.id)
    except IntegrityError:
        raise HTTPException(status_code=409, detail="An agent, team or knowledge base still runs on this model. Give it another one first.")
    if not deleted:
        raise HTTPException(status_code=404, detail="API Key not found")
    logger.info("%s deleted model %r (%s)", user.username, deleted.name, key_id)
    return deleted

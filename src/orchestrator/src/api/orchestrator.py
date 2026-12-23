from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser, actor, bad_request
from src.core.database import get_db
from src.crud.common import OwnershipError
from src.crud.orchestrator import create_orchestrator, delete_orchestrator, get_all_orchestrators, get_orchestrator, update_orchestrator
from src.models.user import User
from src.orchestrator.runtime_service import invalidate_owner
from src.schemas.orchestrator import OrchestratorCreate, OrchestratorResponse, OrchestratorUpdate

router = APIRouter(prefix="/orchestrators", tags=["Agents"])


@router.post("/", response_model=OrchestratorResponse)
async def create_new_orchestrator(body: OrchestratorCreate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        return await create_orchestrator(db, body.model_dump(), user.id, actor(user))
    except OwnershipError as error:
        raise bad_request(error)


@router.get("/", response_model=list[OrchestratorResponse])
async def read_all_orchestrators(db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await get_all_orchestrators(db, user.id)


@router.get("/{orchestrator_id}", response_model=OrchestratorResponse)
async def read_orchestrator(orchestrator_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    orch = await get_orchestrator(db, orchestrator_id, user.id)
    if not orch:
        raise HTTPException(status_code=404, detail="Orchestrator not found")
    return orch


@router.put("/{orchestrator_id}", response_model=OrchestratorResponse)
async def update_existing_orchestrator(orchestrator_id: UUID, body: OrchestratorUpdate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        updated = await update_orchestrator(db, orchestrator_id, body.model_dump(), user.id, actor(user))
    except OwnershipError as error:
        raise bad_request(error)
    if not updated:
        raise HTTPException(status_code=404, detail="Orchestrator not found")
    invalidate_owner(user.id)
    return updated


@router.delete("/{orchestrator_id}")
async def delete_existing_orchestrator(orchestrator_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    if not await delete_orchestrator(db, orchestrator_id, user.id):
        raise HTTPException(status_code=404, detail="Orchestrator not found")
    invalidate_owner(user.id)
    return {"message": "Orchestrator deleted successfully"}

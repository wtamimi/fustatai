from uuid import UUID
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from src.crud.agent import agent_load_options
from src.crud.common import ensure_owned, library_changed
from src.models.agent import Agent
from src.models.api_key import CHAT, ApiKey
from src.models.orchestrator import Orchestrator, OrchestratorSubAgent
from src.models.skill import OrchestratorSkill, Skill


def orchestrator_load_options():
    return [
        selectinload(Orchestrator.api_key),
        selectinload(Orchestrator.skills).selectinload(OrchestratorSkill.skill),
        selectinload(Orchestrator.agent_associations)
        .selectinload(OrchestratorSubAgent.agent)
        .options(*agent_load_options()),
    ]


async def _validate_links(db: AsyncSession, data: dict, owner_id: UUID):
    await ensure_owned(db, ApiKey, [data.get("api_key_id")], owner_id, "LLM connection", ApiKey.kind == CHAT)
    await ensure_owned(db, Agent, [a["agent_id"] for a in data.get("agents", [])], owner_id, "agent")
    await ensure_owned(db, Skill, [s["skill_id"] for s in data.get("skills", [])], owner_id, "skill")


def _links(orchestrator_id: UUID, data: dict) -> list:
    links = [OrchestratorSubAgent(orchestrator_id=orchestrator_id, agent_id=a["agent_id"]) for a in data.get("agents", [])]
    links += [OrchestratorSkill(orchestrator_id=orchestrator_id, skill_id=s["skill_id"]) for s in data.get("skills", [])]
    return links


def _columns(data: dict) -> dict:
    return {k: v for k, v in data.items() if k not in ("agents", "skills")}


async def create_orchestrator(db: AsyncSession, data: dict, owner_id: UUID, actor: str):
    await _validate_links(db, data, owner_id)
    db_orch = Orchestrator(**_columns(data), owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(db_orch)
    await db.flush()
    db.add_all(_links(db_orch.id, data))
    await db.commit()
    return await get_orchestrator(db, db_orch.id, owner_id)


async def get_orchestrator(db: AsyncSession, orchestrator_id: UUID | str, owner_id: UUID):
    result = await db.execute(
        select(Orchestrator)
        .options(*orchestrator_load_options())
        .where(Orchestrator.id == UUID(str(orchestrator_id)), Orchestrator.owner_id == owner_id)
    )
    return result.scalar_one_or_none()


async def get_all_orchestrators(db: AsyncSession, owner_id: UUID):
    result = await db.execute(
        select(Orchestrator)
        .options(*orchestrator_load_options())
        .where(Orchestrator.owner_id == owner_id)
        .order_by(Orchestrator.modified_at.desc())
    )
    return result.scalars().all()


async def update_orchestrator(db: AsyncSession, orchestrator_id: UUID | str, data: dict, owner_id: UUID, actor: str):
    orch_uuid = UUID(str(orchestrator_id))
    db_orch = await db.scalar(select(Orchestrator).where(Orchestrator.id == orch_uuid, Orchestrator.owner_id == owner_id))
    if not db_orch:
        return None
    await _validate_links(db, data, owner_id)
    for field, value in _columns(data).items():
        setattr(db_orch, field, value)
    db_orch.modified_by = actor
    await db.execute(delete(OrchestratorSubAgent).where(OrchestratorSubAgent.orchestrator_id == orch_uuid))
    await db.execute(delete(OrchestratorSkill).where(OrchestratorSkill.orchestrator_id == orch_uuid))
    await db.flush()
    db.add_all(_links(orch_uuid, data))
    await library_changed(db, owner_id)
    await db.commit()
    db.expunge_all()
    return await get_orchestrator(db, orch_uuid, owner_id)


async def delete_orchestrator(db: AsyncSession, orchestrator_id: UUID | str, owner_id: UUID) -> bool:
    db_orch = await db.scalar(
        select(Orchestrator).where(Orchestrator.id == UUID(str(orchestrator_id)), Orchestrator.owner_id == owner_id)
    )
    if not db_orch:
        return False
    await db.delete(db_orch)
    await library_changed(db, owner_id)
    await db.commit()
    return True

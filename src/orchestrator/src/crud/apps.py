from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.agent import Agent
from src.models.orchestrator import Orchestrator, OrchestratorSubAgent


async def get_orchestrator_apps(db: AsyncSession, owner_id: UUID):
    result = await db.execute(
        select(Orchestrator.id, Orchestrator.name, Orchestrator.description, Orchestrator.app_type, Orchestrator.icon)
        .where(Orchestrator.publish_as_app.is_(True), Orchestrator.owner_id == owner_id)
        .order_by(Orchestrator.name)
    )
    return result.all()


async def get_orchestrator_agent_icons(db: AsyncSession, orchestrator_ids: list[UUID]) -> dict[UUID, list[str]]:
    result = await db.execute(
        select(OrchestratorSubAgent.orchestrator_id, Agent.icon)
        .join(Agent, Agent.id == OrchestratorSubAgent.agent_id)
        .where(OrchestratorSubAgent.orchestrator_id.in_(orchestrator_ids))
        .order_by(Agent.name)
    )
    members: dict[UUID, list[str]] = {}
    for orchestrator_id, icon in result:
        members.setdefault(orchestrator_id, []).append(icon)
    return members


async def get_agent_apps(db: AsyncSession, owner_id: UUID):
    result = await db.execute(
        select(Agent.id, Agent.name, Agent.description, Agent.app_type, Agent.agent_type, Agent.icon)
        .where(Agent.publish_as_app.is_(True), Agent.owner_id == owner_id)
        .order_by(Agent.name)
    )
    return result.all()

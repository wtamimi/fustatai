from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.agent import Agent
from src.models.orchestrator import Orchestrator


async def get_orchestrator_apps(db: AsyncSession, owner_id: UUID):
    result = await db.execute(
        select(Orchestrator.id, Orchestrator.name, Orchestrator.description, Orchestrator.app_type)
        .where(Orchestrator.publish_as_app.is_(True), Orchestrator.owner_id == owner_id)
        .order_by(Orchestrator.name)
    )
    return result.all()


async def get_agent_apps(db: AsyncSession, owner_id: UUID):
    result = await db.execute(
        select(Agent.id, Agent.name, Agent.description, Agent.app_type, Agent.agent_type)
        .where(Agent.publish_as_app.is_(True), Agent.owner_id == owner_id)
        .order_by(Agent.name)
    )
    return result.all()

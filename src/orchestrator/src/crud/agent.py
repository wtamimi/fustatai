from uuid import UUID
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from src.core.icons import pick_icon
from src.crud.common import OwnershipError, ensure_owned, join_names, library_changed
from src.models.agent import AGENT_TYPE_DEEP, Agent, AgentMcpServer, AgentSubAgent
from src.models.api_key import CHAT, ApiKey
from src.models.knowledge import AgentKnowledgeBase, KnowledgeBase
from src.models.mcp_server import McpServer
from src.models.orchestrator import Orchestrator, OrchestratorSubAgent
from src.models.skill import AgentSkill, Skill


def agent_load_options(depth: int = 1):
    """Eager-load everything the API and the runtime read from an agent."""
    options = [
        selectinload(Agent.api_key),
        selectinload(Agent.mcp_servers).selectinload(AgentMcpServer.mcp_server),
        selectinload(Agent.skills).selectinload(AgentSkill.skill),
        selectinload(Agent.knowledge_bases).selectinload(AgentKnowledgeBase.knowledge_base).selectinload(KnowledgeBase.api_key),
    ]
    sub = selectinload(Agent.sub_agents).selectinload(AgentSubAgent.sub_agent)
    if depth > 0:
        options.append(sub.options(*agent_load_options(depth - 1)))
    else:
        options.append(sub)
    return options


async def _validate_links(db: AsyncSession, data: dict, owner_id: UUID, agent_id: UUID | None = None):
    await ensure_owned(db, ApiKey, [data.get("api_key_id")], owner_id, "LLM connection", ApiKey.kind == CHAT)
    await ensure_owned(db, McpServer, [m["mcp_server_id"] for m in data.get("mcp_servers", [])], owner_id, "MCP server")
    await ensure_owned(db, Skill, [s["skill_id"] for s in data.get("skills", [])], owner_id, "skill")
    await ensure_owned(db, KnowledgeBase, [k["knowledge_base_id"] for k in data.get("knowledge_bases", [])], owner_id, "knowledge base")
    sub_ids = [s["sub_agent_id"] for s in data.get("sub_agents", [])]
    await ensure_owned(db, Agent, sub_ids, owner_id, "sub-agent")
    if agent_id is not None and agent_id in {UUID(str(s)) for s in sub_ids}:
        raise OwnershipError("An agent can't be its own sub-agent")
    if sub_ids:
        # Sub-agents run inside the deep agent's task tool, so they must be standard agents.
        result = await db.execute(select(Agent.name).where(Agent.id.in_(sub_ids), Agent.agent_type == AGENT_TYPE_DEEP))
        nested = result.scalars().all()
        if nested:
            raise OwnershipError(f"Deep agents can't be used as sub-agents: {', '.join(nested)}")


def _set_links(agent_id: UUID, data: dict) -> list:
    links = []
    links += [AgentMcpServer(agent_id=agent_id, mcp_server_id=m["mcp_server_id"]) for m in data.get("mcp_servers", [])]
    links += [AgentSkill(agent_id=agent_id, skill_id=s["skill_id"]) for s in data.get("skills", [])]
    links += [AgentKnowledgeBase(agent_id=agent_id, knowledge_base_id=k["knowledge_base_id"]) for k in data.get("knowledge_bases", [])]
    if data.get("agent_type") == AGENT_TYPE_DEEP:
        links += [AgentSubAgent(agent_id=agent_id, sub_agent_id=s["sub_agent_id"]) for s in data.get("sub_agents", [])]
    return links


def _columns(data: dict) -> dict:
    return {k: v for k, v in data.items() if k not in ("mcp_servers", "skills", "knowledge_bases", "sub_agents")}


async def create_agent(db: AsyncSession, data: dict, owner_id: UUID, actor: str):
    await _validate_links(db, data, owner_id)
    if not data.get("icon"):
        used = await db.scalars(select(Agent.icon).where(Agent.owner_id == owner_id))
        data = {**data, "icon": pick_icon(used)}
    db_agent = Agent(**_columns(data), owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(db_agent)
    await db.flush()
    db.add_all(_set_links(db_agent.id, data))
    await db.commit()
    return await get_agent(db, db_agent.id, owner_id)


async def get_agent(db: AsyncSession, agent_id: UUID | str, owner_id: UUID):
    result = await db.execute(
        select(Agent).options(*agent_load_options()).where(Agent.id == UUID(str(agent_id)), Agent.owner_id == owner_id)
    )
    return result.scalar_one_or_none()


async def get_all_agents(db: AsyncSession, owner_id: UUID):
    result = await db.execute(
        select(Agent).options(*agent_load_options(0)).where(Agent.owner_id == owner_id).order_by(Agent.modified_at.desc())
    )
    return result.scalars().all()


async def update_agent(db: AsyncSession, agent_id: UUID | str, data: dict, owner_id: UUID, actor: str):
    agent_uuid = UUID(str(agent_id))
    db_agent = await db.scalar(select(Agent).where(Agent.id == agent_uuid, Agent.owner_id == owner_id))
    if not db_agent:
        return None
    await _validate_links(db, data, owner_id, agent_uuid)
    if not data.get("icon"):
        data = {k: v for k, v in data.items() if k != "icon"}
    for field, value in _columns(data).items():
        setattr(db_agent, field, value)
    db_agent.modified_by = actor
    for model in (AgentMcpServer, AgentSkill, AgentKnowledgeBase, AgentSubAgent):
        await db.execute(delete(model).where(model.agent_id == agent_uuid))
    await db.flush()
    db.add_all(_set_links(agent_uuid, data))
    await library_changed(db, owner_id)
    await db.commit()
    db.expunge_all()
    return await get_agent(db, agent_uuid, owner_id)


class AgentInUse(ValueError):
    """Teams and deep agents keep their agents, so one of theirs isn't deleted."""


async def _users_of(db: AsyncSession, agent_id: UUID) -> list[str]:
    teams = await db.scalars(
        select(Orchestrator.name).join(OrchestratorSubAgent, OrchestratorSubAgent.orchestrator_id == Orchestrator.id)
        .where(OrchestratorSubAgent.agent_id == agent_id).order_by(Orchestrator.name)
    )
    deep_agents = await db.scalars(
        select(Agent.name).join(AgentSubAgent, AgentSubAgent.agent_id == Agent.id)
        .where(AgentSubAgent.sub_agent_id == agent_id).order_by(Agent.name)
    )
    return [f"the team {name}" for name in teams] + [f"the deep agent {name}" for name in deep_agents]


async def delete_agent(db: AsyncSession, agent_id: UUID | str, owner_id: UUID) -> bool:
    db_agent = await db.scalar(select(Agent).where(Agent.id == UUID(str(agent_id)), Agent.owner_id == owner_id))
    if not db_agent:
        return False
    if used_by := await _users_of(db, db_agent.id):
        raise AgentInUse(f"{db_agent.name} is still used by {join_names(used_by)}. Take it off there first.")
    await db.delete(db_agent)
    await library_changed(db, owner_id)
    await db.commit()
    return True

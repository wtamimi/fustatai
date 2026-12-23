"""Builds the LangGraph graph behind an assistant id and caches it per user.

The cache is cleared for a user whenever they change an agent, orchestrator, skill, MCP server
or LLM connection, so edits take effect on the next message without a restart.
"""
import logging
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from src.crud.agent import get_agent as get_db_agent
from src.crud.orchestrator import get_orchestrator as get_db_orchestrator
from src.models.agent import AGENT_TYPE_DEEP
from src.orchestrator.llm_agents.deep_agent import get_deep_agent
from src.orchestrator.llm_agents.main_agent import get_main_agent
from src.orchestrator.llm_agents.sub_agent import get_sub_agent

logger = logging.getLogger(__name__)

# {(owner_id, assistant_id): compiled graph}
graph_store: dict[tuple[str, str], object] = {}


class AssistantNotFound(LookupError):
    pass


def invalidate_owner(owner_id: UUID | str) -> None:
    owner = str(owner_id)
    for key in [k for k in graph_store if k[0] == owner]:
        graph_store.pop(key, None)


def _parse_id(assistant_id: str) -> UUID:
    try:
        return UUID(str(assistant_id))
    except ValueError:
        raise AssistantNotFound(assistant_id)


async def get_agent(db: AsyncSession, assistant_id: str, owner_id: UUID, checkpointer):
    """Return the compiled graph for an orchestrator or agent that belongs to owner_id."""
    key = (str(owner_id), str(assistant_id))
    if key in graph_store:
        return graph_store[key]

    entity_id = _parse_id(assistant_id)
    orchestrator = await get_db_orchestrator(db, entity_id, owner_id)
    if orchestrator:
        graph = await get_main_agent(orchestrator, checkpointer)
    else:
        agent = await get_db_agent(db, entity_id, owner_id)
        if not agent:
            raise AssistantNotFound(assistant_id)
        if agent.agent_type == AGENT_TYPE_DEEP:
            graph = await get_deep_agent(agent, checkpointer)
        else:
            graph = await get_sub_agent(agent, checkpointer)

    graph_store[key] = graph
    logger.info("Built graph for assistant %s", assistant_id)
    return graph


async def assistant_exists(db: AsyncSession, assistant_id: str, owner_id: UUID) -> bool:
    try:
        entity_id = _parse_id(assistant_id)
    except AssistantNotFound:
        return False
    if await get_db_orchestrator(db, entity_id, owner_id):
        return True
    return await get_db_agent(db, entity_id, owner_id) is not None

"""Builds the LangGraph graph behind an assistant id and keeps it for the next message.

A graph is kept together with the version of its owner's library (agents, teams, skills, tools and
models) that it was built from. Every change raises that version, so an edit takes effect on the next
message: also when it lands while a graph is being built, and in every process of the service.
"""
import logging
from collections import OrderedDict
from uuid import UUID

from sqlalchemy import exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import async_session
from src.crud.agent import get_agent as get_db_agent
from src.crud.orchestrator import get_orchestrator as get_db_orchestrator
from src.models.agent import AGENT_TYPE_DEEP, Agent
from src.models.orchestrator import Orchestrator
from src.models.user import User
from src.orchestrator.llm_agents.deep_agent import get_deep_agent
from src.orchestrator.llm_agents.main_agent import get_main_agent
from src.orchestrator.llm_agents.sub_agent import get_sub_agent

logger = logging.getLogger(__name__)

MAX_GRAPHS = 200
# {(owner id, assistant id, whether its tools are connected): (library version, compiled graph)}, oldest use first
graph_store: OrderedDict[tuple[str, str, bool], tuple[int, object]] = OrderedDict()


class AssistantNotFound(LookupError):
    pass


def _parse_id(assistant_id: str) -> UUID:
    try:
        return UUID(str(assistant_id))
    except ValueError:
        raise AssistantNotFound(assistant_id)


def _find(key: tuple[str, str, bool], version: int):
    kept = graph_store.get(key)
    if kept is None or kept[0] != version:
        return None
    graph_store.move_to_end(key)
    return kept[1]


def _keep(key: tuple[str, str, bool], version: int, graph) -> None:
    kept = graph_store.get(key)
    if kept is not None and kept[0] > version:
        return  # a newer one was finished first
    graph_store[key] = (version, graph)
    graph_store.move_to_end(key)
    while len(graph_store) > MAX_GRAPHS:
        graph_store.popitem(last=False)


async def get_agent(assistant_id: str, owner_id: UUID, checkpointer, for_reading: bool = False):
    """Return the compiled graph for an orchestrator or agent that belongs to owner_id.

    for_reading is for looking at a conversation: it doesn't contact the agent's tools, so an old chat
    still opens when one of them is down or turned off."""
    entity_id = _parse_id(assistant_id)
    async with async_session() as db:
        # The version comes first: a change after this line makes the graph below count as outdated.
        version = await db.scalar(select(User.library_version).where(User.id == owner_id))
        keys = [(str(owner_id), str(entity_id), connected) for connected in ((True, False) if for_reading else (True,))]
        for key in keys:
            if (graph := _find(key, version)) is not None:
                return graph
        orchestrator = await get_db_orchestrator(db, entity_id, owner_id)
        agent = None if orchestrator else await get_db_agent(db, entity_id, owner_id)
    # The session is closed: connecting to tools can take a while and needs no database.
    connect = not for_reading
    if orchestrator:
        graph = await get_main_agent(orchestrator, checkpointer, connect)
    elif not agent:
        raise AssistantNotFound(assistant_id)
    elif agent.agent_type == AGENT_TYPE_DEEP:
        graph = await get_deep_agent(agent, checkpointer, connect)
    else:
        graph = await get_sub_agent(agent, checkpointer, connect)

    _keep((str(owner_id), str(entity_id), connect), version, graph)
    logger.info("Built %r (%s)%s", (orchestrator or agent).name, entity_id, " to read a chat" if for_reading else "")
    return graph


async def assistant_exists(db: AsyncSession, assistant_id: str, owner_id: UUID) -> bool:
    try:
        entity_id = _parse_id(assistant_id)
    except AssistantNotFound:
        return False
    return bool(await db.scalar(select(or_(
        exists().where(Agent.id == entity_id, Agent.owner_id == owner_id),
        exists().where(Orchestrator.id == entity_id, Orchestrator.owner_id == owner_id),
    ))))

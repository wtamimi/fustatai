"""Finds tools with the same name when an agent is saved, so that nobody first hears of it in a chat.

Only the tool servers know the names, so this asks them. One that doesn't answer is left out: the same check
runs again when a chat starts, and needs every server then.
"""
import asyncio
import logging
from uuid import UUID

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.core.logs import error_kind
from src.crud.agent import get_agent
from src.models.agent import AGENT_TYPE_DEEP, Agent, AgentSubAgent
from src.models.mcp_server import McpServer
from src.orchestrator.core.documents import writes_documents
from src.orchestrator.core import mcp_service
from src.orchestrator.core.tool_names import built_in_tools, check_tool_names
from src.schemas.agent import AgentBase

logger = logging.getLogger(__name__)
WAIT_SECONDS = 10


def _tools_of(agent) -> tuple:
    """Everything that decides which tools an agent has. For a saved agent or one about to be saved."""
    servers, helpers = {m.mcp_server_id for m in agent.mcp_servers}, {s.sub_agent_id for s in agent.sub_agents}
    return agent.agent_type, bool(agent.skills), bool(agent.knowledge_bases), writes_documents(agent), servers, helpers


async def _names(server: McpServer) -> list[str] | None:
    try:
        async with asyncio.timeout(WAIT_SECONDS):
            return [tool.name for tool in await mcp_service.get_server_tools(server)]
    except Exception as error:
        logger.warning("Checked the agent without the tool names of %r (%s): %s", server.name, server.id, error_kind(error))
        return None


async def check_agent_tools(db: AsyncSession, body: AgentBase, owner_id: UUID, agent_id: UUID | None = None) -> None:
    """Raises ToolNameClash. Closes the session while it waits for the servers."""
    saved = await get_agent(db, agent_id, owner_id) if agent_id else None
    if saved and _tools_of(saved) == _tools_of(body):
        return
    server_ids = [m.mcp_server_id for m in body.mcp_servers]
    built_in = dict(built_in_tools(body))
    if agent_id and await db.scalar(select(exists().where(AgentSubAgent.sub_agent_id == agent_id))):
        built_in |= built_in_tools(body, is_helper=True)
    agents = [(body.name, built_in, server_ids)]
    if body.agent_type == AGENT_TYPE_DEEP:
        helpers = await db.scalars(select(Agent).options(selectinload(Agent.mcp_servers), selectinload(Agent.knowledge_bases)).where(
            Agent.id.in_([s.sub_agent_id for s in body.sub_agents]), Agent.owner_id == owner_id))
        agents += [(h.name, built_in_tools(h, is_helper=True), [m.mcp_server_id for m in h.mcp_servers]) for h in helpers]
    wanted = {server_id for _, _, ids in agents for server_id in ids}
    if not wanted:
        return
    servers = {s.id: s for s in await db.scalars(select(McpServer).where(McpServer.id.in_(wanted), McpServer.owner_id == owner_id))}
    await db.close()
    names = dict(zip(servers, await asyncio.gather(*(_names(server) for server in servers.values()))))
    for name, taken, ids in agents:
        check_tool_names(name, taken, [(servers[i].name, names[i]) for i in ids if names.get(i)])

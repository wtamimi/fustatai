"""MCP tools for agents, with human approval for servers in supervised mode."""
import logging
import time
from typing import Iterable, Mapping

from langchain_core.tools import tool
from langchain_mcp_adapters.client import MultiServerMCPClient

from src.core.config import settings
from src.core.encryption import Lost
from src.models.mcp_server import McpServer
from src.orchestrator.core.tool_names import check_tool_names
from src.orchestrator.helpers.hitl import add_human_in_the_loop

logger = logging.getLogger(__name__)

# The adapters call the HTTP transport "streamable_http"; accept the shorter spelling too.
TRANSPORT_ALIASES = {"http": "streamable_http", "streamable-http": "streamable_http"}
LOCAL_TOOLS_OFF = (
    "Tools that run a command on the server are turned off here. Use a tool at a web address, or ask whoever "
    "runs FustatAI to set ALLOW_LOCAL_TOOLS=true."
)


class LocalToolsOff(RuntimeError):
    def __init__(self, name: str | None = None):
        super().__init__(f"{name}: {LOCAL_TOOLS_OFF}" if name else LOCAL_TOOLS_OFF)


class SettingsLost(RuntimeError):
    pass


@tool("unavailable")
def _placeholder() -> str:
    """Stands in for an agent's tools when its graph is only used to read a conversation."""
    return "This tool is not available."


def server_connection(server: McpServer) -> dict:
    """How to reach a server. Every connection is made from this, so the check below covers all of them."""
    transport = TRANSPORT_ALIASES.get(server.transport or "stdio", server.transport or "stdio")
    if transport == "stdio" and not settings.allow_local_tools:
        raise LocalToolsOff(server.name)
    if isinstance(server.config_json, Lost):
        raise SettingsLost(f"The saved settings of {server.name} can't be read, because the key that encrypts them changed. "
                           "Open it under Tools and enter them again.")
    return {**(server.config_json or {}), "transport": transport}


async def get_server_tools(server: McpServer):
    prefix = server.tool_prefix
    client = MultiServerMCPClient({prefix or server.name: server_connection(server)}, tool_name_prefix=bool(prefix))
    started = time.monotonic()
    tools = await client.get_tools()
    logger.debug("Tool server %r (%s) has %d tools, and answered in %.1f s", server.name, server.id, len(tools), time.monotonic() - started)
    return tools


async def get_mcp_servers_tools(links: Iterable, agent_name: str, built_in: Mapping[str, str], connect: bool = True) -> list:
    """The tools behind an agent's AgentMcpServer rows. built_in are the names it has already, see tool_names.
    Approval requests name the agent. Without connect, no server is contacted: enough to read a conversation, not to run one."""
    if not connect:
        return [_placeholder] if links else []
    found = [(link.mcp_server, await get_server_tools(link.mcp_server)) for link in links]
    check_tool_names(agent_name, built_in, [(server.name, [tool.name for tool in tools]) for server, tools in found])
    return [
        add_human_in_the_loop(tool, agent_name=agent_name) if server.mode == "supervised" else tool
        for server, tools in found for tool in tools
    ]


async def get_mcp_server_tools_info(server: McpServer) -> list[dict]:
    tools = await get_server_tools(server)
    return [{"tool_name": tool.name, "tool_description": tool.description} for tool in tools]

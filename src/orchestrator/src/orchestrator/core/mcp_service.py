"""MCP tools for agents, with human approval for servers in supervised mode."""
from typing import Iterable

from langchain_core.tools import tool
from langchain_mcp_adapters.client import MultiServerMCPClient

from src.core.config import settings
from src.models.mcp_server import McpServer
from src.orchestrator.helpers.hitl import add_human_in_the_loop

# The adapters call the HTTP transport "streamable_http"; accept the shorter spelling too.
TRANSPORT_ALIASES = {"http": "streamable_http", "streamable-http": "streamable_http"}
LOCAL_TOOLS_OFF = (
    "Tools that run a command on the server are turned off here. Use a tool at a web address, or ask whoever "
    "runs FustatAI to set ALLOW_LOCAL_TOOLS=true."
)


class LocalToolsOff(RuntimeError):
    def __init__(self, name: str | None = None):
        super().__init__(f"{name}: {LOCAL_TOOLS_OFF}" if name else LOCAL_TOOLS_OFF)


@tool("unavailable")
def _placeholder() -> str:
    """Stands in for an agent's tools when its graph is only used to read a conversation."""
    return "This tool is not available."


def server_connection(server: McpServer) -> dict:
    """How to reach a server. Every connection is made from this, so the check below covers all of them."""
    transport = TRANSPORT_ALIASES.get(server.transport or "stdio", server.transport or "stdio")
    if transport == "stdio" and not settings.allow_local_tools:
        raise LocalToolsOff(server.name)
    return {**(server.config_json or {}), "transport": transport}


async def get_server_tools(server: McpServer):
    client = MultiServerMCPClient({server.name: server_connection(server)})
    return await client.get_tools()


async def get_mcp_servers_tools(links: Iterable, agent_name: str | None = None, connect: bool = True) -> list:
    """links are AgentMcpServer rows (with .mcp_server) or McpServer rows. Approval requests name the agent.
    Without connect, no server is contacted: enough to read a conversation, not to run one."""
    if not connect:
        return [_placeholder] if links else []
    tools = []
    for link in links:
        server = getattr(link, "mcp_server", link)
        for tool in await get_server_tools(server):
            tools.append(add_human_in_the_loop(tool, agent_name=agent_name) if server.mode == "supervised" else tool)
    return tools


async def get_mcp_server_tools_info(server: McpServer) -> list[dict]:
    tools = await get_server_tools(server)
    return [{"tool_name": tool.name, "tool_description": tool.description} for tool in tools]

"""MCP tools for agents, with human approval for servers in supervised mode."""
from typing import Iterable

from langchain_mcp_adapters.client import MultiServerMCPClient

from src.models.mcp_server import McpServer
from src.orchestrator.helpers.hitl import add_human_in_the_loop

# The adapters call the HTTP transport "streamable_http"; accept the shorter spelling too.
TRANSPORT_ALIASES = {"http": "streamable_http", "streamable-http": "streamable_http"}


def server_connection(server: McpServer) -> dict:
    transport = TRANSPORT_ALIASES.get(server.transport or "stdio", server.transport or "stdio")
    return {**(server.config_json or {}), "transport": transport}


async def get_server_tools(server: McpServer):
    client = MultiServerMCPClient({server.name: server_connection(server)})
    return await client.get_tools()


async def get_mcp_servers_tools(links: Iterable, agent_name: str | None = None) -> list:
    """links are AgentMcpServer rows (with .mcp_server) or McpServer rows. Approval requests name the agent."""
    tools = []
    for link in links:
        server = getattr(link, "mcp_server", link)
        for tool in await get_server_tools(server):
            tools.append(add_human_in_the_loop(tool, agent_name=agent_name) if server.mode == "supervised" else tool)
    return tools


async def get_mcp_server_tools_info(server: McpServer) -> list[dict]:
    tools = await get_server_tools(server)
    return [{"tool_name": tool.name, "tool_description": tool.description} for tool in tools]

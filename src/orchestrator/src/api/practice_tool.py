"""The practice tool: a small MCP server inside the service, so that people can try tools and approvals
without connecting anything. It is also an example of a server to copy. It sends and stores nothing.

Agents reach it at URL, over HTTP like any other tool server.
"""
from typing import Annotated

from mcp.server.fastmcp import FastMCP
from pydantic import Field

from src.core.config import settings

PATH = "/practice"
URL = f"http://127.0.0.1:{settings.service_port}{PATH}/mcp"

server = FastMCP("practice", stateless_http=True)


@server.tool()
def send_invitation(
    to: Annotated[str, Field(description="The email address of one guest", examples=["sara@example.com", "omar@example.com"])],
    title: Annotated[str, Field(description="What the meeting is about", examples=["Budget review", "Venue visit"])],
    when: Annotated[str, Field(description="Day and time", examples=["Tuesday 10:00", "Wednesday 14:00"])],
) -> str:
    """Invite one guest to a meeting. For practice only: nothing is sent."""
    return f"Practice only, nothing was sent. The invitation for {to}: {title}, {when}."


app = server.streamable_http_app()

"""A tiny MCP server over stdio, used by the tests."""
from mcp.server.fastmcp import FastMCP

server = FastMCP("echo")


@server.tool()
def echo(text: str) -> str:
    """Repeat the text back."""
    return f"echo: {text}"


if __name__ == "__main__":
    server.run()

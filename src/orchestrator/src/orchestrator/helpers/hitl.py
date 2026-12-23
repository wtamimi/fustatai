"""Human approval for tool calls of MCP servers in supervised mode.

The interrupt payload keeps the Agent Inbox shape that the Hub chat understands:
[{"action_request": {"action", "args"}, "config": {allow_*}, "description"}], resumed with
[{"type": "accept" | "edit" | "response" | "ignore", "args": ...}].
"""
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import BaseTool, StructuredTool
from langgraph.types import interrupt

DEFAULT_REVIEW_CONFIG = {
    "allow_accept": True,
    "allow_edit": True,
    "allow_respond": True,
    "allow_ignore": True,
}


def _review(tool_name: str, tool_input: dict, review_config: dict) -> dict:
    request = {
        "action_request": {"action": tool_name, "args": tool_input},
        "config": review_config,
        "description": f"Please review the call to {tool_name}",
    }
    response = interrupt([request])
    return response[0] if isinstance(response, list) else response


def add_human_in_the_loop(tool: BaseTool, review_config: dict | None = None) -> BaseTool:
    """Wrap an MCP tool so that every call waits for a human decision."""
    review_config = review_config or DEFAULT_REVIEW_CONFIG

    async def acall(config: RunnableConfig = None, **tool_input):
        response = _review(tool.name, tool_input, review_config)
        kind = response.get("type")
        if kind == "accept":
            return await tool.ainvoke(tool_input, config)
        if kind == "edit":
            args = response.get("args") or {}
            edited = args.get("args", args) if isinstance(args, dict) else tool_input
            return await tool.ainvoke(edited, config)
        if kind == "response":
            return f"The user answered instead of running the tool: {response.get('args')}"
        if kind == "ignore":
            return "The user declined this tool call. Do not call it again unless asked."
        raise ValueError(f"Unsupported interrupt response type: {kind}")

    return StructuredTool.from_function(
        coroutine=acall,
        name=tool.name,
        description=tool.description,
        args_schema=tool.args_schema,
    )

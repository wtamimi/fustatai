"""Human approval for tool calls of MCP servers in supervised mode.

The interrupt payload keeps the Agent Inbox shape that the Hub chat understands:
[{"action_request": {"action", "args"}, "config": {allow_*}, "description"}], resumed with
[{"type": "accept" | "edit" | "response" | "ignore", "args": ...}]. When several calls wait at
once, resume with {interrupt id: that list} instead, one entry per decision.

The decision is kept in the tool message's artifact, so the chat can show what a person decided and,
for an edit, what really ran.
"""
import logging

from langchain_core.runnables import RunnableConfig
from langchain_core.tools import BaseTool, StructuredTool
from langgraph.errors import GraphInterrupt
from langgraph.types import interrupt

logger = logging.getLogger(__name__)
ASKS_FIRST = "asks-first"  # tag of the wrapper, see run_log.py
DECISIONS = ("accept", "edit", "response", "ignore")
DEFAULT_REVIEW_CONFIG = {
    "allow_accept": True,
    "allow_edit": True,
    "allow_respond": True,
    "allow_ignore": True,
}


def _review(tool_name: str, tool_input: dict, review_config: dict, agent: str | None) -> dict:
    request = {
        "action_request": {"action": tool_name, "args": tool_input},
        "config": review_config,
        "description": f"Please review the call to {tool_name}",
        # Which agent asks; it differs from the one you chat with inside a team.
        "agent": agent,
    }
    try:
        response = interrupt([request])
    except GraphInterrupt:  # nobody answered yet: the run stops here, and starts here again with the answer
        logger.info("Tool %r waits for approval", tool_name)
        raise
    return response[0] if isinstance(response, list) else response


def add_human_in_the_loop(tool: BaseTool, review_config: dict | None = None, agent_name: str | None = None) -> BaseTool:
    """Wrap an MCP tool so that every call waits for a human decision."""
    review_config = review_config or DEFAULT_REVIEW_CONFIG

    async def acall(config: RunnableConfig = None, **tool_input):
        response = _review(tool.name, tool_input, review_config, agent_name)
        kind = response.get("type")
        if kind in DECISIONS:
            logger.info("Tool %r: the person chose %s", tool.name, kind)
        if kind == "accept":
            return await tool.ainvoke(tool_input, config), {"decision": "accept"}
        if kind == "edit":
            args = response.get("args") or {}
            edited = args.get("args", args) if isinstance(args, dict) else tool_input
            return await tool.ainvoke(edited, config), {"decision": "edit", "args": edited}
        if kind == "response":
            return f"The user answered instead of running the tool: {response.get('args')}", {"decision": "response"}
        if kind == "ignore":
            return "The user declined this tool call. Do not call it again unless asked.", {"decision": "ignore"}
        raise ValueError(f"Unsupported interrupt response type: {kind}")

    return StructuredTool.from_function(
        coroutine=acall,
        name=tool.name,
        description=tool.description,
        args_schema=tool.args_schema,
        response_format="content_and_artifact",
        tags=[ASKS_FIRST],
    )

"""How agents are called inside a graph.

A team's lead calls each agent as a tool, and model providers accept only English letters, digits, dashes and
underscores in a tool's name. So agents go by an id there: any name works, two agents can share one, and a new
name doesn't break a running conversation. People see the real name, which the web app looks up from the id
(src/web/src/hub/chat/transcript.ts).
"""


def agent_key(row) -> str:
    """For an agent or an orchestrator, e.g. agent_9f2c41d07a3b. The end of a UUIDv7 is its random part."""
    return f"agent_{row.id.hex[-12:]}"


def ask_tool_name(agent) -> str:
    return f"ask_{agent_key(agent)}"

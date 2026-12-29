"""The names of an agent's tools have to differ: of two with one name, only one would ever be called."""
from collections.abc import Iterable, Mapping

from src.models.agent import AGENT_TYPE_DEEP
from src.orchestrator.core.documents import write_document, writes_documents

SEARCH_TOOL = "search_knowledge"  # see knowledge.py
# What deepagents gives an agent by itself (tests/test_tool_names.py compares this with the library).
FILE_TOOLS = dict.fromkeys(("ls", "read_file", "write_file", "edit_file", "delete", "glob", "grep", "execute"), "its own files")
DEEP_TOOLS = FILE_TOOLS | {"write_todos": "its plan", "task": "its helpers"}


class ToolNameClash(ValueError):
    pass


def built_in_tools(agent, is_helper: bool = False) -> Mapping[str, str]:
    """{tool name: what it is for} of the tools an agent has besides its tool servers. A helper of a deep
    agent works on that agent's files."""
    names = {SEARCH_TOOL: "its knowledge"} if agent.knowledge_bases else {}
    if agent.agent_type == AGENT_TYPE_DEEP:
        return DEEP_TOOLS | names
    if is_helper:
        return FILE_TOOLS | names
    if agent.skills:
        names["read_file"] = "its skills"
    if writes_documents(agent):
        names[write_document.name] = "its documents"
    return names


def check_tool_names(agent_name: str, built_in: Mapping[str, str], servers: Iterable[tuple[str, list[str]]]) -> None:
    """servers are (server name, its tool names)."""
    taken = dict(built_in)
    for server, names in servers:
        for name in names:
            if name in taken:
                raise ToolNameClash(
                    f"{agent_name} can't have two actions named {name}: one is from {server} and one from {taken[name]}. "
                    f"Open {server} under Tools and add a prefix, so that its names change."
                )
            taken[name] = server

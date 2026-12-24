"""Documents an agent writes for the user, shown beside the chat.

A document travels in its tool message's artifact, so it is saved with the conversation but not
sent to the model again. Writing the same file name again makes a new version. Deep agents don't
need this tool: they write files, which live in the conversation's state.
"""
from pathlib import PurePosixPath
from typing import Iterable

from langchain_core.messages import BaseMessage
from langchain_core.tools import tool

DOCUMENTS_SETTING = "documents"
MAX_DOCUMENT_CHARS = 400_000


def writes_documents(agent) -> bool:
    return bool((agent.settings or {}).get(DOCUMENTS_SETTING))


def clean_filename(filename: str) -> str:
    name = PurePosixPath(str(filename).replace("\\", "/")).name.strip()[:120]
    if name in ("", ".", ".."):
        name = "document"
    return name if "." in name.strip(".") else f"{name}.md"


@tool(response_format="content_and_artifact")
def write_document(filename: str, content: str) -> tuple[str, dict]:
    """Write a document the user reads beside the chat, such as a report, plan, table or page.
    Use it for work the user will keep, not for short answers. Always pass the complete text.
    filename: a short name whose ending sets the format, e.g. proposal.md, prices.csv or page.html.
    Use the same filename again to replace the document with a new version.
    An HTML page must be self-contained: inline its styles and scripts, because it can't load anything
    from the internet."""
    if len(content) > MAX_DOCUMENT_CHARS:
        return f"The document is too long. Keep it under {MAX_DOCUMENT_CHARS} characters.", {}
    path = clean_filename(filename)
    return (f"Saved {path}. The user can read it beside the chat, so don't repeat its text in your answer.",
            {"documents": [{"path": path, "content": content}]})


def _file_text(value) -> str:
    content = value.get("content", "") if isinstance(value, dict) else value
    return "\n".join(content) if isinstance(content, list) else str(content)


def collect_documents(messages: Iterable[BaseMessage] | None, files: dict | None = None) -> list[dict]:
    """The latest version of every document an agent wrote, to hand on to the agent that asked for it."""
    documents: dict[str, str] = {}
    for message in messages or []:
        artifact = getattr(message, "artifact", None)
        if isinstance(artifact, dict):
            for document in artifact.get("documents") or []:
                documents[document["path"]] = document["content"]
    for path, value in (files or {}).items():
        if value is not None and not path.startswith("/skills/"):
            documents[path.lstrip("/")] = _file_text(value)
    return [{"path": path, "content": content} for path, content in documents.items()]

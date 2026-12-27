"""Serialization helpers for the LangGraph-compatible chat API."""
import dataclasses
import json
import re
import uuid
from datetime import date, datetime
from typing import Any
from uuid import UUID

from langchain_core.messages import BaseMessage, HumanMessage
from pydantic import BaseModel

from src.orchestrator.core.tool_secrets import cover_address


def serialize_message(message: BaseMessage) -> dict:
    """A LangChain message in the shape the LangGraph API returns."""
    content = message.content
    if isinstance(message, HumanMessage) and isinstance(content, str):
        content = [{"type": "text", "text": content}]
    data = {
        "type": message.type,
        "content": content,
        "additional_kwargs": getattr(message, "additional_kwargs", {}) or {},
        "response_metadata": getattr(message, "response_metadata", {}) or {},
        "name": getattr(message, "name", None),
        "id": getattr(message, "id", None) or str(uuid.uuid4()),
    }
    for field in ("tool_calls", "invalid_tool_calls", "usage_metadata", "tool_call_id", "artifact", "status"):
        if hasattr(message, field):
            data[field] = getattr(message, field)
    if hasattr(message, "tool_call_chunks"):
        data["tool_call_chunks"] = getattr(message, "tool_call_chunks")
    return to_jsonable(data)


def to_jsonable(value: Any) -> Any:
    """Turn graph state (messages, interrupts, pydantic models, dataclasses) into JSON-safe data."""
    if isinstance(value, BaseMessage):
        return serialize_message(value)
    if isinstance(value, dict):
        return {str(k): to_jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [to_jsonable(v) for v in value]
    if isinstance(value, BaseModel):
        return to_jsonable(value.model_dump())
    if dataclasses.is_dataclass(value) and not isinstance(value, type):
        return {f.name: to_jsonable(getattr(value, f.name)) for f in dataclasses.fields(value)}
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, bytes):
        return value.decode("utf-8", errors="replace")
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def reason(error: BaseException) -> str:
    """The first real cause: connection errors arrive wrapped in groups that only count them. An address in it
    can hold a key, so it is covered."""
    while isinstance(error, BaseExceptionGroup):
        error = error.exceptions[0]
    text = str(error) or type(error).__name__
    return re.sub(r"https?://[^\s'\"<>]+", lambda found: cover_address(found[0]), text)


def sse(event: str, data: Any, event_id: int) -> str:
    return f"event: {event}\ndata: {json.dumps(to_jsonable(data))}\nid: {event_id}\n\n"


def message_text(message: Any) -> str:
    if isinstance(message, BaseMessage):
        return message.text if hasattr(message, "text") else str(message.content)
    if isinstance(message, dict):
        content = message.get("content")
        if isinstance(content, str):
            return content
        if isinstance(content, list):
            return " ".join(p.get("text", "") for p in content if isinstance(p, dict))
    return ""

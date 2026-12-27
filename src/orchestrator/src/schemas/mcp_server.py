from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, Field, model_validator
from src.core.encryption import Lost
from src.orchestrator.core.tool_secrets import cover
from src.schemas.common import OrmModel

Transport = Literal["stdio", "streamable_http", "streamable-http", "http", "sse", "websocket"]
Mode = Literal["autonomous", "supervised"]


class McpServerBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str | None = None
    transport: Transport = "stdio"
    mode: Mode = "autonomous"
    # Put before the name of each of its tools, so that it differs from another tool's. Providers accept only
    # English letters, digits and underscores there.
    tool_prefix: str = Field(default="", max_length=20, pattern=r"^([A-Za-z][A-Za-z0-9_]*)?$")
    config_json: dict[str, Any]


class McpServerCreate(McpServerBase):
    pass


class McpServerUpdate(McpServerBase):
    pass


class McpServer(McpServerBase, OrmModel):
    """Never carries a secret: config_json shows dots instead, see tool_secrets."""
    id: UUID
    # The saved settings can't be read any more, and have to be entered again
    config_lost: bool = False

    @model_validator(mode="before")
    @classmethod
    def _cover(cls, row):
        if isinstance(row, (dict, cls)):
            return row
        fields = {name: getattr(row, name) for name in ("id", "name", "description", "transport", "mode", "tool_prefix")}
        return fields | {"config_json": cover(row.config_json), "config_lost": isinstance(row.config_json, Lost)}

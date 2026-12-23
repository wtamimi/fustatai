from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, Field
from src.schemas.common import OrmModel

Transport = Literal["stdio", "streamable_http", "streamable-http", "http", "sse", "websocket"]
Mode = Literal["autonomous", "supervised"]


class McpServerBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str | None = None
    transport: Transport = "stdio"
    mode: Mode = "autonomous"
    config_json: dict[str, Any]


class McpServerCreate(McpServerBase):
    pass


class McpServerUpdate(McpServerBase):
    pass


class McpServer(McpServerBase, OrmModel):
    id: UUID

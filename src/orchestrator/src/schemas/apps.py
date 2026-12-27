from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field


class App(BaseModel):
    id: UUID
    name: str
    description: Optional[str] = ""
    icon: Optional[str] = None
    app_type: str
    # orchestrator, standard or deep
    kind: str = "standard"
    # the preset tile that was picked; an orchestrator without one shows agent_icons
    tile: Optional[str] = None
    # the tiles of an orchestrator's agents
    agent_icons: list[str] = Field(default_factory=list)

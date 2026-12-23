from typing import Optional
from uuid import UUID
from pydantic import BaseModel


class App(BaseModel):
    id: UUID
    name: str
    description: Optional[str] = ""
    icon: Optional[str] = None
    app_type: str
    # orchestrator, standard or deep
    kind: str = "standard"

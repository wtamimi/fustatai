from typing import Any, List, Optional
from uuid import UUID
from pydantic import BaseModel, Field
from src.schemas.agent import Agent, AgentSkill, AgentSkillBase
from src.schemas.api_key import ApiKey
from src.schemas.common import Icon, OrmModel


class OrchestratorAgentBase(BaseModel):
    agent_id: UUID


class OrchestratorAgent(OrchestratorAgentBase, OrmModel):
    agent: Agent


class OrchestratorBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    instructions: str
    publish_as_app: bool = True
    app_type: str = "Productivity"
    api_key_id: UUID
    agents: List[OrchestratorAgentBase] = []
    skills: List[AgentSkillBase] = []
    layout: dict[str, Any] = Field(default_factory=dict)
    # Empty: the team shows its agents' tiles.
    icon: Icon = None


class OrchestratorCreate(OrchestratorBase):
    pass


class OrchestratorUpdate(OrchestratorBase):
    pass


class OrchestratorResponse(OrchestratorBase, OrmModel):
    id: UUID
    api_key: ApiKey
    agents: List[OrchestratorAgent] = []
    skills: List[AgentSkill] = []

from typing import Any, List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field
from src.schemas.api_key import ApiKey
from src.schemas.common import Icon, OrmModel
from src.schemas.knowledge import KnowledgeBaseSummary
from src.schemas.mcp_server import McpServer
from src.schemas.skill import SkillSummary

AgentType = Literal["standard", "deep"]


class AgentMcpServerBase(BaseModel):
    mcp_server_id: UUID


class AgentMcpServer(AgentMcpServerBase, OrmModel):
    mcp_server: McpServer


class AgentSkillBase(BaseModel):
    skill_id: UUID


class AgentSkill(AgentSkillBase, OrmModel):
    skill: SkillSummary


class AgentKnowledgeBaseBase(BaseModel):
    knowledge_base_id: UUID


class AgentKnowledgeBase(AgentKnowledgeBaseBase, OrmModel):
    knowledge_base: KnowledgeBaseSummary


class AgentSubAgentBase(BaseModel):
    sub_agent_id: UUID


class SubAgentSummary(OrmModel):
    id: UUID
    name: str
    description: Optional[str] = None
    agent_type: AgentType = "standard"
    icon: str


class AgentSubAgent(AgentSubAgentBase, OrmModel):
    sub_agent: SubAgentSummary


class AgentBase(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    description: Optional[str] = None
    role: str
    task: str
    instructions: str
    publish_as_app: bool = False
    app_type: str = "Productivity"
    agent_type: AgentType = "standard"
    settings: dict[str, Any] = Field(default_factory=dict)
    # Left out on create: the service picks a tile. Left out on update: the tile stays.
    icon: Icon = None
    api_key_id: UUID
    mcp_servers: List[AgentMcpServerBase] = []
    skills: List[AgentSkillBase] = []
    knowledge_bases: List[AgentKnowledgeBaseBase] = []
    sub_agents: List[AgentSubAgentBase] = []


class AgentCreate(AgentBase):
    pass


class AgentUpdate(AgentBase):
    pass


class Agent(AgentBase, OrmModel):
    id: UUID
    api_key: ApiKey
    mcp_servers: List[AgentMcpServer] = []
    skills: List[AgentSkill] = []
    knowledge_bases: List[AgentKnowledgeBase] = []
    sub_agents: List[AgentSubAgent] = []


class AgentGenerate(BaseModel):
    user_prompt: str = Field(min_length=3)
    api_key_id: UUID


class AgentDraft(BaseModel):
    """An AI-written draft for the agent form. Nothing is saved until the user submits the form."""
    name: str
    description: str
    role: str
    task: str
    instructions: str
    agent_type: AgentType = "standard"
    mcp_server_ids: List[UUID] = []
    skill_ids: List[UUID] = []
    knowledge_base_ids: List[UUID] = []
    sub_agent_ids: List[UUID] = []

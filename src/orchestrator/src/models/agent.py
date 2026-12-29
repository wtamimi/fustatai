from sqlalchemy import Boolean, Column, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from src.models.base import Base, OwnedModel

AGENT_TYPE_STANDARD = "standard"
AGENT_TYPE_DEEP = "deep"


class Agent(OwnedModel):
    __tablename__ = 'agent'
    __table_args__ = {'schema': 'agents'}

    name = Column(String(150), nullable=False)
    description = Column(Text)
    role = Column(Text, nullable=False)
    task = Column(Text, nullable=False)
    instructions = Column(Text, nullable=False)
    publish_as_app = Column(Boolean, default=False)
    app_type = Column(String(50), default="Productivity")
    # standard: a tool-calling agent; deep: a deepagents agent with planning, files and sub-agents
    agent_type = Column(String(20), nullable=False, default=AGENT_TYPE_STANDARD, server_default=AGENT_TYPE_STANDARD)
    # Options, e.g. {"documents": true} lets a standard agent write documents
    settings = Column(JSONB, nullable=False, default=dict, server_default='{}')
    # A preset tile, see src/core/icons.py
    icon = Column(String(40), nullable=False)
    api_key_id = Column(ForeignKey('config.api_key.id', ondelete='RESTRICT'), nullable=False)

    api_key = relationship("ApiKey")

    mcp_servers = relationship("AgentMcpServer", cascade="all, delete-orphan")
    skills = relationship("AgentSkill", cascade="all, delete-orphan")
    knowledge_bases = relationship("AgentKnowledgeBase", cascade="all, delete-orphan")
    # Sub-agents used by a deep agent through its task tool
    sub_agents = relationship(
        "AgentSubAgent",
        foreign_keys="AgentSubAgent.agent_id",
        cascade="all, delete-orphan",
    )

    # Never removed with the agent: a team keeps its agents, so the database refuses the delete.
    orchestrator_associations = relationship("OrchestratorSubAgent", back_populates="agent", passive_deletes="all")


class AgentMcpServer(Base):
    __tablename__ = 'agent_mcp_server'
    __table_args__ = {'schema': 'agents'}

    agent_id = Column(ForeignKey('agents.agent.id', ondelete='CASCADE'), primary_key=True)
    mcp_server_id = Column(ForeignKey('config.mcp_server.id', ondelete='RESTRICT'), primary_key=True)

    agent = relationship("Agent", overlaps="mcp_servers")
    mcp_server = relationship("McpServer")


class AgentSubAgent(Base):
    __tablename__ = 'agent_sub_agent'
    __table_args__ = {'schema': 'agents'}

    agent_id = Column(ForeignKey('agents.agent.id', ondelete='CASCADE'), primary_key=True)
    sub_agent_id = Column(ForeignKey('agents.agent.id', ondelete='RESTRICT'), primary_key=True)

    sub_agent = relationship("Agent", foreign_keys=[sub_agent_id])

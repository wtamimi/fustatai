from sqlalchemy import Boolean, Column, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import relationship
from src.models.base import Base, OwnedModel


class Orchestrator(OwnedModel):
    __tablename__ = 'orchestrator'
    __table_args__ = {'schema': 'agents'}

    name = Column(String(100), nullable=False)
    description = Column(Text)
    instructions = Column(Text, nullable=False)
    publish_as_app = Column(Boolean, default=True)
    app_type = Column(String(50), default="Productivity")
    api_key_id = Column(ForeignKey('config.api_key.id', ondelete='RESTRICT'), nullable=False)
    # Node positions saved by the Studio designer: {"nodes": {"<node id>": {"x": 0, "y": 0}}}
    layout = Column(JSONB, nullable=False, default=dict, server_default='{}')

    # A preset tile, see src/core/icons.py. Without one the web app shows its agents' tiles.
    icon = Column(String(40))

    api_key = relationship("ApiKey")

    agent_associations = relationship(
        "OrchestratorSubAgent",
        back_populates="orchestrator",
        cascade="all, delete-orphan"
    )
    skills = relationship("OrchestratorSkill", cascade="all, delete-orphan")

    @hybrid_property
    def agents(self):
        return self.agent_associations


class OrchestratorSubAgent(Base):
    __tablename__ = 'orchestrator_sub_agent'
    __table_args__ = {'schema': 'agents'}

    orchestrator_id = Column(ForeignKey('agents.orchestrator.id', ondelete='CASCADE'), primary_key=True)
    agent_id = Column(ForeignKey('agents.agent.id', ondelete='RESTRICT'), primary_key=True)

    orchestrator = relationship("Orchestrator", back_populates="agent_associations")
    agent = relationship("Agent", back_populates="orchestrator_associations")

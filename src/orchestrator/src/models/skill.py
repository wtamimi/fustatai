from sqlalchemy import Column, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from src.models.base import Base, OwnedModel


class Skill(OwnedModel):
    """An Agent Skill: SKILL.md (frontmatter name + description, markdown body) plus supporting files.

    Supporting files are stored as text and can be read by agents. They are never executed.
    """
    __tablename__ = 'skill'
    __table_args__ = (
        UniqueConstraint('owner_id', 'name', name='uq_skill_owner_name'),
        {'schema': 'agents'},
    )

    name = Column(String(64), nullable=False)
    description = Column(Text, nullable=False)
    content = Column(Text, nullable=False, default='')
    # {"relative/path.md": "file text", ...}
    files = Column(JSONB, nullable=False, default=dict, server_default='{}')


class AgentSkill(Base):
    __tablename__ = 'agent_skill'
    __table_args__ = {'schema': 'agents'}

    agent_id = Column(ForeignKey('agents.agent.id', ondelete='CASCADE'), primary_key=True)
    skill_id = Column(ForeignKey('agents.skill.id', ondelete='CASCADE'), primary_key=True)

    skill = relationship("Skill")


class OrchestratorSkill(Base):
    __tablename__ = 'orchestrator_skill'
    __table_args__ = {'schema': 'agents'}

    orchestrator_id = Column(ForeignKey('agents.orchestrator.id', ondelete='CASCADE'), primary_key=True)
    skill_id = Column(ForeignKey('agents.skill.id', ondelete='CASCADE'), primary_key=True)

    skill = relationship("Skill")

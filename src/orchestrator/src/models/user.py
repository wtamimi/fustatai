from uuid6 import uuid7
from sqlalchemy import Column, DateTime, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from src.models.base import Base


class User(Base):
    __tablename__ = 'user'
    __table_args__ = {'schema': 'auth'}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid7)
    username = Column(String(50), nullable=False, unique=True)
    display_name = Column(String(100))
    # "!" is no password at all: nobody can sign in until scripts/seed.py or scripts/set_password.py sets one.
    password_hash = Column(String(255), nullable=False)
    # Goes up with every change to the user's agents, teams, skills, knowledge bases, tools or models
    library_version = Column(Integer, nullable=False, default=0, server_default='0')
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    last_login_at = Column(DateTime(timezone=True))

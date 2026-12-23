from sqlalchemy import Column, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from src.models.base import OwnedModel


class McpServer(OwnedModel):
    __tablename__ = 'mcp_server'
    __table_args__ = {'schema': 'config'}

    name = Column(String(100), nullable=False)
    description = Column(Text)
    transport = Column(String(50), default='stdio')
    # autonomous: tools run directly; supervised: each tool call waits for human approval
    mode = Column(String(50), default='autonomous')
    config_json = Column(JSONB, nullable=False)

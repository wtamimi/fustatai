from sqlalchemy import Column, String, Text
from src.core.encryption import EncryptedJson
from src.models.base import OwnedModel


class McpServer(OwnedModel):
    __tablename__ = 'mcp_server'
    __table_args__ = {'schema': 'config'}

    name = Column(String(100), nullable=False)
    description = Column(Text)
    transport = Column(String(50), default='stdio')
    # autonomous: tools run directly; supervised: each tool call waits for human approval
    mode = Column(String(50), default='autonomous')
    # Put before the name of each of its tools, e.g. "files" makes read_file files_read_file
    tool_prefix = Column(String(20), nullable=False, default='', server_default='')
    # Encrypted as a whole: a key can also sit in an address or an argument
    config_json = Column(EncryptedJson, nullable=False)

from datetime import datetime
from typing import Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field, field_validator
from src.schemas.api_key import ApiKey
from src.schemas.common import OrmModel


Kind = Literal["pdf", "docx", "md", "txt", "web"]


class KnowledgeBaseIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=1024)
    api_key_id: UUID

    @field_validator("name")
    @classmethod
    def check_name(cls, value: str) -> str:
        if not (value := " ".join(value.split())):
            raise ValueError("Give it a name")
        return value


class KnowledgeBaseSummary(OrmModel):
    id: UUID
    name: str
    description: str


class KnowledgeBase(KnowledgeBaseIn, OrmModel):
    id: UUID
    api_key: ApiKey
    # How many documents it has, and how many of them are still being read or couldn't be
    documents: int = 0
    unfinished: int = 0
    failed: int = 0


class KnowledgeDocument(OrmModel):
    id: UUID
    name: str
    kind: Kind
    url: Optional[str] = None
    size: int
    status: Literal["waiting", "reading", "ready", "failed"]
    progress: int
    error: Optional[str] = None
    passages: int
    read_at: Optional[datetime] = None
    created_at: datetime


class WebPageIn(BaseModel):
    url: str = Field(min_length=1, max_length=2000)


class KnowledgeQuestion(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


class FoundPassage(BaseModel):
    document_id: UUID
    document: str
    kind: Kind
    url: Optional[str] = None
    read_at: Optional[datetime] = None
    page: Optional[int] = None
    text: str
    closeness: float

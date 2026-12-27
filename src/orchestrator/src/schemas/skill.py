import re
from typing import Any
from uuid import UUID
from pydantic import BaseModel, Field, field_validator
from src.schemas.common import OrmModel

# Agent Skills naming: lowercase letters, digits and single hyphens, up to 64 characters.
SKILL_NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
MAX_FILE_BYTES = 200_000
MAX_FILES = 50


def normalize_skill_name(value: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return re.sub(r"-{2,}", "-", value)[:64].strip("-")


class SkillBase(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    description: str = Field(min_length=1, max_length=1024)
    content: str = ""
    files: dict[str, str] = Field(default_factory=dict)

    @field_validator("name")
    @classmethod
    def check_name(cls, value: str) -> str:
        value = value.strip()
        if not SKILL_NAME_RE.match(value):
            raise ValueError("Use lowercase letters, digits and hyphens, for example 'report-writer'")
        return value

    @field_validator("files")
    @classmethod
    def check_files(cls, files: dict[str, str]) -> dict[str, str]:
        if len(files) > MAX_FILES:
            raise ValueError(f"A skill can hold at most {MAX_FILES} supporting files")
        cleaned = {}
        for path, text in files.items():
            path = path.strip().lstrip("/")
            if not path or ".." in path.split("/") or path.upper() == "SKILL.MD":
                raise ValueError(f"Invalid file path: {path!r}")
            if len(text.encode("utf-8")) > MAX_FILE_BYTES:
                raise ValueError(f"{path} is larger than {MAX_FILE_BYTES} bytes")
            cleaned[path] = text
        return cleaned


class SkillCreate(SkillBase):
    pass


class SkillUpdate(SkillBase):
    pass


class Skill(SkillBase, OrmModel):
    id: UUID


class SkillSummary(OrmModel):
    id: UUID
    name: str
    description: str


class SkillTestRequest(BaseModel):
    api_key_id: UUID
    message: str = Field(min_length=1)


class SkillTestResponse(BaseModel):
    output: str
    skill_loaded: bool
    messages: list[dict[str, Any]]

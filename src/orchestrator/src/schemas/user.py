import re
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field, field_validator
from src.schemas.common import OrmModel

USERNAME_RE = re.compile(r"^[A-Za-z0-9_.-]{3,50}$")


class UserCreate(BaseModel):
    username: str
    password: str = Field(min_length=8, max_length=128)
    display_name: str | None = Field(default=None, max_length=100)

    @field_validator("username")
    @classmethod
    def check_username(cls, value: str) -> str:
        value = value.strip()
        if not USERNAME_RE.match(value):
            raise ValueError("Use 3 to 50 letters, digits, dots, dashes or underscores")
        return value


class UserLogin(BaseModel):
    username: str
    password: str


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class User(OrmModel):
    id: UUID
    username: str
    display_name: str | None = None
    is_demo: bool = False
    created_at: datetime | None = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: User

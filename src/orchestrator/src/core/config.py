"""Application settings, read once from the environment (.env is loaded on import)."""
import os
from dataclasses import dataclass, field
from dotenv import load_dotenv

load_dotenv(override=False)


def _bool(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def _list(name: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    db_user: str = field(default_factory=lambda: os.getenv("DB_USER", "postgres"))
    db_password: str = field(default_factory=lambda: os.getenv("DB_PASSWORD", ""))
    db_host: str = field(default_factory=lambda: os.getenv("DB_HOST", "localhost"))
    db_port: str = field(default_factory=lambda: os.getenv("DB_PORT", "5432"))
    db_name: str = field(default_factory=lambda: os.getenv("DB_NAME", "fustat"))
    db_echo: bool = field(default_factory=lambda: _bool("DB_ECHO"))

    # Auth: AUTH_SECRET must be set to a long random value outside local development.
    auth_secret: str = field(default_factory=lambda: os.getenv("AUTH_SECRET", "change-me-in-development-only"))
    auth_token_minutes: int = field(default_factory=lambda: int(os.getenv("AUTH_TOKEN_MINUTES", "720")))
    allow_signup: bool = field(default_factory=lambda: _bool("ALLOW_SIGNUP", True))
    demo_enabled: bool = field(default_factory=lambda: _bool("DEMO_ENABLED", True))

    # The browser talks to the web app, which proxies to this service, so only the web app origin is needed.
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:3000"))

    @property
    def async_database_url(self) -> str:
        return f"postgresql+asyncpg://{self.db_user}:{self.db_password}@{self.db_host}:{self.db_port}/{self.db_name}"

    @property
    def sync_database_url(self) -> str:
        return f"postgresql+psycopg://{self.db_user}:{self.db_password}@{self.db_host}:{self.db_port}/{self.db_name}"

    @property
    def checkpointer_conninfo(self) -> str:
        return (
            f"host={self.db_host} port={self.db_port} dbname={self.db_name} "
            f"user={self.db_user} password={self.db_password}"
        )


settings = Settings()

# Fixed id of the shared demo account, created by the v2 migration.
DEMO_USER_ID = "01900000-0000-7000-8000-000000000001"
DEMO_USERNAME = "demo"

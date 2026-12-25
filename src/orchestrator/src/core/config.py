"""Application settings, read once from the environment (.env is loaded on import)."""
import os
from dataclasses import dataclass, field

from dotenv import load_dotenv
from psycopg.conninfo import make_conninfo
from sqlalchemy.engine import URL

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

    # How much the service writes to the log: DEBUG, INFO, WARNING or ERROR. See core/logs.py.
    log_level: str = field(default_factory=lambda: os.getenv("LOG_LEVEL", "").strip().upper() or "INFO")

    # start.sh and the web app expect 8000. The browser tests run a second service on another port.
    service_port: int = field(default_factory=lambda: int(os.getenv("SERVICE_PORT", "8000")))

    # Signs the sign-in tokens. Left empty, the service makes one and keeps it: see core/auth_secret.py.
    auth_secret: str = field(default_factory=lambda: os.getenv("AUTH_SECRET", "").strip())
    auth_secret_file: str = field(default_factory=lambda: os.getenv("AUTH_SECRET_FILE", "").strip())
    # Encrypts model keys and tool settings in the database. Left empty, it works like the one above.
    secrets_key: str = field(default_factory=lambda: os.getenv("SECRETS_KEY", "").strip())
    secrets_key_file: str = field(default_factory=lambda: os.getenv("SECRETS_KEY_FILE", "").strip())
    auth_token_minutes: int = field(default_factory=lambda: int(os.getenv("AUTH_TOKEN_MINUTES", "720")))
    allow_signup: bool = field(default_factory=lambda: _bool("ALLOW_SIGNUP", True))
    demo_enabled: bool = field(default_factory=lambda: _bool("DEMO_ENABLED", True))

    # Tools that run a command on this machine (MCP over stdio). Anyone who can sign in could then run
    # programs here, so this stays off unless every user is trusted.
    allow_local_tools: bool = field(default_factory=lambda: _bool("ALLOW_LOCAL_TOOLS", False))

    # The browser talks to the web app, which proxies to this service, so only the web app origin is needed.
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:3000"))

    def _database_url(self, driver: str) -> str:
        """Built from its parts, so a password can hold any character."""
        return URL.create(f"postgresql+{driver}", self.db_user, self.db_password, self.db_host, int(self.db_port),
                          self.db_name).render_as_string(hide_password=False)

    @property
    def async_database_url(self) -> str:
        return self._database_url("asyncpg")

    @property
    def sync_database_url(self) -> str:
        return self._database_url("psycopg")

    @property
    def checkpointer_conninfo(self) -> str:
        return make_conninfo(host=self.db_host, port=self.db_port, dbname=self.db_name, user=self.db_user,
                             password=self.db_password)


settings = Settings()

# Fixed id of the shared demo account, created by the v2 migration.
DEMO_USER_ID = "01900000-0000-7000-8000-000000000001"
DEMO_USERNAME = "demo"

"""The secret that signs sign-in tokens.

AUTH_SECRET is used when it is set. Otherwise the service makes a random secret on its first start and
keeps it in a file outside the repository, so that people stay signed in after a restart.
"""
import os
import secrets
import tempfile
from functools import lru_cache
from pathlib import Path

from src.core.config import settings

MIN_LENGTH = 32


def _file() -> Path:
    if settings.auth_secret_file:
        return Path(settings.auth_secret_file).expanduser()
    return Path.home() / ".fustatai" / "auth_secret"


def _create(path: Path) -> None:
    """Write a new secret, unless another process was first. Readers never see a half-written file."""
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    handle, draft = tempfile.mkstemp(dir=path.parent)  # readable by this user only
    try:
        with os.fdopen(handle, "w") as file:
            file.write(secrets.token_hex(32))
        os.link(draft, path)
    except FileExistsError:
        pass
    finally:
        os.unlink(draft)


@lru_cache
def get_auth_secret() -> str:
    """Called when the service starts, so a bad setting stops it with a clear message."""
    if settings.auth_secret:
        secret, source = settings.auth_secret, "AUTH_SECRET"
    else:
        path = _file()
        try:
            if not path.exists():
                _create(path)
            secret, source = path.read_text().strip(), str(path)
        except OSError as error:
            raise RuntimeError(f"Could not keep a sign-in secret in {path}: {error}. Set AUTH_SECRET instead.") from error
    if len(secret) < MIN_LENGTH:
        raise RuntimeError(f"{source} is too short. Use at least {MIN_LENGTH} characters, e.g. from `openssl rand -hex 32`.")
    return secret

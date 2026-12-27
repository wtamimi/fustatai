"""Secrets this installation needs for itself: a setting, or a random one it makes on its first start and
keeps in a file outside the repository."""
import os
import secrets
import tempfile
from pathlib import Path

MIN_LENGTH = 32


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


def local_secret(setting: str, value: str, file: str) -> str:
    """value and file are the settings called `setting` and `setting`_FILE. Without them the file is
    ~/.fustatai/<setting in lower case>."""
    if value:
        secret, source = value, setting
    else:
        path = Path(file).expanduser() if file else Path.home() / ".fustatai" / setting.lower()
        try:
            if not path.exists():
                _create(path)
            secret, source = path.read_text().strip(), str(path)
        except OSError as error:
            raise RuntimeError(f"Could not keep a secret in {path}: {error}. Set {setting} instead.") from error
    if len(secret) < MIN_LENGTH:
        raise RuntimeError(f"{source} is too short. Use at least {MIN_LENGTH} characters, e.g. from `openssl rand -hex 32`.")
    return secret

"""Model keys and tool settings are encrypted in the database, with SECRETS_KEY or a key made on the first start.

The columns below encrypt and decrypt by themselves. With another key than they were saved with, the values
can't be read: they arrive as LostText or LostConfig, so that everything else keeps working and whoever needs
the value can say what to do. The saved value stays, so it is back as soon as the old key is.
"""
import base64
import hashlib
import json
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy import Text
from sqlalchemy.types import TypeDecorator

from src.core.config import settings
from src.core.local_secret import local_secret


@lru_cache
def _cipher() -> Fernet:
    secret = local_secret("SECRETS_KEY", settings.secrets_key, settings.secrets_key_file)
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest()))


def check_secrets_key() -> None:
    """Called when the service starts, so a bad setting stops it with a clear message."""
    _cipher()


def encrypt(text: str) -> str:
    return _cipher().encrypt(text.encode()).decode()


def decrypt(text: str) -> str | None:
    """None when it was encrypted with another key."""
    try:
        return _cipher().decrypt(text.encode()).decode()
    except InvalidToken:
        return None


class Lost:
    """A saved value that can't be read, because the key in SECRETS_KEY or its file is another one now."""


class LostText(Lost, str):
    pass


class LostConfig(Lost, dict):
    pass


class EncryptedText(TypeDecorator):
    impl = Text
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return encrypt(value) if value else value

    def process_result_value(self, value, dialect):
        if not value:
            return value
        text = decrypt(value)
        return LostText() if text is None else text


class EncryptedJson(TypeDecorator):
    impl = Text
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return None if value is None else encrypt(json.dumps(value))

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        text = decrypt(value)
        return LostConfig() if text is None else json.loads(text)

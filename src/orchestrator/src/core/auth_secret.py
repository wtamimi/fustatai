"""The secret that signs sign-in tokens: AUTH_SECRET, or one made on the first start, so that people stay
signed in after a restart."""
from functools import lru_cache

from src.core.config import settings
from src.core.local_secret import local_secret


@lru_cache
def get_auth_secret() -> str:
    """Called when the service starts, so a bad setting stops it with a clear message."""
    return local_secret("AUTH_SECRET", settings.auth_secret, settings.auth_secret_file)

"""Password hashing, access tokens and the current-user dependency."""
from datetime import datetime, timezone
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_secret import get_auth_secret
from src.core.config import settings
from src.core.database import get_db

_password_hash = PasswordHash.recommended()
_bearer = HTTPBearer(auto_error=False)
ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return _password_hash.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    if not password_hash or not password_hash.startswith("$"):
        return False
    try:
        return _password_hash.verify(password, password_hash)
    except Exception:
        return False


def create_access_token(session_id: UUID, user_id: UUID | str, username: str, expires_at: datetime) -> str:
    payload = {
        "sid": str(session_id),
        "sub": str(user_id),
        "username": username,
        "iat": datetime.now(timezone.utc),
        "exp": expires_at,
    }
    return jwt.encode(payload, get_auth_secret(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, get_auth_secret(), algorithms=[ALGORITHM])


async def get_current_session(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
):
    """The sign-in a request belongs to. Signing out deletes it, and its token stops working at once."""
    # Imported here to avoid a circular import between models and core.
    from src.crud.session import get_session

    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized
    try:
        payload = decode_access_token(credentials.credentials)
        session_id = UUID(str(payload["sid"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise unauthorized
    session = await get_session(db, session_id)
    if session is None or (session.user.is_demo and not settings.demo_enabled):
        raise unauthorized
    return session


async def get_current_user(session=Depends(get_current_session)):
    return session.user

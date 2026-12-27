from datetime import datetime, timedelta, timezone
from uuid import UUID
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload
from src.core.config import settings
from src.models.session import UserSession
from src.models.user import User


async def create_session(db: AsyncSession, user: User) -> UserSession:
    now = datetime.now(timezone.utc)
    session = UserSession(user_id=user.id, expires_at=now + timedelta(minutes=settings.auth_token_minutes))
    db.add(session)
    user.last_login_at = now
    await db.execute(delete(UserSession).where(UserSession.expires_at < func.now()))
    await db.commit()
    return session


async def get_session(db: AsyncSession, session_id: UUID) -> UserSession | None:
    """With its user, as long as it wasn't ended."""
    return await db.scalar(
        select(UserSession).options(joinedload(UserSession.user))
        .where(UserSession.id == session_id, UserSession.expires_at > func.now())
    )


async def delete_session(db: AsyncSession, session_id: UUID) -> None:
    await db.execute(delete(UserSession).where(UserSession.id == session_id))
    await db.commit()


async def delete_sessions(db: AsyncSession, user_id: UUID, keep: UUID | None = None) -> None:
    query = delete(UserSession).where(UserSession.user_id == user_id)
    if keep:
        query = query.where(UserSession.id != keep)
    await db.execute(query)
    await db.commit()

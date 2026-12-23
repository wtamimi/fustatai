from datetime import datetime, timezone
from uuid import UUID
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.config import DEMO_USER_ID
from src.core.security import hash_password
from src.models.user import User


async def get_user_by_id(db: AsyncSession, user_id: UUID) -> User | None:
    return await db.get(User, user_id)


async def get_user_by_username(db: AsyncSession, username: str) -> User | None:
    result = await db.execute(select(User).where(func.lower(User.username) == username.strip().lower()))
    return result.scalar_one_or_none()


async def create_user(db: AsyncSession, username: str, password: str, display_name: str | None = None) -> User:
    user = User(username=username, password_hash=hash_password(password), display_name=display_name or username)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


async def get_demo_user(db: AsyncSession) -> User | None:
    return await db.get(User, UUID(DEMO_USER_ID))


async def touch_login(db: AsyncSession, user: User) -> None:
    user.last_login_at = datetime.now(timezone.utc)
    await db.commit()

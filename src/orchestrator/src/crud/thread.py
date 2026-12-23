from datetime import datetime, timezone
from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.thread import Thread


async def create_thread(db: AsyncSession, thread_id: str, owner_id: UUID, metadata: dict | None = None) -> Thread:
    metadata = dict(metadata or {})
    assistant_id = metadata.get("assistant_id") or metadata.get("graph_id")
    thread = Thread(thread_id=thread_id, owner_id=owner_id, assistant_id=assistant_id, metadata_=metadata)
    db.add(thread)
    await db.commit()
    await db.refresh(thread)
    return thread


async def get_thread(db: AsyncSession, thread_id: str, owner_id: UUID) -> Thread | None:
    result = await db.execute(select(Thread).where(Thread.thread_id == thread_id, Thread.owner_id == owner_id))
    return result.scalar_one_or_none()


async def search_threads(
    db: AsyncSession, owner_id: UUID, metadata: dict | None = None, status: str | None = None,
    limit: int = 10, offset: int = 0,
) -> list[Thread]:
    query = select(Thread).where(Thread.owner_id == owner_id)
    if metadata:
        query = query.where(Thread.metadata_.contains(metadata))
    if status:
        query = query.where(Thread.status == status)
    query = query.order_by(Thread.updated_at.desc()).limit(limit).offset(offset)
    result = await db.execute(query)
    return list(result.scalars().all())


async def update_thread(db: AsyncSession, thread: Thread, **changes) -> Thread:
    for field, value in changes.items():
        setattr(thread, field, value)
    thread.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(thread)
    return thread


async def delete_thread(db: AsyncSession, thread: Thread) -> None:
    await db.delete(thread)
    await db.commit()

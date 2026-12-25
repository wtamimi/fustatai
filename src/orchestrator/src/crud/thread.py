from datetime import timedelta
from uuid import UUID, uuid4
from sqlalchemy import func, or_, select, text, update
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.thread import Thread


async def create_thread(db: AsyncSession, owner_id: UUID, metadata: dict | None = None) -> Thread:
    """The id is always made here. If a client could pick it, it could pick one whose messages it should not see."""
    metadata = dict(metadata or {})
    assistant_id = metadata.get("assistant_id") or metadata.get("graph_id")
    thread = Thread(thread_id=str(uuid4()), owner_id=owner_id, assistant_id=assistant_id, metadata_=metadata)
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


async def delete_leftover_messages(db: AsyncSession, thread_id: str | None = None) -> None:
    """Delete saved messages whose conversation is gone, of one conversation or of all. Every conversation
    is saved before its first message, so this never touches one that still exists."""
    for table in ("checkpoint_writes", "checkpoint_blobs", "checkpoints"):  # made by LangGraph on the first start
        if await db.scalar(text("SELECT to_regclass(:name)"), {"name": table}) is None:
            continue
        only = " AND saved.thread_id = :thread_id" if thread_id else ""
        await db.execute(
            text(f"DELETE FROM {table} saved WHERE NOT EXISTS "
                 f"(SELECT FROM runtime.thread WHERE thread.thread_id = saved.thread_id){only}"),
            {"thread_id": thread_id} if thread_id else {},
        )
    await db.commit()


async def delete_thread(db: AsyncSession, thread: Thread) -> None:
    await db.delete(thread)
    await db.flush()
    await delete_leftover_messages(db, thread.thread_id)


# A run renews its claim well within this time. If the service stops halfway, the claim simply runs out.
CLAIM = timedelta(seconds=90)
RENEW_SECONDS = 30


async def claim_thread(db: AsyncSession, thread: Thread, run_id: str, **changes) -> bool:
    """Take the conversation for one run. False when another run is still writing to it, so that one
    approval, or one message sent twice, never runs a tool twice."""
    result = await db.execute(
        update(Thread)
        .where(
            Thread.thread_id == thread.thread_id, Thread.owner_id == thread.owner_id,
            or_(Thread.run_id.is_(None), Thread.busy_until.is_(None), Thread.busy_until < func.now()),
        )
        .values(run_id=run_id, busy_until=func.now() + CLAIM, status="busy", updated_at=func.now(), **changes)
        .execution_options(synchronize_session=False)
    )
    await db.commit()
    return result.rowcount == 1


async def renew_claim(db: AsyncSession, thread_id: str, run_id: str) -> None:
    await db.execute(
        update(Thread).where(Thread.thread_id == thread_id, Thread.run_id == run_id)
        .values(busy_until=func.now() + CLAIM, updated_at=Thread.updated_at)
        .execution_options(synchronize_session=False)
    )
    await db.commit()


async def release_thread(db: AsyncSession, thread_id: str, run_id: str, status: str) -> None:
    result = await db.execute(
        update(Thread).where(Thread.thread_id == thread_id, Thread.run_id == run_id)
        .values(run_id=None, busy_until=None, status=status, updated_at=func.now())
        .execution_options(synchronize_session=False)
    )
    await db.commit()
    if not result.rowcount:  # the conversation was deleted during the run, which went on saving messages
        await delete_leftover_messages(db, thread_id)

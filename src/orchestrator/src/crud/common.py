from typing import Iterable
from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession


class OwnershipError(ValueError):
    """A referenced record doesn't exist or belongs to another user."""


async def ensure_owned(db: AsyncSession, model, ids: Iterable, owner_id: UUID, label: str) -> None:
    wanted = {UUID(str(i)) for i in ids if i is not None}
    if not wanted:
        return
    result = await db.execute(select(model.id).where(model.id.in_(wanted), model.owner_id == owner_id))
    found = set(result.scalars().all())
    missing = wanted - found
    if missing:
        raise OwnershipError(f"Unknown {label}: {', '.join(sorted(str(m) for m in missing))}")

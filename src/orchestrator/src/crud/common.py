from typing import Iterable
from uuid import UUID
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.user import User


class OwnershipError(ValueError):
    """A referenced record doesn't exist or belongs to another user."""


def join_names(names: list[str]) -> str:
    """"a, b and c"."""
    return " and ".join([", ".join(names[:-1]), names[-1]] if len(names) > 1 else names)


async def ensure_owned(db: AsyncSession, model, ids: Iterable, owner_id: UUID, label: str, *more) -> None:
    """more are further conditions, such as the kind of model."""
    wanted = {UUID(str(i)) for i in ids if i is not None}
    if not wanted:
        return
    result = await db.execute(select(model.id).where(model.id.in_(wanted), model.owner_id == owner_id, *more))
    found = set(result.scalars().all())
    missing = wanted - found
    if missing:
        raise OwnershipError(f"Unknown {label}: {', '.join(sorted(str(m) for m in missing))}")


async def library_changed(db: AsyncSession, owner_id: UUID) -> None:
    """Call before committing a change to an agent, team, skill, knowledge base, tool or model. Agents built from the
    earlier version are then rebuilt, in every process of the service."""
    await db.execute(
        update(User).where(User.id == owner_id).values(library_version=User.library_version + 1)
        .execution_options(synchronize_session=False)
    )

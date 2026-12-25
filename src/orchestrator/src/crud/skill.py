from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.crud.common import library_changed
from src.models.skill import Skill


async def get_all_skills(db: AsyncSession, owner_id: UUID):
    result = await db.execute(select(Skill).where(Skill.owner_id == owner_id).order_by(Skill.name))
    return result.scalars().all()


async def get_skill(db: AsyncSession, skill_id: UUID, owner_id: UUID):
    result = await db.execute(select(Skill).where(Skill.id == skill_id, Skill.owner_id == owner_id))
    return result.scalar_one_or_none()


async def get_skill_by_name(db: AsyncSession, name: str, owner_id: UUID):
    result = await db.execute(select(Skill).where(Skill.name == name, Skill.owner_id == owner_id))
    return result.scalar_one_or_none()


async def create_skill(db: AsyncSession, data: dict, owner_id: UUID, actor: str):
    db_obj = Skill(**data, owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def update_skill(db: AsyncSession, skill_id: UUID, data: dict, owner_id: UUID, actor: str):
    db_obj = await get_skill(db, skill_id, owner_id)
    if not db_obj:
        return None
    for field, value in data.items():
        setattr(db_obj, field, value)
    db_obj.modified_by = actor
    await library_changed(db, owner_id)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def delete_skill(db: AsyncSession, skill_id: UUID, owner_id: UUID) -> bool:
    db_obj = await get_skill(db, skill_id, owner_id)
    if not db_obj:
        return False
    await db.delete(db_obj)
    await library_changed(db, owner_id)
    await db.commit()
    return True

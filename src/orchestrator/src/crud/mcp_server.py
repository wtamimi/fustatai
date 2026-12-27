from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.crud.common import library_changed
from src.models.mcp_server import McpServer
from src.orchestrator.core.tool_secrets import uncover


async def create_mcp_server(db: AsyncSession, data: dict, owner_id: UUID, actor: str):
    data["config_json"] = uncover(data["config_json"], {})
    db_obj = McpServer(**data, owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def get_mcp_server(db: AsyncSession, server_id: UUID, owner_id: UUID):
    result = await db.execute(select(McpServer).where(McpServer.id == server_id, McpServer.owner_id == owner_id))
    return result.scalar_one_or_none()


async def get_all_mcp_servers(db: AsyncSession, owner_id: UUID):
    result = await db.execute(select(McpServer).where(McpServer.owner_id == owner_id).order_by(McpServer.name))
    return result.scalars().all()


async def update_mcp_server(db: AsyncSession, server_id: UUID, data: dict, owner_id: UUID, actor: str):
    # Locked, so that nobody changes the address between the check in uncover() and the save.
    db_obj = await db.scalar(select(McpServer).where(McpServer.id == server_id, McpServer.owner_id == owner_id).with_for_update())
    if not db_obj:
        return None
    data["config_json"] = uncover(data["config_json"], db_obj.config_json)
    for field, value in data.items():
        setattr(db_obj, field, value)
    db_obj.modified_by = actor
    await library_changed(db, owner_id)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def delete_mcp_server(db: AsyncSession, server_id: UUID, owner_id: UUID) -> bool:
    db_obj = await get_mcp_server(db, server_id, owner_id)
    if not db_obj:
        return False
    await db.delete(db_obj)
    await library_changed(db, owner_id)
    await db.commit()
    return True

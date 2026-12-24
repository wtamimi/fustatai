from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser, actor
from src.core.database import get_db
from src.crud.mcp_server import create_mcp_server, delete_mcp_server, get_all_mcp_servers, get_mcp_server, update_mcp_server
from src.models.user import User
from src.orchestrator.core.mcp_service import get_mcp_server_tools_info
from src.orchestrator.runtime_service import invalidate_owner
from src.schemas.mcp_server import McpServer, McpServerCreate, McpServerUpdate

router = APIRouter(prefix="/mcp-servers", tags=["MCP Servers"])


@router.post("/", response_model=McpServer)
async def create_new_mcp_server(body: McpServerCreate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await create_mcp_server(db, body.model_dump(), user.id, actor(user))


@router.get("/", response_model=list[McpServer])
async def read_all_mcp_servers(db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await get_all_mcp_servers(db, user.id)


@router.get("/{server_id}", response_model=McpServer)
async def read_mcp_server(server_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    server = await get_mcp_server(db, server_id, user.id)
    if not server:
        raise HTTPException(status_code=404, detail="McpServer not found")
    return server


@router.get("/{server_id}/tools", response_model=list[dict])
async def read_mcp_server_tools(server_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    server = await get_mcp_server(db, server_id, user.id)
    if not server:
        raise HTTPException(status_code=404, detail="McpServer not found")
    try:
        return await get_mcp_server_tools_info(server)
    except Exception as error:  # the server may be down or misconfigured
        raise HTTPException(status_code=502, detail=f"Could not reach it: {error}")


@router.put("/{server_id}", response_model=McpServer)
async def update_existing_mcp_server(server_id: UUID, body: McpServerUpdate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    updated = await update_mcp_server(db, server_id, body.model_dump(), user.id, actor(user))
    if not updated:
        raise HTTPException(status_code=404, detail="McpServer not found")
    invalidate_owner(user.id)
    return updated


@router.delete("/{server_id}")
async def delete_existing_mcp_server(server_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        success = await delete_mcp_server(db, server_id, user.id)
    except IntegrityError:
        raise HTTPException(status_code=409, detail="An agent still uses this tool. Take it off there first.")
    if not success:
        raise HTTPException(status_code=404, detail="McpServer not found")
    invalidate_owner(user.id)
    return {"message": "McpServer deleted successfully"}

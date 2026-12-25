import logging
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser, actor, bad_request
from src.core.config import settings
from src.core.database import get_db
from src.core.logs import error_kind
from src.crud.mcp_server import create_mcp_server, delete_mcp_server, get_all_mcp_servers, get_mcp_server, update_mcp_server
from src.models.user import User
from src.orchestrator.core.mcp_service import LOCAL_TOOLS_OFF, LocalToolsOff, SettingsLost, get_mcp_server_tools_info
from src.orchestrator.core.tool_secrets import SecretsNeeded
from src.orchestrator.helpers.utils import reason
from src.schemas.mcp_server import McpServer, McpServerCreate, McpServerUpdate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/mcp-servers", tags=["MCP Servers"])


def _check_transport(body: McpServerCreate | McpServerUpdate) -> None:
    if body.transport == "stdio" and not settings.allow_local_tools:
        raise HTTPException(status_code=403, detail=LOCAL_TOOLS_OFF)


@router.get("/options")
async def read_options(user: User = CurrentUser):
    """What this installation allows, so that the web app offers only that."""
    return {"allow_local_tools": settings.allow_local_tools}


@router.post("/", response_model=McpServer)
async def create_new_mcp_server(body: McpServerCreate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    _check_transport(body)
    try:
        server = await create_mcp_server(db, body.model_dump(), user.id, actor(user))
    except SecretsNeeded as error:
        raise bad_request(error)
    logger.info("%s created tool %r (%s)", user.username, server.name, server.id)
    return server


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
    await db.close()  # the server can be slow to answer
    try:
        return await get_mcp_server_tools_info(server)
    except LocalToolsOff as error:
        raise HTTPException(status_code=403, detail=str(error))
    except SettingsLost as error:
        raise bad_request(error)
    except Exception as error:  # the server may be down or misconfigured
        logger.warning("Could not reach tool %r (%s): %s", server.name, server_id, error_kind(error))
        raise HTTPException(status_code=502, detail=f"Could not reach it: {reason(error)}")


@router.put("/{server_id}", response_model=McpServer)
async def update_existing_mcp_server(server_id: UUID, body: McpServerUpdate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    _check_transport(body)
    try:
        updated = await update_mcp_server(db, server_id, body.model_dump(), user.id, actor(user))
    except SecretsNeeded as error:
        raise bad_request(error)
    if not updated:
        raise HTTPException(status_code=404, detail="McpServer not found")
    logger.info("%s changed tool %r (%s)", user.username, updated.name, server_id)
    return updated


@router.delete("/{server_id}")
async def delete_existing_mcp_server(server_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        success = await delete_mcp_server(db, server_id, user.id)
    except IntegrityError:
        raise HTTPException(status_code=409, detail="An agent still uses this tool. Take it off there first.")
    if not success:
        raise HTTPException(status_code=404, detail="McpServer not found")
    logger.info("%s deleted tool %s", user.username, server_id)
    return {"message": "McpServer deleted successfully"}

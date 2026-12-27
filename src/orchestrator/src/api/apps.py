from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser
from src.core.database import get_db
from src.crud.apps import get_agent_apps, get_orchestrator_agent_icons, get_orchestrator_apps
from src.models.user import User
from src.schemas.apps import App

router = APIRouter(prefix="/apps", tags=["Apps"])


@router.get("/", response_model=list[App])
async def get_apps(db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    """Agents and orchestrators the user published as apps; each is reachable through /chat by its id."""
    published = await get_orchestrator_apps(db, user.id)
    members = await get_orchestrator_agent_icons(db, [a.id for a in published])
    orchestrators = [
        {"id": a.id, "name": a.name, "description": a.description or "", "icon": "Network", "app_type": a.app_type or "Productivity", "kind": "orchestrator",
         "tile": a.icon, "agent_icons": members.get(a.id, [])}
        for a in published
    ]
    agents = [
        {"id": a.id, "name": a.name, "description": a.description or "", "icon": "Brain" if a.agent_type == "deep" else "Bot",
         "app_type": a.app_type or "Productivity", "kind": a.agent_type, "tile": a.icon}
        for a in await get_agent_apps(db, user.id)
    ]
    return orchestrators + agents

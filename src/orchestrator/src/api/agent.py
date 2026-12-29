import logging
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser, actor, bad_request
from src.core.database import get_db
from src.crud.agent import AgentInUse, create_agent, delete_agent, get_agent, get_all_agents, update_agent
from src.crud.api_key import get_api_key
from src.crud.common import OwnershipError
from src.crud.knowledge import get_all_knowledge_bases
from src.crud.mcp_server import get_all_mcp_servers
from src.crud.skill import get_all_skills
from src.models.api_key import CHAT
from src.models.user import User
from src.orchestrator.core.tool_names import ToolNameClash
from src.orchestrator.helpers.utils import reason
from src.orchestrator.llm_agents.ai_agent_generator import generate_agent
from src.orchestrator.tool_check import check_agent_tools
from src.schemas.agent import Agent, AgentCreate, AgentDraft, AgentGenerate, AgentUpdate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/agents", tags=["Agents"])


@router.get("/", response_model=list[Agent])
async def read_all_agents(db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await get_all_agents(db, user.id)


@router.post("/ai-generate", response_model=AgentDraft)
async def ai_generate_agent(body: AgentGenerate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    """Draft an agent from a description with the chosen LLM connection. The draft is not saved."""
    api_key = await get_api_key(db, body.api_key_id, user.id)
    if not api_key or api_key.kind != CHAT:
        raise HTTPException(status_code=400, detail="Unknown model")
    mcp_servers = await get_all_mcp_servers(db, user.id)
    skills = await get_all_skills(db, user.id)
    knowledge_bases = await get_all_knowledge_bases(db, user.id)
    agents = await get_all_agents(db, user.id)
    await db.close()  # the model can take a while
    try:
        return await generate_agent(api_key, body.user_prompt, mcp_servers, skills, knowledge_bases, agents)
    except Exception as error:
        logger.exception("Could not write a draft of an agent with model %r", api_key.name)
        raise HTTPException(status_code=502, detail=f"Agent generation failed: {reason(error)}")


@router.get("/{agent_id}", response_model=Agent)
async def read_agent(agent_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    agent = await get_agent(db, agent_id, user.id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    return agent


@router.post("/", response_model=Agent)
async def create_new_agent(body: AgentCreate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        await check_agent_tools(db, body, user.id)
        agent = await create_agent(db, body.model_dump(), user.id, actor(user))
    except (OwnershipError, ToolNameClash) as error:
        raise bad_request(error)
    logger.info("%s created agent %r (%s)", user.username, agent.name, agent.id)
    return agent


@router.put("/{agent_id}", response_model=Agent)
async def update_existing_agent(agent_id: UUID, body: AgentUpdate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        await check_agent_tools(db, body, user.id, agent_id)
        updated = await update_agent(db, agent_id, body.model_dump(), user.id, actor(user))
    except (OwnershipError, ToolNameClash) as error:
        raise bad_request(error)
    if not updated:
        raise HTTPException(status_code=404, detail="Agent not found")
    logger.info("%s changed agent %r (%s)", user.username, updated.name, agent_id)
    return updated


@router.delete("/{agent_id}")
async def delete_existing_agent(agent_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        success = await delete_agent(db, agent_id, user.id)
    except AgentInUse as error:
        raise HTTPException(status_code=409, detail=str(error))
    except IntegrityError:  # a team took it on at this very moment
        raise HTTPException(status_code=409, detail="A team or deep agent still uses this agent. Take it off there first.")
    if not success:
        raise HTTPException(status_code=404, detail="Agent not found")
    logger.info("%s deleted agent %s", user.username, agent_id)
    return {"message": "Agent deleted successfully"}

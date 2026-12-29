import logging
from uuid import UUID
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import PlainTextResponse
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser, actor
from src.core.database import get_db
from src.crud.api_key import get_api_key
from src.crud.skill import create_skill, delete_skill, get_all_skills, get_skill, get_skill_by_name, update_skill
from src.models.api_key import CHAT
from src.models.user import User
from src.orchestrator.core.skills_service import build_skill_md, parse_skill_upload
from src.orchestrator.helpers.utils import reason
from src.orchestrator.llm_agents.skill_tester import test_skill
from src.schemas.skill import Skill, SkillCreate, SkillTestRequest, SkillTestResponse, SkillUpdate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/skills", tags=["Skills"])
MAX_UPLOAD_BYTES = 5_000_000  # what a zip may hold once unpacked is limited in skills_service


@router.get("/", response_model=list[Skill])
async def list_skills(db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await get_all_skills(db, user.id)


@router.get("/{skill_id}", response_model=Skill)
async def read_skill(skill_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    skill = await get_skill(db, skill_id, user.id)
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    return skill


@router.get("/{skill_id}/skill-md", response_class=PlainTextResponse)
async def read_skill_md(skill_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    skill = await get_skill(db, skill_id, user.id)
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    return build_skill_md(skill.name, skill.description, skill.content)


@router.post("/", response_model=Skill)
async def create(body: SkillCreate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        skill = await create_skill(db, body.model_dump(), user.id, actor(user))
    except IntegrityError:
        raise HTTPException(status_code=409, detail="You already have a skill with that name")
    logger.info("%s created skill %r (%s)", user.username, skill.name, skill.id)
    return skill


@router.post("/import", response_model=Skill)
async def import_skill(file: UploadFile = File(...), db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    """Import a SKILL.md file or a .zip of a skill folder. Text files are kept; binaries are skipped."""
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="The file is larger than 5 MB")
    try:
        # In a thread, so that unpacking a large file doesn't hold up everyone else.
        parsed = await run_in_threadpool(parse_skill_upload, file.filename or "SKILL.md", data)
        body = SkillCreate(name=parsed.name, description=parsed.description, content=parsed.content, files=parsed.files)
    except (ValueError, UnicodeDecodeError) as error:
        raise HTTPException(status_code=400, detail=f"Could not read the skill: {error}")
    if await get_skill_by_name(db, body.name, user.id):
        raise HTTPException(status_code=409, detail=f"You already have a skill named {body.name}")
    skill = await create_skill(db, body.model_dump(), user.id, actor(user))
    logger.info("%s imported skill %r (%s)", user.username, skill.name, skill.id)
    return skill


@router.put("/{skill_id}", response_model=Skill)
async def update(skill_id: UUID, body: SkillUpdate, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        updated = await update_skill(db, skill_id, body.model_dump(), user.id, actor(user))
    except IntegrityError:
        raise HTTPException(status_code=409, detail="You already have a skill with that name")
    if not updated:
        raise HTTPException(status_code=404, detail="Skill not found")
    logger.info("%s changed skill %r (%s)", user.username, updated.name, skill_id)
    return updated


@router.delete("/{skill_id}")
async def delete(skill_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    if not await delete_skill(db, skill_id, user.id):
        raise HTTPException(status_code=404, detail="Skill not found")
    logger.info("%s deleted skill %s", user.username, skill_id)
    return {"message": "Skill deleted successfully"}


@router.post("/{skill_id}/test", response_model=SkillTestResponse)
async def test(skill_id: UUID, body: SkillTestRequest, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    skill = await get_skill(db, skill_id, user.id)
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    api_key = await get_api_key(db, body.api_key_id, user.id)
    if not api_key or api_key.kind != CHAT:
        raise HTTPException(status_code=400, detail="Unknown model")
    await db.close()  # the model can take a while
    try:
        return await test_skill(skill, api_key, body.message)
    except Exception as error:
        logger.exception("The test of skill %r with model %r failed", skill.name, api_key.name)
        raise HTTPException(status_code=502, detail=f"The test run failed: {reason(error)}")

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentSession, CurrentUser
from src.core.config import settings
from src.core.database import get_db
from src.core.security import create_access_token, hash_password, verify_password
from src.crud.session import create_session, delete_session, delete_sessions
from src.crud.user import create_user, get_demo_user, get_user_by_username
from src.models.session import UserSession
from src.models.user import User as DbUser
from src.schemas.user import PasswordChange, Token, User, UserCreate, UserLogin

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["Auth"])


async def _sign_in(db: AsyncSession, user: DbUser) -> Token:
    session = await create_session(db, user)
    access_token = create_access_token(session.id, user.id, user.username, session.expires_at)
    logger.info("%s signed in", user.username)
    return Token(access_token=access_token, expires_in=settings.auth_token_minutes * 60, user=User.model_validate(user))


@router.post("/signup", response_model=Token, status_code=status.HTTP_201_CREATED)
async def signup(body: UserCreate, db: AsyncSession = Depends(get_db)):
    if not settings.allow_signup:
        raise HTTPException(status_code=403, detail="Sign-up is turned off")
    if await get_user_by_username(db, body.username):
        raise HTTPException(status_code=409, detail="That username is taken")
    try:
        user = await create_user(db, body.username, body.password, body.display_name)
    except IntegrityError:
        raise HTTPException(status_code=409, detail="That username is taken")
    logger.info("%s signed up", user.username)
    return await _sign_in(db, user)


@router.post("/login", response_model=Token)
async def login(body: UserLogin, db: AsyncSession = Depends(get_db)):
    user = await get_user_by_username(db, body.username)
    if not user or user.is_demo or not verify_password(body.password, user.password_hash):
        # Not the name they typed if it isn't an account: people type their password there by mistake.
        logger.warning("Sign-in refused for %s", user.username if user else "an unknown username")
        raise HTTPException(status_code=401, detail="Wrong username or password")
    return await _sign_in(db, user)


@router.post("/demo", response_model=Token)
async def demo(db: AsyncSession = Depends(get_db)):
    if not settings.demo_enabled:
        raise HTTPException(status_code=403, detail="The demo account is turned off")
    user = await get_demo_user(db)
    if not user:
        raise HTTPException(status_code=503, detail="The demo account hasn't been created. Run the migrations.")
    return await _sign_in(db, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(db: AsyncSession = Depends(get_db), session: UserSession = CurrentSession):
    """Ends this sign-in only: the same person stays signed in elsewhere, and so do others in the demo."""
    username = session.user.username
    await delete_session(db, session.id)
    logger.info("%s signed out", username)


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(body: PasswordChange, db: AsyncSession = Depends(get_db), session: UserSession = CurrentSession):
    """Also ends the user's other sign-ins, in case someone else knew the old password."""
    user = session.user
    if user.is_demo:
        raise HTTPException(status_code=403, detail="The demo account has no password")
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="That isn't your current password")
    user.password_hash = hash_password(body.new_password)
    await delete_sessions(db, user.id, keep=session.id)
    logger.info("%s changed their password", user.username)


@router.get("/me", response_model=User)
async def me(user: DbUser = CurrentUser):
    return user


@router.get("/config")
async def auth_config():
    return {"allow_signup": settings.allow_signup, "demo_enabled": settings.demo_enabled}

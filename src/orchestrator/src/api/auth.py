from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser
from src.core.config import settings
from src.core.database import get_db
from src.core.security import create_access_token, verify_password
from src.crud.user import create_user, get_demo_user, get_user_by_username, touch_login
from src.models.user import User as DbUser
from src.schemas.user import Token, User, UserCreate, UserLogin

router = APIRouter(prefix="/auth", tags=["Auth"])


def _token(user: DbUser) -> Token:
    access_token, expires_in = create_access_token(user.id, user.username)
    return Token(access_token=access_token, expires_in=expires_in, user=User.model_validate(user))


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
    await touch_login(db, user)
    return _token(user)


@router.post("/login", response_model=Token)
async def login(body: UserLogin, db: AsyncSession = Depends(get_db)):
    user = await get_user_by_username(db, body.username)
    if not user or user.is_demo or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Wrong username or password")
    await touch_login(db, user)
    return _token(user)


@router.post("/demo", response_model=Token)
async def demo(db: AsyncSession = Depends(get_db)):
    if not settings.demo_enabled:
        raise HTTPException(status_code=403, detail="The demo account is turned off")
    user = await get_demo_user(db)
    if not user:
        raise HTTPException(status_code=503, detail="The demo account hasn't been created. Run the migrations.")
    await touch_login(db, user)
    return _token(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(user: DbUser = CurrentUser):
    # Tokens are stateless; the web app drops its cookie.
    return None


@router.get("/me", response_model=User)
async def me(user: DbUser = CurrentUser):
    return user


@router.get("/config")
async def auth_config():
    return {"allow_signup": settings.allow_signup, "demo_enabled": settings.demo_enabled}

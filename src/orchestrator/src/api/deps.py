from fastapi import Depends, HTTPException

from src.core.security import get_current_session, get_current_user
from src.models.user import User

CurrentUser = Depends(get_current_user)
CurrentSession = Depends(get_current_session)


def actor(user: User) -> str:
    return user.username


def bad_request(error: Exception) -> HTTPException:
    return HTTPException(status_code=400, detail=str(error))

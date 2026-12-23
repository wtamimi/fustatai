from fastapi import Depends, HTTPException

from src.core.security import get_current_user
from src.crud.common import OwnershipError
from src.models.user import User

CurrentUser = Depends(get_current_user)


def actor(user: User) -> str:
    return user.username


def bad_request(error: OwnershipError) -> HTTPException:
    return HTTPException(status_code=400, detail=str(error))

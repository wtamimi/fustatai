"""Give an account a new password, for example the one that holds your data from v1.

    uv run scripts/set_password.py v1-owner

Whoever is signed in to that account has to sign in again.
"""
import asyncio
import os
import sys
from getpass import getpass

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.core.database import async_session  # noqa: E402
from src.core.security import hash_password  # noqa: E402
from src.crud.session import delete_sessions  # noqa: E402
from src.crud.user import get_user_by_username  # noqa: E402


async def set_password(username: str, password: str) -> None:
    async with async_session() as session:
        user = await get_user_by_username(session, username)
        if user is None or user.is_demo:
            raise SystemExit(f"There is no account named {username} that signs in with a password.")
        user.password_hash = hash_password(password)
        await delete_sessions(session, user.id)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    new = getpass("New password: ")
    if not 8 <= len(new) <= 128:
        raise SystemExit("Use 8 to 128 characters.")
    if getpass("Again: ") != new:
        raise SystemExit("The two passwords differ.")
    asyncio.run(set_password(sys.argv[1], new))
    print(f"{sys.argv[1]} can sign in with the new password.")

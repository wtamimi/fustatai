"""A sign-in ends when someone signs out, changes the password or turns the demo off."""
import dataclasses
from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
import pytest
from sqlalchemy import text

from src.api import auth as auth_api
from src.core import security
from src.core.auth_secret import get_auth_secret
from src.core.config import DEMO_USER_ID
from src.core.database import async_session


async def sign_in(client, username, password="password123"):
    response = await client.post("/auth/login", json={"username": username, "password": password})
    return {"Authorization": f"Bearer {response.json()['access_token']}"} if response.status_code == 200 else None


async def works(client, headers):
    return (await client.get("/auth/me", headers=headers)).status_code == 200


async def test_signing_out_ends_one_session(client, user):
    first, me = user
    second = await sign_in(client, me["username"])
    assert (await client.post("/auth/logout", headers=first)).status_code == 204
    assert (await client.get("/agents/", headers=first)).status_code == 401
    assert (await client.post("/auth/logout", headers=first)).status_code == 401
    assert await works(client, second)


async def test_demo_visitors_sign_out_one_by_one(client):
    visitors = [{"Authorization": f"Bearer {(await client.post('/auth/demo')).json()['access_token']}"} for _ in range(2)]
    await client.post("/auth/logout", headers=visitors[0])
    assert [await works(client, v) for v in visitors] == [False, True]


async def test_turning_the_demo_off_ends_its_sessions(client, user, monkeypatch):
    mine, _ = user
    demo = {"Authorization": f"Bearer {(await client.post('/auth/demo')).json()['access_token']}"}
    off = dataclasses.replace(security.settings, demo_enabled=False)
    for module in (security, auth_api):
        monkeypatch.setattr(module, "settings", off)
    assert not await works(client, demo) and await works(client, mine)
    assert (await client.post("/auth/demo")).status_code == 403


async def test_a_new_password(client, user):
    here, me = user
    elsewhere = await sign_in(client, me["username"])
    someone = await client.post("/auth/signup", json={"username": f"other_{me['username']}", "password": "password123"})

    async def change(current, new):
        return (await client.post("/auth/password", headers=here, json={"current_password": current, "new_password": new})).status_code

    assert await change("wrong-password", "new-password-1") == 400
    assert await change("password123", "short") == 422
    assert await works(client, elsewhere)
    assert await change("password123", "new-password-1") == 204
    assert await works(client, here) and not await works(client, elsewhere)
    assert await works(client, {"Authorization": f"Bearer {someone.json()['access_token']}"})
    assert await sign_in(client, me["username"]) is None
    assert await sign_in(client, me["username"], "new-password-1")


async def test_the_demo_has_no_password(client):
    demo = {"Authorization": f"Bearer {(await client.post('/auth/demo')).json()['access_token']}"}
    response = await client.post("/auth/password", headers=demo, json={"current_password": "!", "new_password": "new-password-1"})
    assert response.status_code == 403


async def test_the_password_script_ends_sessions(client, user):
    from scripts.set_password import set_password
    headers, me = user
    await set_password(me["username"], "from-the-script")
    assert not await works(client, headers)
    assert await sign_in(client, me["username"], "from-the-script")


@pytest.mark.parametrize("claims", [{}, {"sid": DEMO_USER_ID}, {"sid": "junk"}, {"sid": None}])
async def test_tokens_without_a_session(client, claims):
    """Also those from before the update, which only named the user."""
    token = jwt.encode({"sub": DEMO_USER_ID, "exp": datetime.now(timezone.utc) + timedelta(hours=1)} | claims, get_auth_secret(), algorithm="HS256")
    assert not await works(client, {"Authorization": f"Bearer {token}"})


async def test_sessions_run_out_and_are_cleared(client, user):
    headers, me = user
    async with async_session() as db:
        await db.execute(text("UPDATE auth.session SET expires_at = now() - interval '1 second' WHERE user_id = :u"), {"u": UUID(me["id"])})
        await db.commit()
    assert not await works(client, headers)
    await sign_in(client, me["username"])
    async with async_session() as db:
        assert await db.scalar(text("SELECT count(*) FROM auth.session WHERE user_id = :u"), {"u": UUID(me["id"])}) == 1

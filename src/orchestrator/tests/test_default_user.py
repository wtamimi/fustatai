"""The default user, which scripts/seed.py makes: on a new copy, on an older one, and after someone changed the password."""
from sqlalchemy import text

from scripts.seed import DEFAULT_USER_ID, reset, seed
from src.core.database import async_session
from src.orchestrator.core import knowledge_reader
from tests.helpers import make_agent
from tests.test_sessions import sign_in


async def change(query):
    async with async_session() as db:
        await db.execute(text(query), {"id": DEFAULT_USER_ID})
        await db.commit()


async def without_a_password():
    """As the migrations leave the account, on a new copy and on one that had the demo login."""
    await change("UPDATE auth.user SET password_hash = '!', display_name = 'Demo user' WHERE id = :id")


async def names(client, headers):
    return {agent["name"] for agent in (await client.get("/agents/", headers=headers)).json()}


async def test_the_seed_makes_the_user(client):
    async with async_session() as db:
        await reset(db)
        await db.commit()
    await change("DELETE FROM auth.user WHERE id = :id")
    assert await sign_in(client, "demo", "demo") is None
    await seed()
    headers = await sign_in(client, "demo", "demo")
    me = (await client.get("/auth/me", headers=headers)).json()
    assert (me["username"], me["display_name"]) == ("demo", "FustatAI")
    assert "Note Taker" in await names(client, headers)
    # The sample documents are read when the service starts.
    await knowledge_reader.start_waiting()
    await knowledge_reader.finish_reading()
    [history] = (await client.get("/knowledge-bases/", headers=headers)).json()
    found = await client.post(f"/knowledge-bases/{history['id']}/search", headers=headers, json={"question": "Which dove nested on a tent?"})
    assert found.json()[0]["document"] == "The city of Fustat.md" and "dove" in found.json()[0]["text"]
    await seed()  # and a second time, as a reset


async def test_an_older_copy_keeps_its_agents(client):
    await seed()
    headers = await sign_in(client, "demo", "demo")
    key = (await client.post("/api-keys/", headers=headers, json={"name": "k", "provider_name": "practice", "model_name": "practice"})).json()
    await make_agent(client, headers, key["id"], name="From before")
    await without_a_password()
    for password in ("demo", "!", ""):
        assert await sign_in(client, "demo", password) is None
    await seed(first_time=True)
    headers = await sign_in(client, "demo", "demo")
    assert "From before" in await names(client, headers)
    assert (await client.get("/auth/me", headers=headers)).json()["display_name"] == "FustatAI"


async def test_a_changed_password_stays(client):
    await without_a_password()
    await seed(first_time=True)
    headers = await sign_in(client, "demo", "demo")
    changed = await client.post("/auth/password", headers=headers, json={"current_password": "demo", "new_password": "my-own-password"})
    assert changed.status_code == 204
    for first_time in (True, False):
        await seed(first_time)
        assert await sign_in(client, "demo", "demo") is None
        assert await sign_in(client, "demo", "my-own-password")
    await without_a_password()  # for the tests that sign in after this one

"""Deleting a chat deletes its messages, and only the service picks chat ids."""
import asyncio
import uuid

from sqlalchemy import text

from src.core.database import async_session
from src.crud.thread import delete_leftover_messages
from tests.helpers import make_agent, run
from tests.test_runs import patch_echo, start
from tests.test_sessions import sign_in
from tests.fakes import tool_call

TABLES = ("checkpoints", "checkpoint_blobs", "checkpoint_writes")


async def saved(thread_id):
    async with async_session() as db:
        return [await db.scalar(text(f"SELECT count(*) FROM {t} WHERE thread_id = :t"), {"t": thread_id}) for t in TABLES]


async def chat(client, headers, agent):
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    await run(client, headers, thread_id, agent["id"], "A secret plan")
    return thread_id


async def test_a_deleted_chat_leaves_nothing(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    gone, kept = await chat(client, headers, agent), await chat(client, headers, agent)
    before = await saved(kept)
    assert all(await saved(gone))
    assert (await client.delete(f"/chat/threads/{gone}", headers=headers)).status_code == 200
    assert await saved(gone) == [0, 0, 0] and await saved(kept) == before


async def test_a_chat_deleted_while_it_answers(client, user, api_key, model, monkeypatch):
    calls = patch_echo(monkeypatch)
    headers, _ = user
    _, agent, thread_id = await start(client, headers, api_key, "autonomous")
    model.queue(tool_call("echo", {"text": "hi"}), "Done")
    running = asyncio.create_task(run(client, headers, thread_id, agent["id"], "Hi"))
    while not calls:
        await asyncio.sleep(0.01)
    assert (await client.delete(f"/chat/threads/{thread_id}", headers=headers)).status_code == 200
    await running
    assert await saved(thread_id) == [0, 0, 0]


async def test_old_leftovers_go_and_chats_stay(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    orphan, kept = await chat(client, headers, agent), await chat(client, headers, agent)
    async with async_session() as db:  # as the reset of the samples did before
        await db.execute(text("DELETE FROM runtime.thread WHERE thread_id = :t"), {"t": orphan})
        await db.commit()
        assert all(await saved(orphan))
        await delete_leftover_messages(db)
    assert await saved(orphan) == [0, 0, 0] and all(await saved(kept))


async def test_resetting_the_samples(client, user, api_key, model):
    from scripts.seed import seed
    headers, _ = user
    mine = await chat(client, headers, await make_agent(client, headers, api_key["id"]))
    await seed()
    default = await sign_in(client, "demo", "demo")
    key = (await client.post("/api-keys/", headers=default, json={"name": "k", "provider_name": "openai", "model_name": "m", "secret_key": "x"})).json()
    theirs = await chat(client, default, await make_agent(client, default, key["id"]))
    await seed()
    assert await saved(theirs) == [0, 0, 0] and all(await saved(mine))
    assert (await client.get("/auth/me", headers=default)).status_code == 200
    assert {a["name"] for a in (await client.get("/agents/", headers=default)).json()} >= {"Note Taker", "File Clerk"}


async def test_a_client_cannot_pick_an_id(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    mine, wanted = await chat(client, headers, agent), str(uuid.uuid4())
    for body in ({"thread_id": wanted}, {"thread_id": wanted, "if_exists": "do_nothing"}):
        assert (await client.post("/chat/threads", headers=headers, json=body)).status_code == 400
    response = await client.post(f"/chat/threads/{wanted}/runs/stream", headers=headers, json={
        "assistant_id": agent["id"], "if_not_exists": "create", "input": {"messages": []}})
    assert response.status_code == 404
    # What the LangGraph SDK does with an id it already has.
    again = await client.post("/chat/threads", headers=headers, json={"thread_id": mine, "if_exists": "do_nothing"})
    assert again.json()["thread_id"] == mine
    assert (await client.post("/chat/threads", headers=headers, json={"thread_id": mine})).status_code == 409

"""One run at a time per conversation, edits that land while an agent is being built, and lost connections."""
import asyncio
import time

import psycopg
from langchain_core.tools import tool
from sqlalchemy import text

from src.core.config import settings
from src.core.database import async_session, engine
from src.orchestrator.core import mcp_service
from tests.fakes import tool_call
from tests.helpers import last_values, make_agent, run
from tests.test_mcp_and_generate import make_server

ACCEPT = [{"type": "accept", "args": None}]


def patch_echo(monkeypatch, connect_delay=0.0):
    calls = []

    @tool
    async def echo(text: str) -> str:
        """Repeat the text back."""
        calls.append(text)
        await asyncio.sleep(0.3)
        return f"echo: {text}"

    async def get_server_tools(_server):
        await asyncio.sleep(connect_delay)
        return [echo]

    monkeypatch.setattr(mcp_service, "get_server_tools", get_server_tools)
    return calls


async def start(client, headers, api_key, mode):
    server = await make_server(client, headers, mode)
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": server["id"]}])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    return server, agent, thread_id


async def stream(client, headers, thread_id, agent, **body):
    return await client.post(f"/chat/threads/{thread_id}/runs/stream", headers=headers,
                             json={"assistant_id": agent["id"], "stream_mode": ["values"], **body})


async def test_answers_at_the_same_moment_run_the_tool_once(client, user, api_key, model, monkeypatch):
    headers, _ = user
    calls = patch_echo(monkeypatch)
    _, agent, thread_id = await start(client, headers, api_key, "supervised")
    model.queue(tool_call("echo", {"text": "hi"}), "Done")
    await run(client, headers, thread_id, agent["id"], "echo hi")
    assert calls == []

    responses = await asyncio.gather(*(stream(client, headers, thread_id, agent, command={"resume": ACCEPT}) for _ in range(4)))
    assert sorted(r.status_code for r in responses) == [200, 409, 409, 409]
    assert calls == ["hi"]
    # An answer that comes later finds nothing to approve.
    await stream(client, headers, thread_id, agent, command={"resume": ACCEPT})
    assert calls == ["hi"]
    assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()["status"] == "idle"


async def test_next_message_waits_for_the_run_before_it(client, user, api_key, model, monkeypatch):
    headers, _ = user
    patch_echo(monkeypatch)
    _, agent, thread_id = await start(client, headers, api_key, "autonomous")
    model.queue(tool_call("echo", {"text": "hi"}), "First", "Second")
    message = lambda content: {"messages": [{"type": "human", "content": content}]}
    responses = await asyncio.gather(stream(client, headers, thread_id, agent, input=message("one")),
                                     stream(client, headers, thread_id, agent, input=message("two")))
    assert [r.status_code for r in responses] == [200, 200]
    state = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()
    assert [m["type"] for m in state["values"]["messages"]] == ["human", "ai", "tool", "ai", "human", "ai"]


async def test_claim_of_a_stopped_service_runs_out(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    async with async_session() as db:
        await db.execute(text("UPDATE runtime.thread SET run_id='gone', status='busy', busy_until=now() - interval '1 second' WHERE thread_id=:t"), {"t": thread_id})
        await db.commit()
    model.queue("Hello")
    assert last_values(await run(client, headers, thread_id, agent["id"], "Hi"))["messages"][-1]["content"] == "Hello"


async def test_asks_first_holds_when_set_while_the_agent_is_built(client, user, api_key, model, monkeypatch):
    headers, _ = user
    calls = patch_echo(monkeypatch, connect_delay=0.5)
    server, agent, thread_id = await start(client, headers, api_key, "autonomous")
    building = asyncio.create_task(run(client, headers, thread_id, agent["id"], "hello"))
    await asyncio.sleep(0.25)
    body = {k: server[k] for k in ("name", "transport", "config_json")} | {"mode": "supervised"}
    assert (await client.put(f"/mcp-servers/{server['id']}", headers=headers, json=body)).status_code == 200
    await building

    model.queue(tool_call("echo", {"text": "hi"}))
    await run(client, headers, thread_id, agent["id"], "echo hi")
    assert calls == []
    assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()["status"] == "interrupted"


async def test_tool_server_down_frees_the_conversation(client, user, api_key, model):
    headers, _ = user
    server = (await client.post("/mcp-servers/", headers=headers, json={
        "name": "Down", "transport": "http", "config_json": {"url": "http://127.0.0.1:1/mcp"}})).json()
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": server["id"]}])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    events = await run(client, headers, thread_id, agent["id"], "Hi")
    assert events[-1][0] == "error" and "TaskGroup" not in events[-1][1]["message"]
    assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()["status"] == "idle"


async def test_chats_survive_lost_connections(client, user, api_key, model, checkpointer):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue("One", "Two")
    await run(client, headers, thread_id, agent["id"], "Hi")

    async def use():
        async with checkpointer.conn.connection():
            await asyncio.sleep(0.2)

    await asyncio.gather(*(use() for _ in range(10)))  # as after a busy moment: ten idle connections
    with psycopg.connect(settings.checkpointer_conninfo, autocommit=True) as admin:
        admin.execute("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()")
    started = time.monotonic()
    events = await run(client, headers, thread_id, agent["id"], "Still there?")
    assert time.monotonic() - started < 5
    assert last_values(events)["messages"][-1]["content"] == "Two"


async def test_streaming_holds_no_database_connection(client, user, api_key, model, monkeypatch):
    headers, _ = user
    patch_echo(monkeypatch, connect_delay=0.5)
    _, agent, thread_id = await start(client, headers, api_key, "autonomous")
    await asyncio.sleep(0.1)
    task = asyncio.create_task(run(client, headers, thread_id, agent["id"], "Hi"))
    await asyncio.sleep(0.3)
    in_use = engine.pool.checkedout()
    await task
    assert in_use == 0


async def test_many_chats_opened_at_once(client, user, api_key, model):
    headers, _ = user
    agents = [await make_agent(client, headers, api_key["id"], name=f"Helper {i}") for i in range(30)]
    threads = [(await client.post("/chat/threads", headers=headers, json={"metadata": {"assistant_id": agent["id"]}})).json()
               for agent in agents]
    started = time.monotonic()
    responses = await asyncio.gather(*(client.get(f"/chat/threads/{t['thread_id']}/state", headers=headers) for t in threads),
                                     *(client.post(f"/chat/threads/{t['thread_id']}/history", headers=headers, json={}) for t in threads))
    assert {r.status_code for r in responses} == {200}
    assert time.monotonic() - started < 20


async def test_a_late_answer_does_not_settle_the_next_request(client, user, api_key, model, monkeypatch):
    headers, _ = user
    calls = patch_echo(monkeypatch)
    _, agent, thread_id = await start(client, headers, api_key, "supervised")
    model.queue(tool_call("echo", {"text": "one"}), tool_call("echo", {"text": "two"}, "call-2"), "Done")
    await run(client, headers, thread_id, agent["id"], "go")
    waiting = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()["interrupts"]
    answer = {"resume": {waiting[0]["id"]: ACCEPT}}
    await stream(client, headers, thread_id, agent, command=answer)
    await stream(client, headers, thread_id, agent, command=answer)  # again, e.g. from a second tab
    assert calls == ["one"]
    state = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()
    assert [i["value"][0]["action_request"]["args"] for i in state["interrupts"]] == [{"text": "two"}]
    assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()["status"] == "interrupted"

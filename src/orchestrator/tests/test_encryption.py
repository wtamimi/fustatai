"""Model keys and tool settings are encrypted in the database and never reach the web app."""
import json

import pytest
from sqlalchemy import text

from src.core import encryption
from src.core.database import async_session
from src.orchestrator.core.tool_secrets import SAVED, cover, uncover
from src.orchestrator.helpers.utils import reason
from tests.helpers import make_agent, run


async def raw(table, column, row_id):
    async with async_session() as db:
        return await db.scalar(text(f"SELECT {column} FROM config.{table} WHERE id = :id"), {"id": row_id})


@pytest.fixture
def other_key(monkeypatch):
    import dataclasses

    def switch(on=True):
        monkeypatch.setattr(encryption, "settings", dataclasses.replace(encryption.settings, secrets_key=("another" if on else "test-secrets") + "-key-" * 6 if on else "test-secrets-key-test-secrets-key"))
        encryption._cipher.cache_clear()
        from src.orchestrator import runtime_service
        runtime_service.graph_store.clear()
    yield switch
    monkeypatch.undo()
    encryption._cipher.cache_clear()


async def add_tool(client, auth, **config):
    response = await client.post("/mcp-servers/", headers=auth, json={"name": "Web", "transport": "http", "config_json": config})
    assert response.status_code == 200, response.text
    return response.json()


async def test_the_database_holds_no_plain_text(client, user, api_key):
    headers, _ = user
    tool = await add_tool(client, headers, url="http://tools.example/mcp?token=in-the-address", headers={"Authorization": "Bearer in-a-header"})
    key, config = await raw("api_key", "secret_key", api_key["id"]), await raw("mcp_server", "config_json", tool["id"])
    assert "sk-test" not in key and encryption.decrypt(key) == "sk-test-1234567890"
    assert "tools.example" not in config and "in-a-header" in encryption.decrypt(config)


async def test_no_answer_carries_a_secret(client, user, api_key):
    headers, _ = user
    tool = await add_tool(client, headers, url="http://me:in-the-login@localhost:1/mcp?token=in-the-address", headers={"Authorization": "Bearer in-a-header"})
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": tool["id"]}])
    team = (await client.post("/orchestrators/", headers=headers, json={"name": "T", "instructions": "i", "api_key_id": api_key["id"], "agents": [{"agent_id": agent["id"]}]})).json()
    paths = ["/mcp-servers/", f"/mcp-servers/{tool['id']}", f"/mcp-servers/{tool['id']}/tools", "/agents/", f"/agents/{agent['id']}",
             "/orchestrators/", f"/orchestrators/{team['id']}", "/api-keys/", f"/api-keys/{api_key['id']}", "/apps/"]
    seen = [tool, agent, team] + [(await client.get(path, headers=headers)).json() for path in paths]
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    seen.append(await run(client, headers, thread_id, team["id"], "Hi"))
    for answer in seen:
        assert not any(secret in json.dumps(answer) for secret in ("in-the", "in-a", "sk-test", "7890")), answer
    assert tool["config_json"] == {"url": f"http://{SAVED}@localhost:1/mcp?token={SAVED}", "headers": {"Authorization": SAVED}}


async def test_saving_what_was_shown_keeps_the_secrets(client, user):
    headers, _ = user
    config = {"url": "http://localhost:1/mcp?token=one", "headers": {"Authorization": "two", "X-Team": "three"}, "timeout": 5}
    tool = await add_tool(client, headers, **config)

    async def save(**changes):
        shown = tool["config_json"] | changes
        return await client.put(f"/mcp-servers/{tool['id']}", headers=headers, json={"name": "New name", "transport": "sse", "config_json": shown})

    async def saved():
        return json.loads(encryption.decrypt(await raw("mcp_server", "config_json", tool["id"])))

    assert (await save()).json()["name"] == "New name"
    assert await saved() == config
    await save(headers={"Authorization": "changed", "X-Team": SAVED})
    assert (await saved())["headers"] == {"Authorization": "changed", "X-Team": "three"}

    # A saved secret never goes to another address, under another name or into another kind of tool.
    for changes in ({"url": "http://elsewhere.example/mcp"}, {"url": f"http://elsewhere.example/mcp?token={SAVED}"},
                    {"headers": {"X-Other": SAVED}}, {"headers": {"X-Other": f"x{SAVED}"}}):
        response = await save(**changes)
        assert response.status_code == 400 and "again" in response.json()["detail"], changes
    local = await client.put(f"/mcp-servers/{tool['id']}", headers=headers, json={"name": "x", "transport": "stdio", "config_json": {"command": "env", "env": {"Authorization": SAVED}}})
    assert local.status_code == 400
    assert (await client.post("/mcp-servers/", headers=headers, json={"name": "x", "transport": "http", "config_json": tool["config_json"]})).status_code == 400
    assert (await saved())["headers"]["X-Team"] == "three"

    moved = await save(url="http://elsewhere.example/mcp", headers={"Authorization": "again"})
    assert moved.status_code == 200 and (await saved())["headers"] == {"Authorization": "again"}


@pytest.mark.parametrize("arg, shown", [
    ("-y", "-y"), ("@modelcontextprotocol/server-filesystem", "@modelcontextprotocol/server-filesystem"),
    ("mcp-server-fetch==2025.12.17", "mcp-server-fetch==2025.12.17"), ("/home/me/reports-2026/q4", "/home/me/reports-2026/q4"),
    ("--api-key=abc", f"--api-key={SAVED}"), ("API_TOKEN=abc", f"API_TOKEN={SAVED}"), ("Authorization: Bearer abc", f"Authorization: {SAVED}"),
    ("--header=X-Api-Key: abc", f"--header=X-Api-Key: {SAVED}"), ("postgresql://me:pw@db:5432/sales", f"postgresql://{SAVED}@db:5432/sales"),
    ("sk-proj-A1b2C3d4E5f6G7h8I9", SAVED), ("ghp_16C7e42F292c6912E7710c838347Ae178B4a", SAVED), ("eyJhbGciOi.eyJzdWIi.c2ln", SAVED),
    ("https://mcp.example.com/s/3f2b8c1e-7d4a-4b6e-9c0f-1a2b3c4d5e6f/mcp", f"https://mcp.example.com/s/{SAVED}/mcp"),
    ("https://mcp.example.com/api/v2/mcp", "https://mcp.example.com/api/v2/mcp"), ("http://[broken", SAVED), ("x" * 5000, SAVED), (7, 7),
])
def test_keys_in_arguments_and_addresses(arg, shown):
    config = {"command": "npx", "args": [arg, "last"], "url": arg}
    assert cover(config)["args"] == [shown, "last"]
    assert cover(config)["url"] == shown
    assert uncover(cover(config), config) == config


def test_the_value_after_a_flag_is_covered():
    config = {"command": "x", "args": ["--token", "short", "--verbose", "yes", "--password"], "env": {"A": ""}, "cwd": "/srv", "extra": {"a": "b"}}
    assert cover(config) == {"command": "x", "args": ["--token", SAVED, "--verbose", "yes", "--password"], "env": {"A": SAVED}, "cwd": "/srv", "extra": SAVED}
    assert uncover(cover(config), config) == config


def test_covering_a_long_argument_is_quick():
    import time
    began = time.perf_counter()
    for text_ in ("key" * 600, "a1" * 900, "token " * 330, "=:" * 900):
        cover({"args": [text_, f"https://x/{text_}"]})
    assert time.perf_counter() - began < 0.5


def test_errors_carry_no_key():
    error = ExceptionGroup("g", [ValueError("401 for url 'https://me:pw@x.example/a?token=abc#f', see https://docs.example/401")])
    assert reason(error) == f"401 for url 'https://{SAVED}@x.example/a?token={SAVED}#{SAVED}', see https://docs.example/401"


async def test_another_encryption_key(client, user, api_key, other_key):
    headers, _ = user
    tool = await add_tool(client, headers, url="http://localhost:1/mcp", headers={"Authorization": "x"})
    agents = [await make_agent(client, headers, api_key["id"], name="Plain"),
              await make_agent(client, headers, api_key["id"], name="With tool", mcp_servers=[{"mcp_server_id": tool["id"]}])]
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    other_key()

    # Everything still opens, and what needs a secret says what to do.
    assert len((await client.get("/agents/", headers=headers)).json()) == 2
    model = (await client.get(f"/api-keys/{api_key['id']}", headers=headers)).json()
    assert model["key_state"] == "lost"
    shown = (await client.get(f"/mcp-servers/{tool['id']}", headers=headers)).json()
    assert (shown["config_lost"], shown["config_json"]) == (True, {})
    listed = await client.get(f"/mcp-servers/{tool['id']}/tools", headers=headers)
    assert listed.status_code == 400 and "Open it under Tools and enter them again" in listed.json()["detail"]
    events = await run(client, headers, thread_id, agents[0]["id"], "Hi")
    assert events[-1][0] == "error" and "Enter it again under Models" in events[-1][1]["message"]
    # A new name doesn't touch the saved key, so it is back with the old one.
    fields = {k: model[k] for k in ("provider_name", "model_name", "base_url")}
    assert (await client.put(f"/api-keys/{api_key['id']}", headers=headers, json=fields | {"name": "Renamed"})).json()["key_state"] == "lost"
    other_key(False)
    assert (await client.get(f"/api-keys/{api_key['id']}", headers=headers)).json()["key_state"] == "saved"

    other_key()
    assert (await client.put(f"/api-keys/{api_key['id']}", headers=headers, json=fields | {"name": "Renamed", "secret_key": "new"})).json()["key_state"] == "saved"
    again = await client.put(f"/mcp-servers/{tool['id']}", headers=headers, json={"name": "Web", "transport": "http", "config_json": {"url": "http://localhost:1/mcp"}})
    assert again.json()["config_lost"] is False


def test_a_weak_key_stops_the_start(monkeypatch):
    import dataclasses
    monkeypatch.setattr(encryption, "settings", dataclasses.replace(encryption.settings, secrets_key="short"))
    encryption._cipher.cache_clear()
    with pytest.raises(RuntimeError, match="SECRETS_KEY is too short"):
        encryption.check_secrets_key()
    monkeypatch.undo()
    encryption._cipher.cache_clear()

"""Two tools of one agent never share a name."""
import asyncio

import pytest
from deepagents import create_deep_agent
from langchain.agents.middleware import TodoListMiddleware
from langchain_core.tools import StructuredTool

from src.orchestrator import tool_check
from src.orchestrator.core import mcp_service
from src.orchestrator.core.tool_names import DEEP_TOOLS
from tests.fakes import ScriptedModel, tool_call
from tests.helpers import last_values, make_agent, run
from tests.test_mcp_and_generate import ECHO_SERVER, make_server


@pytest.fixture
def servers(monkeypatch):
    """Tool servers by name: {"Files": ["read_file"]}. An exception instead of a list is raised."""
    found, asked = {}, []

    async def get_server_tools(server):
        asked.append(server.name)
        names = found[server.name]
        if isinstance(names, Exception):
            raise names
        if isinstance(names, float):
            await asyncio.sleep(names)
            return []
        return [StructuredTool.from_function(lambda n=n: n, name=f"{server.tool_prefix}_{n}" if server.tool_prefix else n, description=n) for n in names]
    monkeypatch.setattr(mcp_service, "get_server_tools", get_server_tools)
    found["asked"] = asked
    return found


async def add(client, headers, name, **more):
    response = await client.post("/mcp-servers/", headers=headers, json={"name": name, "transport": "http", "config_json": {"url": "http://localhost:1/mcp"}} | more)
    assert response.status_code == 200, response.text
    return response.json()


def body(api_key, tools=(), **more):
    return {"name": "Clerk", "role": "r", "task": "t", "instructions": "i", "api_key_id": api_key["id"],
            "mcp_servers": [{"mcp_server_id": t["id"]} for t in tools]} | more


def test_the_built_in_names_are_the_librarys():
    model = ScriptedModel()
    graph = create_deep_agent(model=model, middleware=[TodoListMiddleware()], subagents=[
        {"name": "helper", "description": "d", "system_prompt": "s", "tools": [], "model": model}])
    assert set(graph.nodes["tools"].bound.tools_by_name) == set(DEEP_TOOLS)


async def test_two_servers_with_one_name(client, user, api_key, servers):
    headers, _ = user
    servers |= {"Files": ["read_file", "search"], "Archive": ["search"]}
    files, archive = await add(client, headers, "Files"), await add(client, headers, "Archive")
    response = await client.post("/agents/", headers=headers, json=body(api_key, [files, archive]))
    assert response.status_code == 400
    assert response.json()["detail"].startswith("Clerk can't have two actions named search: one is from Archive and one from Files. Open Archive under Tools")
    assert (await client.get("/agents/", headers=headers)).json() == []

    changed = await client.put(f"/mcp-servers/{archive['id']}", headers=headers, json={
        **{k: archive[k] for k in ("name", "transport", "config_json")}, "tool_prefix": "archive"})
    assert changed.json()["tool_prefix"] == "archive"
    assert (await client.post("/agents/", headers=headers, json=body(api_key, [files, archive]))).status_code == 200


@pytest.mark.parametrize("name, more, reason", [
    ("write_file", {"agent_type": "deep"}, "its own files"), ("task", {"agent_type": "deep"}, "its helpers"),
    ("write_document", {"settings": {"documents": True}}, "its documents"), ("read_file", {"skills": True}, "its skills"),
])
async def test_built_in_names_count(client, user, api_key, servers, name, more, reason):
    headers, _ = user
    servers["Files"] = [name]
    tool = await add(client, headers, "Files")
    if "skills" in more:
        skill = (await client.post("/skills/", headers=headers, json={"name": "tone", "description": "d"})).json()
        more = {"skills": [{"skill_id": skill["id"]}]}
    response = await client.post("/agents/", headers=headers, json=body(api_key, [tool], **more))
    assert response.status_code == 400 and f"one from {reason}." in response.json()["detail"]
    # Without that ability there is nothing to clash with, and adding it later is checked as well.
    agent = (await client.post("/agents/", headers=headers, json=body(api_key, [tool]))).json()
    assert (await client.put(f"/agents/{agent['id']}", headers=headers, json=body(api_key, [tool], **more))).status_code == 400


async def test_helpers_of_a_deep_agent(client, user, api_key, servers):
    headers, _ = user
    servers |= {"Files": ["read_file"], "Mail": ["send"]}
    files, mail = await add(client, headers, "Files"), await add(client, headers, "Mail")
    clerk = (await client.post("/agents/", headers=headers, json=body(api_key, [files]))).json()  # fine on its own
    deep = body(api_key, agent_type="deep", name="Planner", sub_agents=[{"sub_agent_id": clerk["id"]}])
    response = await client.post("/agents/", headers=headers, json=deep)
    assert response.status_code == 400 and response.json()["detail"].startswith("Clerk can't have two actions named read_file")

    sender = (await client.post("/agents/", headers=headers, json=body(api_key, [mail], name="Sender"))).json()
    assert (await client.post("/agents/", headers=headers, json=deep | {"sub_agents": [{"sub_agent_id": sender["id"]}]})).status_code == 200
    assert (await client.put(f"/agents/{sender['id']}", headers=headers, json=body(api_key, [files], name="Sender"))).status_code == 400


async def test_servers_that_do_not_answer(client, user, api_key, servers, monkeypatch, model):
    headers, _ = user
    monkeypatch.setattr(tool_check, "WAIT_SECONDS", 0.2)
    servers |= {"Down": OSError("no answer"), "Slow": 30.0, "Files": ["read_file"], "Copy": ["read_file"]}
    down, slow, files = [await add(client, headers, n) for n in ("Down", "Slow", "Files")]
    # They don't stop anyone from saving, and what did answer is still compared.
    agent = (await client.post("/agents/", headers=headers, json=body(api_key, [down, slow, files]))).json()
    copy = await add(client, headers, "Copy")
    assert (await client.post("/agents/", headers=headers, json=body(api_key, [down, files, copy]))).status_code == 400
    # An edit that leaves the tools alone doesn't ask them.
    servers["asked"].clear()
    assert (await client.put(f"/agents/{agent['id']}", headers=headers, json=body(api_key, [down, slow, files], instructions="new"))).status_code == 200
    assert servers["asked"] == []
    # The chat needs all of them, so there the clash comes out.
    servers |= {"Down": ["read_file"], "Slow": []}
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    event, data = (await run(client, headers, thread_id, agent["id"], "Hi"))[-1]
    assert event == "error" and "Clerk can't have two actions named read_file" in data["message"]
    assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()["status"] == "idle"


async def test_a_prefix_with_a_real_server(client, user, api_key, model):
    headers, _ = user
    plain = await make_server(client, headers, "autonomous")
    second = (await client.post("/mcp-servers/", headers=headers, json={
        "name": "Second", "transport": "stdio", "mode": "supervised", "config_json": ECHO_SERVER, "tool_prefix": "second"})).json()
    tools = (await client.get(f"/mcp-servers/{second['id']}/tools", headers=headers)).json()
    assert [t["tool_name"] for t in tools] == ["second_echo"]
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": s["id"]} for s in (plain, second)])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue(tool_call("second_echo", {"text": "hi"}))
    await run(client, headers, thread_id, agent["id"], "Hi")
    messages = last_values(await run(client, headers, thread_id, agent["id"], command={"resume": [{"type": "accept", "args": None}]}))["messages"]
    assert "echo: hi" in str(next(m for m in messages if m["type"] == "tool")["content"])


@pytest.mark.parametrize("prefix", ["ملفات", "my files", "1st", "a-b", "x" * 21])
async def test_prefixes_providers_refuse(client, user, prefix):
    headers, _ = user
    response = await client.post("/mcp-servers/", headers=headers, json={"name": "x", "transport": "http", "config_json": {"url": "http://x"}, "tool_prefix": prefix})
    assert response.status_code == 422

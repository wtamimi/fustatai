"""Agents that belong to a team or a deep agent: deleting them, and what they are called."""
import re

import pytest

from src.orchestrator.core.agent_ids import ask_tool_name
from tests.fakes import tool_call
from tests.helpers import ask, key, last_values, make_agent, run

# OpenAI, Anthropic, Groq and Gemini all accept this. Gemini also wants a letter or underscore first.
ACCEPTED = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$")


async def make_team(client, headers, api_key, agents, name="Boss"):
    response = await client.post("/orchestrators/", headers=headers, json={
        "name": name, "description": "d", "instructions": "i", "api_key_id": api_key["id"], "agents": [{"agent_id": a["id"]} for a in agents]})
    assert response.status_code == 200, response.text
    return response.json()


async def test_a_used_agent_is_not_deleted(client, user, api_key):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"], name="كاتب المحاضر")
    team = await make_team(client, headers, api_key, [agent], "Launch Team")
    other = await make_team(client, headers, api_key, [agent], "Office")
    deep = await make_agent(client, headers, api_key["id"], name="Planner", agent_type="deep", sub_agents=[{"sub_agent_id": agent["id"]}])

    async def delete():
        return await client.delete(f"/agents/{agent['id']}", headers=headers)

    refused = await delete()
    assert refused.status_code == 409
    assert refused.json()["detail"] == ("كاتب المحاضر is still used by the team Launch Team, the team Office and the deep agent Planner. "
                                        "Take it off there first.")
    kept = (await client.get(f"/orchestrators/{team['id']}", headers=headers)).json()
    assert [a["agent_id"] for a in kept["agents"]] == [agent["id"]]

    # A team or a deep agent can go, and its agents stay.
    for path in (f"/orchestrators/{team['id']}", f"/orchestrators/{other['id']}", f"/agents/{deep['id']}"):
        assert (await client.delete(path, headers=headers)).status_code == 200
    assert (await delete()).status_code == 200


async def test_the_database_refuses_too(client, user, api_key, monkeypatch):
    """When a team takes the agent on between the check and the delete."""
    from src.crud import agent as crud

    async def nobody(*_):
        return []
    monkeypatch.setattr(crud, "_users_of", nobody)
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    await make_team(client, headers, api_key, [agent])
    assert (await client.delete(f"/agents/{agent['id']}", headers=headers)).status_code == 409


@pytest.fixture
def bound(model, monkeypatch):
    """The names of the tools each model call could use."""
    seen = []
    monkeypatch.setattr(type(model), "bind_tools", lambda self, tools, **_: seen.append(
        [t["name"] if isinstance(t, dict) else t.name for t in tools]) or self)
    return seen


async def test_any_name_works_in_a_team(client, user, api_key, model, bound):
    headers, _ = user
    names = ["كاتب المحاضر", "كاتب المحاضر", "报告", "Ünïcode & co.", "9 to 5", "x" * 150]
    agents = [await make_agent(client, headers, api_key["id"], name=name, description="d") for name in names]
    team = await make_team(client, headers, api_key, agents, "الفريق")
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue(tool_call(ask(agents[1]), {"task": "write"}), "كتبت المحضر", "تم")
    messages = last_values(await run(client, headers, thread_id, team["id"], "اكتب المحضر"))["messages"]

    assert len(set(bound[0])) == len(names)
    assert all(ACCEPTED.match(name) for name in bound[0]), bound[0]
    result = next(m for m in messages if m["type"] == "tool")
    assert (result["content"], result["artifact"]["agent"]) == ("كتبت المحضر", names[1])
    assert all(ACCEPTED.match(m["name"]) for m in messages if m["type"] == "ai" and m["name"])
    prompt = model.calls[0][0].text
    assert all(f"**{a['name']}** (`{ask(a)}`)" in prompt for a in agents)


async def test_helpers_with_one_name_stay_apart(client, user, api_key, model):
    headers, _ = user
    twins = [await make_agent(client, headers, api_key["id"], name="مساعد", description=d, instructions=f"I am {d}") for d in ("first", "second")]
    deep = await make_agent(client, headers, api_key["id"], name="المخطط", agent_type="deep", sub_agents=[{"sub_agent_id": t["id"]} for t in twins])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    for i, twin in enumerate(twins):
        model.queue(tool_call("task", {"description": "go", "subagent_type": key(twin)}, f"c{i}"), f"from {i}", "ok")
        messages = last_values(await run(client, headers, thread_id, deep["id"], "Go"))["messages"]
        assert f"from {i}" in str([m for m in messages if m["type"] == "tool"][-1]["content"])
    assert any("I am first" in call[0].text for call in model.calls) and any("I am second" in call[0].text for call in model.calls)


async def test_a_new_name_keeps_the_same_tool(client, user, api_key):
    from src.core.database import async_session
    from src.crud.agent import get_agent
    headers, me = user
    created = await make_agent(client, headers, api_key["id"])
    async with async_session() as db:
        before = ask_tool_name(await get_agent(db, created["id"], me["id"]))
    body = {k: created[k] for k in ("role", "task", "instructions", "api_key_id")} | {"name": "Renamed"}
    assert (await client.put(f"/agents/{created['id']}", headers=headers, json=body)).status_code == 200
    async with async_session() as db:
        assert ask_tool_name(await get_agent(db, created["id"], me["id"])) == before == ask(created)


async def test_an_approval_from_before_the_update_ends_well(client, user, api_key, model):
    """A chat that was waiting when agents were still called by their names."""
    from tests.test_approvals import supervised_agent
    headers, _ = user
    worker = await supervised_agent(client, headers, api_key, name="Echoer")
    team = await make_team(client, headers, api_key, [worker])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue(tool_call("ask_echoer", {"task": "echo hi"}, "o1"), "Sorry, asking again is needed")
    messages = last_values(await run(client, headers, thread_id, team["id"], "go"))["messages"]
    assert "not a valid tool" in next(m for m in messages if m["type"] == "tool")["content"]
    assert messages[-1]["content"].startswith("Sorry")

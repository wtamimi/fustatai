"""Human approval of tool calls: the four decisions, alone, in a team, and several at once."""

import pytest
from langchain_core.messages import AIMessage

from tests.fakes import tool_call
from tests.helpers import ask, last_values, make_agent, run
from tests.test_mcp_and_generate import make_server

DECISIONS = {
    "accept": ({"type": "accept", "args": None}, "echo: hi", {"decision": "accept"}),
    "edit": ({"type": "edit", "args": {"action": "echo", "args": {"text": "edited"}}}, "echo: edited",
             {"decision": "edit", "args": {"text": "edited"}}),
    "response": ({"type": "response", "args": "Use the archive"}, "Use the archive", {"decision": "response"}),
    "ignore": ({"type": "ignore", "args": None}, "declined", {"decision": "ignore"}),
}


async def supervised_agent(client, headers, api_key, **overrides):
    server = await make_server(client, headers, "supervised")
    return await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": server["id"]}], **overrides)


async def new_thread(client, headers):
    return (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]


async def pending(client, headers, thread_id) -> list[dict]:
    """The requests the thread list reports, as the Home page reads them."""
    found = (await client.post("/chat/threads/search", headers=headers, json={"status": "interrupted"})).json()
    thread = next((t for t in found if t["thread_id"] == thread_id), None)
    return [i for task in thread["interrupts"].values() for i in task] if thread else []


@pytest.mark.parametrize("kind", DECISIONS)
async def test_each_decision(client, user, api_key, model, kind):
    headers, _ = user
    decision, result, artifact = DECISIONS[kind]
    agent = await supervised_agent(client, headers, api_key)
    thread_id = await new_thread(client, headers)
    model.queue(tool_call("echo", {"text": "hi"}))
    await run(client, headers, thread_id, agent["id"], "echo hi")
    [request] = await pending(client, headers, thread_id)
    assert request["value"][0]["agent"] == "Helper"

    model.queue("Finished")
    events = await run(client, headers, thread_id, agent["id"], command={"resume": {request["id"]: [decision]}})
    messages = last_values(events)["messages"]
    tool = next(m for m in messages if m["type"] == "tool")
    assert result in str(tool["content"])
    if kind in ("response", "ignore"):
        assert "echo:" not in str(tool["content"])
    assert tool["artifact"] == artifact
    assert messages[-1]["content"] == "Finished"
    assert await pending(client, headers, thread_id) == []


@pytest.mark.parametrize("kind", DECISIONS)
async def test_each_decision_inside_a_team(client, user, api_key, model, kind):
    headers, _ = user
    decision, result, artifact = DECISIONS[kind]
    worker = await supervised_agent(client, headers, api_key, name="Echoer")
    team = (await client.post("/orchestrators/", headers=headers, json={
        "name": "Boss", "description": "d", "instructions": "i", "api_key_id": api_key["id"], "agents": [{"agent_id": worker["id"]}],
    })).json()
    thread_id = await new_thread(client, headers)
    model.queue(tool_call(ask(worker), {"task": "echo hi"}, "o1"), tool_call("echo", {"text": "hi"}, "w1"))
    await run(client, headers, thread_id, team["id"], "please echo")
    [request] = await pending(client, headers, thread_id)
    assert request["value"][0]["agent"] == "Echoer"

    model.queue("Echoer done", "All done")
    events = await run(client, headers, thread_id, team["id"], command={"resume": {request["id"]: [decision]}})
    # What the worker's model saw after the decision.
    seen = [m for call in model.calls for m in call if m.type == "tool" and m.name == "echo"]
    assert result in str(seen[-1].content)
    assert seen[-1].artifact == artifact
    messages = last_values(events)["messages"]
    assert messages[-1]["content"] == "All done"
    assert await pending(client, headers, thread_id) == []


async def test_several_requests_at_once(client, user, api_key, model):
    headers, _ = user
    agent = await supervised_agent(client, headers, api_key)
    thread_id = await new_thread(client, headers)
    calls = [{"name": "echo", "args": {"text": t}, "id": t, "type": "tool_call"} for t in ("one", "two")]
    model.queue(AIMessage(content="", tool_calls=calls))
    await run(client, headers, thread_id, agent["id"], "echo twice")
    requests = {i["value"][0]["action_request"]["args"]["text"]: i["id"] for i in await pending(client, headers, thread_id)}
    assert set(requests) == {"one", "two"}

    # Answering one leaves the other waiting.
    model.queue("Both handled")
    await run(client, headers, thread_id, agent["id"], command={"resume": {requests["two"]: [{"type": "ignore", "args": None}]}})
    left = await pending(client, headers, thread_id)
    assert [i["id"] for i in left] == [requests["one"]]
    state = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()
    assert [i["id"] for t in state["tasks"] for i in t["interrupts"]] == [requests["one"]]

    events = await run(client, headers, thread_id, agent["id"], command={"resume": {requests["one"]: [{"type": "accept", "args": None}]}})
    messages = last_values(events)["messages"]
    tools = {m["tool_call_id"]: m["artifact"]["decision"] for m in messages if m["type"] == "tool"}
    assert tools == {"one": "accept", "two": "ignore"}
    assert messages[-1]["content"] == "Both handled"

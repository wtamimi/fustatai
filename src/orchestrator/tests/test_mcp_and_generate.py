import sys
from pathlib import Path

from tests.fakes import tool_call
from tests.helpers import ask, last_values, make_agent, run

ECHO_SERVER = {"command": sys.executable, "args": [str(Path(__file__).with_name("mcp_echo_server.py"))]}


async def make_server(client, headers, mode):
    response = await client.post("/mcp-servers/", headers=headers, json={
        "name": f"Echo {mode}", "description": "Echoes text", "transport": "stdio", "mode": mode, "config_json": ECHO_SERVER,
    })
    assert response.status_code == 200, response.text
    return response.json()


async def test_mcp_tools_listing(client, user):
    headers, _ = user
    server = await make_server(client, headers, "autonomous")
    tools = (await client.get(f"/mcp-servers/{server['id']}/tools", headers=headers)).json()
    assert tools == [{"tool_name": "echo", "tool_description": "Repeat the text back."}]


async def test_autonomous_mcp_tool(client, user, api_key, model):
    headers, _ = user
    server = await make_server(client, headers, "autonomous")
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": server["id"]}])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue(tool_call("echo", {"text": "hi"}), "It said hi")
    events = await run(client, headers, thread_id, agent["id"], "echo hi")
    tool = next(m for m in last_values(events)["messages"] if m["type"] == "tool")
    assert "echo: hi" in str(tool["content"])


async def test_supervised_mcp_tool_waits_for_approval(client, user, api_key, model):
    headers, _ = user
    server = await make_server(client, headers, "supervised")
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": server["id"]}])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]

    model.queue(tool_call("echo", {"text": "hi"}))
    events = await run(client, headers, thread_id, agent["id"], "echo hi")
    interrupts = [data["__interrupt__"] for e, data in events if e == "values" and "__interrupt__" in data]
    assert interrupts, events
    request = interrupts[0][0]["value"][0]
    assert request["action_request"] == {"action": "echo", "args": {"text": "hi"}}
    assert request["config"]["allow_accept"] is True

    thread = (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()
    assert thread["status"] == "interrupted"
    state = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()
    assert state["tasks"][0]["interrupts"]

    model.queue("Approved and done")
    events = await run(client, headers, thread_id, agent["id"], command={"resume": [{"type": "accept", "args": None}]})
    messages = last_values(events)["messages"]
    assert "echo: hi" in str(next(m for m in messages if m["type"] == "tool")["content"])
    assert messages[-1]["content"] == "Approved and done"


async def test_ai_generate_returns_a_draft(client, user, api_key, model):
    headers, _ = user
    server = await make_server(client, headers, "autonomous")
    skill = (await client.post("/skills/", headers=headers, json={"name": "tone", "description": "Polite tone"})).json()
    model.structured = {
        "name": "Support Bot", "description": "Answers customer questions", "role": "Support agent",
        "task": "Answer tickets", "instructions": ["Read the ticket", "Answer politely"], "agent_type": "standard",
        "mcp_server_names": ["echo autonomous", "missing"], "skill_names": ["tone"], "sub_agent_names": [],
    }
    response = await client.post("/agents/ai-generate", headers=headers,
                                 json={"user_prompt": "A bot for support tickets", "api_key_id": api_key["id"]})
    assert response.status_code == 200, response.text
    draft = response.json()
    assert draft["name"] == "Support Bot"
    assert draft["instructions"] == "1. Read the ticket\n2. Answer politely"
    assert draft["mcp_server_ids"] == [server["id"]]
    assert draft["skill_ids"] == [skill["id"]]
    # Nothing is saved until the user submits the form.
    assert (await client.get("/agents/", headers=headers)).json() == []


async def test_approval_inside_an_orchestrator_sub_agent(client, user, api_key, model):
    headers, _ = user
    server = await make_server(client, headers, "supervised")
    worker = await make_agent(client, headers, api_key["id"], name="Echoer", mcp_servers=[{"mcp_server_id": server["id"]}])
    orchestrator = (await client.post("/orchestrators/", headers=headers, json={
        "name": "Boss", "description": "d", "instructions": "i", "api_key_id": api_key["id"],
        "agents": [{"agent_id": worker["id"]}],
    })).json()
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]

    model.queue(tool_call(ask(worker), {"task": "echo hi"}, "o1"), tool_call("echo", {"text": "hi"}, "w1"))
    events = await run(client, headers, thread_id, orchestrator["id"], "please echo")
    assert any(e == "values" and "__interrupt__" in data for e, data in events)

    model.queue("Echoer done", "All done")
    events = await run(client, headers, thread_id, orchestrator["id"], command={"resume": [{"type": "accept", "args": None}]})
    messages = last_values(events)["messages"]
    assert messages[-1]["content"] == "All done"
    assert next(m for m in messages if m["type"] == "tool")["content"] == "Echoer done"

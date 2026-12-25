from src.orchestrator import runtime_service
from tests.fakes import tool_call
from tests.helpers import ask, last_values, make_agent, run


async def new_thread(client, headers):
    response = await client.post("/chat/threads", headers=headers, json={"metadata": {}})
    assert response.status_code == 200
    return response.json()["thread_id"]


async def test_standard_agent_chat_is_persisted(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    thread_id = await new_thread(client, headers)

    model.queue("Hello there")
    events = await run(client, headers, thread_id, agent["id"], "Hi")
    assert events[0][0] == "metadata"
    assert any(e == "messages" for e, _ in events)
    messages = last_values(events)["messages"]
    assert [m["type"] for m in messages] == ["human", "ai"]
    assert messages[-1]["content"] == "Hello there"

    # The conversation survives a rebuild of the graph (it lives in Postgres, not memory).
    runtime_service.graph_store.clear()
    history = (await client.post(f"/chat/threads/{thread_id}/history", headers=headers, json={"limit": 10})).json()
    assert history[0]["values"]["messages"][-1]["content"] == "Hello there"

    found = (await client.post("/chat/threads/search", headers=headers, json={"metadata": {"assistant_id": agent["id"]}})).json()
    assert [t["thread_id"] for t in found] == [thread_id]
    assert found[0]["values"]["messages"][0]["content"] == "Hi"
    assert found[0]["status"] == "idle"

    other = await client.post("/auth/signup", json={"username": "eve_chat", "password": "password123"})
    other_headers = {"Authorization": f"Bearer {other.json()['access_token']}"}
    assert (await client.get(f"/chat/threads/{thread_id}", headers=other_headers)).status_code == 404
    response = await client.post(f"/chat/threads/{thread_id}/runs/stream", headers=other_headers,
                                 json={"assistant_id": agent["id"], "input": {"messages": []}})
    assert response.status_code == 404

    assert (await client.delete(f"/chat/threads/{thread_id}", headers=headers)).status_code == 200
    assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).status_code == 404


async def test_edits_take_effect_without_restart(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"], instructions="Version one")
    thread_id = await new_thread(client, headers)
    await run(client, headers, thread_id, agent["id"], "Hi")
    assert "Version one" in str(model.calls[-1][0].content)

    body = {k: agent[k] for k in ("name", "role", "task", "api_key_id")} | {"instructions": "Version two"}
    assert (await client.put(f"/agents/{agent['id']}", headers=headers, json=body)).status_code == 200
    await run(client, headers, thread_id, agent["id"], "Again")
    assert "Version two" in str(model.calls[-1][0].content)


async def test_orchestrator_delegates_to_sub_agent(client, user, api_key, model):
    headers, _ = user
    worker = await make_agent(client, headers, api_key["id"], name="Researcher", publish_as_app=False)
    response = await client.post("/orchestrators/", headers=headers, json={
        "name": "Lead", "description": "Coordinates", "instructions": "Delegate", "api_key_id": api_key["id"],
        "agents": [{"agent_id": worker["id"]}],
    })
    assert response.status_code == 200, response.text
    orchestrator = response.json()
    thread_id = await new_thread(client, headers)

    model.queue(
        tool_call(ask(worker), {"task": "Find the answer"}),  # orchestrator delegates
        "The answer is 42",                                        # sub-agent replies
        "Researcher says 42",                                      # orchestrator wraps up
    )
    events = await run(client, headers, thread_id, orchestrator["id"], "What is the answer?")
    messages = last_values(events)["messages"]
    tool_messages = [m for m in messages if m["type"] == "tool"]
    assert tool_messages[0]["content"] == "The answer is 42"
    assert tool_messages[0]["artifact"]["agent"] == "Researcher"
    assert messages[-1]["content"] == "Researcher says 42"
    # Only the orchestrator's own model output is streamed as chat messages.
    streamed = {data[0]["content"] for e, data in events if e == "messages" and data[0]["type"].startswith("AI")}
    streamed |= {data[0]["content"] for e, data in events if e == "messages" and data[0]["type"] == "ai"}
    assert "The answer is 42" not in streamed


async def test_unknown_assistant(client, user):
    headers, _ = user
    thread_id = await new_thread(client, headers)
    response = await client.post(f"/chat/threads/{thread_id}/runs/stream", headers=headers,
                                 json={"assistant_id": "00000000-0000-0000-0000-000000000000", "input": {}})
    assert response.status_code == 404

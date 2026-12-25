from src.orchestrator.core.documents import clean_filename
from tests.fakes import tool_call
from tests.helpers import ask, last_values, make_agent, run


def test_file_names_are_cleaned():
    assert clean_filename("../../etc/plan.md") == "plan.md"
    assert clean_filename("Quarterly plan") == "Quarterly plan.md"
    assert clean_filename("..") == "document.md"


async def thread(client, headers):
    return (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]


async def test_agent_writes_a_document(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"], settings={"documents": True})
    model.queue(tool_call("write_document", {"filename": "plan.md", "content": "# Plan"}), "Here it is")
    events = await run(client, headers, await thread(client, headers), agent["id"], "Write a plan")
    tool = next(m for m in last_values(events)["messages"] if m["type"] == "tool")
    assert tool["artifact"] == {"documents": [{"path": "plan.md", "content": "# Plan"}]}
    assert "# Plan" not in tool["content"]


async def test_documents_are_off_unless_asked_for(client, user, api_key, model):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    model.queue(tool_call("write_document", {"filename": "plan.md", "content": "# Plan"}), "Sorry")
    events = await run(client, headers, await thread(client, headers), agent["id"], "Write a plan")
    assert not any((m.get("artifact") or {}).get("documents") for m in last_values(events)["messages"])


async def test_a_team_passes_on_its_agents_documents(client, user, api_key, model):
    headers, _ = user
    writer = await make_agent(client, headers, api_key["id"], name="Writer", settings={"documents": True})
    keeper = await make_agent(client, headers, api_key["id"], name="Keeper", agent_type="deep")
    team = (await client.post("/orchestrators/", headers=headers, json={
        "name": "Lead", "description": "d", "instructions": "i", "api_key_id": api_key["id"],
        "agents": [{"agent_id": writer["id"]}, {"agent_id": keeper["id"]}],
    })).json()
    model.queue(
        tool_call(ask(writer), {"task": "write"}, "o1"),
        tool_call("write_document", {"filename": "plan.md", "content": "v1"}, "w1"),
        tool_call("write_document", {"filename": "plan.md", "content": "v2"}, "w2"), "Written",
        tool_call(ask(keeper), {"task": "note"}, "o2"),
        tool_call("write_file", {"file_path": "/notes.md", "content": "note"}, "k1"), "Noted",
        "All done",
    )
    events = await run(client, headers, await thread(client, headers), team["id"], "Go")
    tools = [m for m in last_values(events)["messages"] if m["type"] == "tool"]
    assert [m["artifact"]["documents"] for m in tools] == [
        [{"path": "plan.md", "content": "v2"}], [{"path": "notes.md", "content": "note"}],
    ]
    assert tools[0]["content"].startswith("Written")

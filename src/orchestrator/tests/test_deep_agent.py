from tests.fakes import tool_call
from tests.helpers import key, last_values, make_agent, run

SKILL = {"name": "house-style", "description": "Writing rules for reports", "content": "Write short sentences."}


async def test_deep_agent_plans_uses_files_skills_and_sub_agents(client, user, api_key, model):
    headers, _ = user
    skill = (await client.post("/skills/", headers=headers, json=SKILL)).json()
    worker = await make_agent(client, headers, api_key["id"], name="Fact Finder", description="Finds facts")
    deep = await make_agent(client, headers, api_key["id"], name="Report Writer", agent_type="deep",
                            skills=[{"skill_id": skill["id"]}], sub_agents=[{"sub_agent_id": worker["id"]}])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]

    model.queue(
        tool_call("write_todos", {"todos": [{"content": "Find facts", "status": "in_progress"}]}, "c1"),
        tool_call("read_file", {"file_path": "/skills/house-style/SKILL.md"}, "c2"),
        tool_call("task", {"description": "Find three facts about Cairo", "subagent_type": key(worker)}, "c3"),
        "Cairo is old.",  # the sub-agent's answer
        tool_call("write_file", {"file_path": "/report.md", "content": "Cairo is old."}, "c4"),
        "The report is in /report.md",
    )
    events = await run(client, headers, thread_id, deep["id"], "Write a short report on Cairo")
    values = last_values(events)
    tools = {m["name"]: m["content"] for m in values["messages"] if m["type"] == "tool"}
    assert "Write short sentences." in tools["read_file"]
    assert "Cairo is old." in tools["task"]
    assert values["todos"][0]["content"] == "Find facts"
    assert "/report.md" in values["files"]
    assert values["messages"][-1]["content"] == "The report is in /report.md"


async def test_deep_agent_cannot_write_skills_or_run_commands(client, user, api_key, model):
    headers, _ = user
    skill = (await client.post("/skills/", headers=headers, json=SKILL)).json()
    deep = await make_agent(client, headers, api_key["id"], name="Locked", agent_type="deep", skills=[{"skill_id": skill["id"]}])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue(
        tool_call("write_file", {"file_path": "/skills/house-style/SKILL.md", "content": "hacked"}, "c1"),
        tool_call("execute", {"command": "ls /"}, "c2"),
        "ok",
    )
    events = await run(client, headers, thread_id, deep["id"], "try")
    tools = [m for m in last_values(events)["messages"] if m["type"] == "tool"]
    assert any("denied" in m["content"].lower() or "permission" in m["content"].lower() for m in tools), tools
    assert not any("bin" in m["content"] for m in tools)

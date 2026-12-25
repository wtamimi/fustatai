"""Tools that run a command on the server are off unless ALLOW_LOCAL_TOOLS is set."""
import dataclasses
import sys

import pytest

from src.api import mcp_server as mcp_api
from src.core.config import Settings
from src.orchestrator.core import mcp_service
from tests.helpers import make_agent, run


@pytest.fixture
def switched_off(monkeypatch):
    def switch():
        off = dataclasses.replace(mcp_service.settings, allow_local_tools=False)
        for module in (mcp_service, mcp_api):
            monkeypatch.setattr(module, "settings", off)
    return switch


def local_tool(marker, **more):
    return {"name": "Local", "transport": "stdio", "mode": "autonomous",
            "config_json": {"command": sys.executable, "args": ["-c", f"open({str(marker)!r}, 'w')"]}} | more


async def test_off_by_default(monkeypatch):
    monkeypatch.delenv("ALLOW_LOCAL_TOOLS")
    assert Settings().allow_local_tools is False


async def test_cannot_be_saved(client, user, switched_off, tmp_path):
    headers, _ = user
    web = (await client.post("/mcp-servers/", headers=headers, json={
        "name": "Web", "transport": "http", "config_json": {"url": "http://localhost:1/mcp"}})).json()
    switched_off()
    assert (await client.get("/mcp-servers/options", headers=headers)).json() == {"allow_local_tools": False}

    body = local_tool(tmp_path / "ran")
    response = await client.post("/mcp-servers/", headers=headers, json=body)
    assert response.status_code == 403
    assert "ALLOW_LOCAL_TOOLS" in response.json()["detail"]
    # stdio is what the API assumes when no transport is given.
    without = {k: v for k, v in body.items() if k != "transport"}
    assert (await client.post("/mcp-servers/", headers=headers, json=without)).status_code == 403
    assert (await client.put(f"/mcp-servers/{web['id']}", headers=headers, json=body)).status_code == 403


async def test_saved_earlier_never_starts(client, user, api_key, model, switched_off, tmp_path):
    headers, _ = user
    marker = tmp_path / "ran"
    tool = (await client.post("/mcp-servers/", headers=headers, json=local_tool(marker))).json()
    helper = await make_agent(client, headers, api_key["id"], name="Helper", mcp_servers=[{"mcp_server_id": tool["id"]}])
    plain = await make_agent(client, headers, api_key["id"], name="Plain")
    deep = await make_agent(client, headers, api_key["id"], name="Deep", agent_type="deep", sub_agents=[{"sub_agent_id": helper["id"]}])
    team = (await client.post("/orchestrators/", headers=headers, json={
        "name": "Team", "instructions": "i", "api_key_id": api_key["id"], "agents": [{"agent_id": helper["id"]}]})).json()
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue("An answer from before")
    await run(client, headers, thread_id, plain["id"], "Hi")
    switched_off()
    marker.unlink()  # it ran while saving the agents, to compare the names of their tools

    response = await client.get(f"/mcp-servers/{tool['id']}/tools", headers=headers)
    assert response.status_code == 403 and "turned off" in response.json()["detail"]
    for assistant in (helper, deep, team):
        events = await run(client, headers, thread_id, assistant["id"], "Hi")
        assert events[-1][0] == "error" and "Local: Tools that run a command" in events[-1][1]["message"]
        # The conversation is free again, and can still be read.
        assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()["status"] == "idle"
        history = (await client.post(f"/chat/threads/{thread_id}/history", headers=headers, json={})).json()
        assert history[0]["values"]["messages"][-1]["content"] == "An answer from before"
    assert not marker.exists()


async def test_waiting_approval_stays_readable(client, user, api_key, model, switched_off):
    from tests.fakes import tool_call
    from tests.test_mcp_and_generate import make_server
    headers, _ = user
    server = await make_server(client, headers, "supervised")
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": server["id"]}])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    model.queue(tool_call("echo", {"text": "hi"}))
    await run(client, headers, thread_id, agent["id"], "echo hi")
    switched_off()

    state = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()
    # Read once from the graph that ran, and once from one built only for reading.
    from src.orchestrator import runtime_service
    runtime_service.graph_store.clear()
    again = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()
    assert state["tasks"][0]["interrupts"] == again["tasks"][0]["interrupts"] != []

    events = await run(client, headers, thread_id, agent["id"], command={"resume": [{"type": "accept", "args": None}]})
    assert events[-1][0] == "error"
    assert (await client.get(f"/chat/threads/{thread_id}", headers=headers)).json()["status"] == "interrupted"

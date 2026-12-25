"""FustatAI without a key: the practice model and the practice tool, as the samples use them."""
import asyncio

import pytest
import uvicorn
from langchain_core.messages import HumanMessage
from langchain_core.tools import tool

from src.api import practice_tool
from src.orchestrator.core.llm_provider import get_llm
from src.orchestrator.core.practice_model import LABEL
from tests.helpers import last_values, make_agent, run


@pytest.fixture(scope="module")
async def tool_url():
    """The practice tool on a port of its own, because the service isn't running here."""
    server = uvicorn.Server(uvicorn.Config(practice_tool.app, port=0, log_level="warning"))
    running = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.02)
    yield f"http://127.0.0.1:{server.servers[0].sockets[0].getsockname()[1]}/mcp"
    server.should_exit = True
    await running


@pytest.fixture
async def practice(client, user, tool_url):
    """(headers, model id, tool id), with a tool that asks first."""
    headers, _ = user
    model = await client.post("/api-keys/", headers=headers, json={"name": "Practice", "provider_name": "practice", "model_name": "practice"})
    server = await client.post("/mcp-servers/", headers=headers, json={
        "name": "Invitations", "transport": "streamable_http", "mode": "supervised", "config_json": {"url": tool_url}})
    assert model.json()["key_state"] == "none"
    return headers, model.json()["id"], server.json()["id"]


async def chat(client, headers, assistant_id, *turns):
    """Sends each turn, a text or a decision, and returns the messages and what still waits for an answer."""
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    for turn in turns:
        turn = {"text": turn} if isinstance(turn, str) else {"command": {"resume": [turn]}}
        events = await run(client, headers, thread_id, assistant_id, **turn)
        assert events[-1][0] != "error", events[-1]
    waiting = [i["value"][0] for _, data in events if isinstance(data, dict) for i in data.get("__interrupt__", [])]
    return (last_values(events) or {"messages": []})["messages"], waiting


async def test_a_tool_waits_for_a_yes(client, practice):
    headers, model, server = practice
    agent = await make_agent(client, headers, model, mcp_servers=[{"mcp_server_id": server}])
    _, waiting = await chat(client, headers, agent["id"], "Use a tool")
    assert waiting[0]["action_request"] == {"action": "send_invitation", "args": {
        "to": "sara@example.com", "title": "Budget review", "when": "Tuesday 10:00"}}
    messages, waiting = await chat(client, headers, agent["id"], "Use a tool", {"type": "accept", "args": None})
    assert not waiting
    assert "nothing was sent. The invitation for sara@example.com" in messages[-1]["content"]
    assert messages[-1]["content"].endswith(LABEL)


async def test_every_answer_says_it_is_not_a_real_model(client, practice):
    headers, model, server = practice
    agent = await make_agent(client, headers, model, settings={"documents": True}, mcp_servers=[{"mcp_server_id": server}])
    for text in ("Hello", "Write a report"):
        messages, _ = await chat(client, headers, agent["id"], text)
        assert LABEL in messages[-1]["content"]
    messages, _ = await chat(client, headers, agent["id"], "Hello")
    assert "“use a tool”, “write a report”" in messages[-1]["content"]
    assert LABEL in get_llm("practice", None, "practice").invoke("Answer slowly").text


async def test_a_team_and_a_deep_agent(client, practice):
    headers, model, server = practice
    scribe = await make_agent(client, headers, model, name="Scribe")
    clerk = await make_agent(client, headers, model, name="Clerk", mcp_servers=[{"mcp_server_id": server}])
    team = (await client.post("/orchestrators/", headers=headers, json={
        "name": "Team", "description": "d", "instructions": "i", "api_key_id": model,
        "agents": [{"agent_id": scribe["id"]}, {"agent_id": clerk["id"]}]})).json()
    messages, _ = await chat(client, headers, team["id"], "Good morning")
    assert len(messages[1]["tool_calls"]) == 2
    messages, _ = await chat(client, headers, team["id"], "Good morning, Scribe")
    assert len(messages[1]["tool_calls"]) == 1
    _, waiting = await chat(client, headers, team["id"], "Clerk, use a tool")
    assert waiting[0]["agent"] == "Clerk"

    deep = await make_agent(client, headers, model, name="Deep", agent_type="deep", sub_agents=[{"sub_agent_id": clerk["id"]}])
    messages, _ = await chat(client, headers, deep["id"], "Look into it")
    assert "practice-note.md" in messages[-1]["content"]
    _, waiting = await chat(client, headers, deep["id"], "Let your helper use a tool")
    assert waiting[0]["agent"] == "Clerk"


async def test_the_draft_and_the_skill_test(client, practice):
    headers, model, _ = practice
    draft = (await client.post("/agents/ai-generate", headers=headers, json={"user_prompt": "Plan trips", "api_key_id": model})).json()
    assert draft["name"] == "Practice Draft" and "Plan trips" in draft["description"]
    skill = (await client.post("/skills/", headers=headers, json={"name": "notes", "description": "Writes notes", "content": "Write.", "files": {}})).json()
    result = (await client.post(f"/skills/{skill['id']}/test", headers=headers, json={"message": "Read a skill", "api_key_id": model})).json()
    assert result["skill_loaded"] and LABEL in result["output"]


async def test_it_fails_when_asked_and_refuses_what_real_providers_refuse():
    model = get_llm("practice", None, "practice")
    with pytest.raises(RuntimeError, match="as you asked"):
        await model.ainvoke([HumanMessage("Please fail")])

    @tool("ملف")
    def wrong() -> str:
        """A name that providers don't accept."""
    with pytest.raises(ValueError, match="Invalid tool name"):
        model.bind_tools([wrong])


async def test_the_answer_arrives_in_pieces():
    model = get_llm("practice", None, "practice")
    pieces = [piece async for piece in model.astream([HumanMessage("Hello")])]
    assert len(pieces) > 5 and "".join(p.text for p in pieces).startswith("You said: Hello")

"""A model that stops answering without closing the connection must not keep a chat loading forever."""
import asyncio
import json

import pytest

from src.orchestrator.core import silence
from src.orchestrator.core.llm_provider import get_llm
from src.orchestrator.core.silence import ModelWentSilent
from tests.helpers import last_values, make_agent, run

HEAD = b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\n\r\n"


def piece(text: str, **more) -> bytes:
    """A part of an answer the way Gemini 3 streams it. Its last part has a signature and no text."""
    part = {"text": text} | ({"thoughtSignature": "c2lnbmF0dXJl"} if more else {})
    data = {"candidates": [{"content": {"parts": [part], "role": "model"}, "index": 0, **more}],
            "usageMetadata": {"promptTokenCount": 9, "thoughtsTokenCount": 90, "totalTokenCount": 99}, "modelVersion": "gemini-3.8-flash"}
    body = b"data: " + json.dumps(data).encode() + b"\r\n\r\n"
    return b"%x\r\n%s\r\n" % (len(body), body)


@pytest.fixture
async def server(monkeypatch):
    """Sends what is in script, as Gemini: bytes as they are, a number as that many seconds of silence. After it, silence."""
    monkeypatch.setattr(silence, "SILENCE_SECONDS", 1)
    monkeypatch.setattr(silence, "LAST_PIECE_SECONDS", 0.3)
    script: list = []

    async def answer(reader, writer):
        try:
            await reader.readuntil(b"\r\n\r\n")
            for step in script:
                if isinstance(step, bytes):
                    writer.write(step)
                    await writer.drain()
                else:
                    await asyncio.sleep(step)
            await reader.read()  # until the other side gives up
        finally:
            writer.close()

    http = await asyncio.start_server(answer, "127.0.0.1", 0)
    yield f"http://127.0.0.1:{http.sockets[0].getsockname()[1]}", script
    http.close()


async def answer_of(address: str) -> str:
    return (await asyncio.wait_for(get_llm("google", "a-key", "gemini-3.8-flash", address).ainvoke("Hi"), 10)).text


@pytest.mark.parametrize("provider", ["openai", "anthropic", "google", "groq", "ollama"])
async def test_no_provider_is_waited_for_forever(server, provider):
    address, _ = server
    with pytest.raises(ModelWentSilent, match="a-model"):
        async with asyncio.timeout(10):
            async for _ in get_llm(provider, "a-key", "a-model", address).astream("Hi"):
                pass


async def test_a_slow_answer_is_not_cut_off(server):
    address, script = server
    script += [0.6, HEAD, piece("One, "), 0.6, piece("two, "), 0.6, piece("three.", finishReason="STOP"), b"0\r\n\r\n"]
    assert await answer_of(address) == "One, two, three."


async def test_a_complete_answer_counts_when_the_connection_stays_open(server):
    address, script = server
    script += [HEAD, piece("All of it."), piece("", finishReason="STOP")]
    assert await answer_of(address) == "All of it."


async def test_the_chat_says_so_and_takes_the_next_message(client, user, server):
    headers, _ = user
    address, script = server
    script += [HEAD, piece("Half of")]
    key = (await client.post("/api-keys/", headers=headers, json={
        "name": "Gemini", "provider_name": "google", "model_name": "gemini-3.8-flash", "secret_key": "a-key", "base_url": address})).json()
    agent = await make_agent(client, headers, key["id"])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]

    event, error = (await asyncio.wait_for(run(client, headers, thread_id, agent["id"], "Hi"), 10))[-1]
    assert event == "error"
    assert "gemini-3.8-flash sent nothing for" in error["message"]

    script[:] = [HEAD, piece("Here I am."), piece("", finishReason="STOP"), b"0\r\n\r\n"]
    events = await asyncio.wait_for(run(client, headers, thread_id, agent["id"], "Are you there?"), 10)
    assert events[-1][0] != "error"
    assert last_values(events)["messages"][-1]["content"][0]["text"] == "Here I am."


async def test_a_timeout_has_a_name_that_the_chat_shows(client, user, api_key, model, monkeypatch):
    headers, _ = user

    async def too_slow(*_args, **_kwargs):
        raise TimeoutError("The tool server took too long.")

    monkeypatch.setattr("src.api.chat.get_agent", too_slow)
    agent = await make_agent(client, headers, api_key["id"])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    event, error = (await run(client, headers, thread_id, agent["id"], "Hi"))[-1]
    assert (event, error) == ("error", {"error": "TimedOut", "message": "The tool server took too long."})

"""A saved key goes only where it was meant to go."""
from uuid import UUID

import pytest
from sqlalchemy import update

from src.core.database import async_session
from src.models.api_key import ApiKey
from src.orchestrator.core.llm_provider import EMBEDDERS, get_embeddings, get_llm
from tests.helpers import make_agent, run


async def change(client, headers, key, **changes):
    body = {k: key[k] for k in ("name", "provider_name", "model_name", "base_url")} | changes
    return await client.put(f"/api-keys/{key['id']}", headers=headers, json=body)


@pytest.mark.parametrize("changes", [
    {"base_url": "https://elsewhere.example/v1"}, {"provider_name": "groq"},
    {"base_url": "https://elsewhere.example/v1", "secret_key": ""},
])
async def test_another_target_needs_the_key_again(client, user, api_key, changes):
    headers, _ = user
    response = await change(client, headers, api_key, **changes)
    assert response.status_code == 400
    assert "Enter the API key again" in response.json()["detail"]
    assert (await client.get(f"/api-keys/{api_key['id']}", headers=headers)).json() == api_key

    response = await change(client, headers, api_key, **changes | {"secret_key": "sk-new-0000004321"})
    assert response.status_code == 200
    assert response.json()["key_state"] == "saved"


async def test_same_target_keeps_the_key(client, user, api_key):
    headers, _ = user
    for changes in ({"name": "Renamed"}, {"model_name": "other"}, {"provider_name": "OpenAI"}, {"base_url": " "},
                    {"base_url": "https://api.openai.com/v1"}, {"base_url": None}):
        response = await change(client, headers, api_key, **changes)
        assert response.status_code == 200, response.text
        assert response.json()["key_state"] == "saved"


@pytest.mark.parametrize("key", [{}, {"secret_key": ""}, {"secret_key": "  "}])
async def test_a_new_model_needs_its_key(client, user, key):
    headers, _ = user
    body = {"name": "New", "model_name": "m"} | key
    for provider in ("openai", "Anthropic", "google", "groq"):
        response = await client.post("/api-keys/", headers=headers, json=body | {"provider_name": provider})
        assert response.status_code == 400
        assert "Enter the API key" in response.json()["detail"]
    for provider in ("ollama", "practice"):
        response = await client.post("/api-keys/", headers=headers, json=body | {"provider_name": provider, "name": provider})
        assert response.status_code == 200, response.text


async def test_moving_to_ollama_forgets_the_key(client, user, api_key):
    headers, _ = user
    moved = (await change(client, headers, api_key, provider_name="ollama", base_url="http://localhost:11434")).json()
    assert moved["key_state"] == "none"
    # So the way back can't pick it up again.
    assert (await change(client, headers, moved, provider_name="openai", base_url=None)).status_code == 400


async def test_ollama_may_have_a_key(client, user):
    headers, _ = user
    body = {"name": "Cloud", "provider_name": "ollama", "model_name": "m", "base_url": "https://ollama.com", "secret_key": "a-cloud-key"}
    key = (await client.post("/api-keys/", headers=headers, json=body)).json()
    assert key["key_state"] == "saved"
    assert (await change(client, headers, key, name="Renamed")).json()["key_state"] == "saved"
    # Another endpoint doesn't get it, and needs none.
    assert (await change(client, headers, key, base_url="http://localhost:11434")).json()["key_state"] == "none"


@pytest.mark.parametrize("provider", ["openai", "anthropic", "google", "groq"])
def test_the_servers_own_keys_are_never_used(monkeypatch, provider):
    for name in ("OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY", "GROQ_API_KEY"):
        monkeypatch.setenv(name, "from-the-server")
    with pytest.raises(ValueError, match="no API key yet"):
        get_llm(provider, "", "a-model", "https://elsewhere.example")
    if provider in EMBEDDERS:
        with pytest.raises(ValueError, match="no API key yet"):
            get_embeddings(provider, "", "a-model", "https://elsewhere.example")


async def test_a_chat_opens_after_its_model_lost_its_key(client, user):
    headers, _ = user
    key = (await client.post("/api-keys/", headers=headers, json={"name": "No key", "provider_name": "ollama", "model_name": "m"})).json()
    async with async_session() as session:  # the way the first version could save it
        await session.execute(update(ApiKey).where(ApiKey.id == UUID(key["id"])).values(provider_name="openai"))
        await session.commit()
    agent = await make_agent(client, headers, key["id"])
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    events = await run(client, headers, thread_id, agent["id"], "Hi")
    assert events[-1][0] == "error" and "no API key yet" in events[-1][1]["message"]
    assert (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).status_code == 200
    assert (await client.post(f"/chat/threads/{thread_id}/history", headers=headers, json={})).status_code == 200

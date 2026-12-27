"""Integration tests against a real Postgres database.

They use the login in .env, or TEST_DB_*. It must be allowed to create and drop databases: they make
one named by TEST_DB_NAME (default fustat_test).
"""
import os

import pytest

from tests.database import recreate_database, use_test_database

use_test_database(os.getenv("TEST_DB_NAME", "fustat_test"))
recreate_database()

import httpx  # noqa: E402
from src.main import app  # noqa: E402
from src.orchestrator.core.checkpointer import open_checkpointer  # noqa: E402
from tests.fakes import ScriptedModel, patch_models  # noqa: E402


@pytest.fixture(scope="session")
async def checkpointer():
    async with open_checkpointer() as saver:
        yield saver


@pytest.fixture
async def client(checkpointer):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test/api/v1") as http:
        yield http


@pytest.fixture
def model(monkeypatch):
    scripted = ScriptedModel()
    patch_models(monkeypatch, scripted)
    return scripted


_counter = {"n": 0}


@pytest.fixture
async def user(client):
    """A fresh signed-up user; returns (headers, user json)."""
    _counter["n"] += 1
    response = await client.post("/auth/signup", json={"username": f"user{_counter['n']}_{os.getpid()}", "password": "password123"})
    assert response.status_code == 201, response.text
    body = response.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, body["user"]


@pytest.fixture
async def api_key(client, user):
    headers, _ = user
    response = await client.post("/api-keys/", headers=headers, json={
        "name": "Fake", "provider_name": "openai", "model_name": "fake-model", "secret_key": "sk-test-1234567890",
    })
    assert response.status_code == 200, response.text
    return response.json()

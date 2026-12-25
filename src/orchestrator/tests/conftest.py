"""Integration tests against a real Postgres database.

Set TEST_DB_* (or DB_*) to a server where the tests may create and drop the database
named by TEST_DB_NAME (default fustat_test).
"""
import os
import subprocess
import sys
from pathlib import Path

import psycopg
import pytest

ROOT = Path(__file__).resolve().parents[1]
os.environ["DB_USER"] = os.getenv("TEST_DB_USER", os.getenv("DB_USER", "postgres"))
os.environ["DB_PASSWORD"] = os.getenv("TEST_DB_PASSWORD", os.getenv("DB_PASSWORD", "postgres"))
os.environ["DB_HOST"] = os.getenv("TEST_DB_HOST", os.getenv("DB_HOST", "localhost"))
os.environ["DB_PORT"] = os.getenv("TEST_DB_PORT", os.getenv("DB_PORT", "5432"))
os.environ["DB_NAME"] = os.getenv("TEST_DB_NAME", "fustat_test")
os.environ.setdefault("AUTH_SECRET", "test-secret-test-secret-test-secret")
os.environ["SECRETS_KEY"] = "test-secrets-key-test-secrets-key"
os.environ["LANGSMITH_TRACING"] = "false"
os.environ["ALLOW_LOCAL_TOOLS"] = "true"  # for the echo server; test_local_tools.py turns it off


def _recreate_database():
    admin = psycopg.connect(
        host=os.environ["DB_HOST"], port=os.environ["DB_PORT"], user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"], dbname="postgres", autocommit=True,
    )
    with admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{os.environ["DB_NAME"]}" WITH (FORCE)')
        admin.execute(f'CREATE DATABASE "{os.environ["DB_NAME"]}"')
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, check=True, capture_output=True)


_recreate_database()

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

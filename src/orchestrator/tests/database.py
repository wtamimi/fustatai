"""A fresh database for a test run, on the server named by TEST_DB_* or by the DB_* settings in .env."""
import os
import subprocess
import sys
from pathlib import Path

import psycopg
from dotenv import dotenv_values

from src.core import logs

ROOT = Path(__file__).resolve().parents[1]


def use_test_database(name: str) -> None:
    """Points this process at the test server, before anything from src is imported."""
    logs.LOG_FILE = None  # the log file is for the service you use, not for its tests
    os.environ["LOG_LEVEL"] = "INFO"
    saved = dotenv_values(ROOT / ".env")
    for part, default in (("USER", "postgres"), ("PASSWORD", "postgres"), ("HOST", "localhost"), ("PORT", "5432")):
        key = f"DB_{part}"
        os.environ[key] = os.getenv(f"TEST_{key}") or os.getenv(key) or saved.get(key) or default
    os.environ["DB_NAME"] = name
    os.environ.setdefault("AUTH_SECRET", "test-secret-test-secret-test-secret")
    os.environ["SECRETS_KEY"] = "test-secrets-key-test-secrets-key"
    os.environ["LANGSMITH_TRACING"] = "false"
    os.environ["ALLOW_SIGNUP"] = os.environ["DEMO_ENABLED"] = "true"
    os.environ["ALLOW_LOCAL_TOOLS"] = "true"  # for the echo server; test_local_tools.py turns it off


def recreate_database() -> None:
    """Deletes the test database if there is one, and makes it again with every table."""
    name = os.environ["DB_NAME"]
    admin = psycopg.connect(
        host=os.environ["DB_HOST"], port=os.environ["DB_PORT"], user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"], dbname="postgres", autocommit=True,
    )
    with admin:
        admin.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
        admin.execute(f'CREATE DATABASE "{name}"')
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, check=True, capture_output=True)

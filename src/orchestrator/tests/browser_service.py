"""The service for the browser tests in src/web/tests: a fresh database with the samples, on a port of its own,
so your own FustatAI can keep running. Playwright starts it (src/web/playwright.config.ts).

    uv run tests/browser_service.py
"""
import asyncio
import logging
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from tests.database import recreate_database, use_test_database  # noqa: E402

os.environ["SERVICE_PORT"] = "8100"
use_test_database(os.getenv("TEST_BROWSER_DB_NAME", "fustat_browser_test"))
recreate_database()

import uvicorn  # noqa: E402
from scripts.seed import seed  # noqa: E402
from src.core.config import settings  # noqa: E402
from src.core.database import engine  # noqa: E402


async def prepare():
    await seed()
    await engine.dispose()  # its connections belong to this event loop


logging.disable(logging.INFO)  # only what went wrong, between the results of the tests
asyncio.run(prepare())
uvicorn.run("src.main:app", host="127.0.0.1", port=settings.service_port, log_level="warning")

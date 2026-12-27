"""The LangGraph checkpointer: conversation state lives in Postgres, next to everything else."""
from contextlib import asynccontextmanager

import psycopg
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from src.core.config import settings

_saver: AsyncPostgresSaver | None = None


@asynccontextmanager
async def open_checkpointer(conninfo: str | None = None):
    global _saver

    async def check(connection):
        """Runs before a connection is handed out. When Postgres restarted, every idle one is lost: replace
        them together, because the pool by itself tries them one by one and waits longer each time."""
        try:
            await AsyncConnectionPool.check_connection(connection)
        except psycopg.Error:
            await pool.drain()
            raise

    # A pool, so that chats don't wait for each other.
    async with AsyncConnectionPool(
        conninfo or settings.checkpointer_conninfo,
        min_size=1,
        max_size=10,
        open=False,
        check=check,
        kwargs={"autocommit": True, "prepare_threshold": 0, "row_factory": dict_row},
    ) as pool:
        saver = AsyncPostgresSaver(pool)
        await saver.setup()  # creates the checkpoint tables on first run
        _saver = saver
        try:
            yield saver
        finally:
            _saver = None


def get_saver() -> AsyncPostgresSaver:
    """FastAPI dependency."""
    if _saver is None:
        raise RuntimeError("Checkpointer not initialized")
    return _saver

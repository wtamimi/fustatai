"""The LangGraph checkpointer: conversation state lives in Postgres, next to everything else."""
from contextlib import asynccontextmanager

from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

from src.core.config import settings

_saver: AsyncPostgresSaver | None = None


@asynccontextmanager
async def open_checkpointer(conninfo: str | None = None):
    global _saver
    async with AsyncPostgresSaver.from_conn_string(conninfo or settings.checkpointer_conninfo) as saver:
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

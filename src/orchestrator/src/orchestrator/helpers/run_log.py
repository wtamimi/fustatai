"""Writes to the log what a run does: its tools by name, its models, and what goes wrong with them. Never what
goes in or comes out."""
import logging
import time
from uuid import UUID

from langchain_core.callbacks import AsyncCallbackHandler
from langgraph.errors import GraphBubbleUp

from src.core.logs import error_kind
from src.orchestrator.helpers.hitl import ASKS_FIRST

logger = logging.getLogger(__name__)


class RunLog(AsyncCallbackHandler):
    """One for each run. LangChain hands it on to the agents of a team and the helpers of a deep agent."""

    def __init__(self):
        self._started: dict[UUID, tuple[str, float]] = {}

    def _start(self, run_id: UUID, name: str) -> None:
        self._started[run_id] = name, time.monotonic()

    def _end(self, run_id: UUID) -> tuple[str, float] | None:
        """(name, seconds)"""
        if (found := self._started.pop(run_id, None)) is None:
            return None
        return found[0], time.monotonic() - found[1]

    async def on_tool_start(self, serialized, input_str, *, run_id, tags=None, **kwargs):
        # A tool that asks first is a wrapper around the real one. hitl.py writes the request and the decision.
        if ASKS_FIRST not in (tags or []):
            self._start(run_id, (serialized or {}).get("name", "?"))

    async def on_tool_end(self, output, *, run_id, **kwargs):
        if ended := self._end(run_id):
            if getattr(output, "status", None) == "error":
                logger.warning("Tool %r answered with an error after %.1f s", *ended)
            else:
                logger.info("Tool %r finished in %.1f s", *ended)

    async def on_tool_error(self, error, *, run_id, **kwargs):
        ended = self._end(run_id)
        # Not a failure: an agent of a team waits for an approval, or the person pressed Stop.
        if ended and isinstance(error, Exception) and not isinstance(error, GraphBubbleUp):
            logger.warning("Tool %r failed after %.1f s: %s", *ended, error_kind(error))

    async def on_chat_model_start(self, serialized, messages, *, run_id, metadata=None, **kwargs):
        self._start(run_id, (metadata or {}).get("ls_model_name") or (serialized or {}).get("name") or "?")

    async def on_llm_end(self, response, *, run_id, **kwargs):
        if ended := self._end(run_id):
            logger.debug("Model %r answered in %.1f s", *ended)

    async def on_llm_error(self, error, *, run_id, **kwargs):
        ended = self._end(run_id)
        if ended and isinstance(error, Exception):
            logger.warning("Model %r failed after %.1f s: %s", *ended, error_kind(error))

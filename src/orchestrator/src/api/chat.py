"""A LangGraph Platform compatible chat API, so any LangGraph SDK client (and the Hub) can talk
to a published agent or orchestrator by its id (the assistant_id).

Threads are stored per user in runtime.thread; their messages and state live in the Postgres
checkpointer.
"""
import asyncio
import importlib.metadata
import logging
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from langchain_core.messages import HumanMessage
from langgraph.checkpoint.serde.types import ERROR, INTERRUPT, RESUME
from langgraph.types import Command
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser
from src.core.database import async_session, get_db
from src.crud.thread import (
    RENEW_SECONDS, claim_thread, create_thread, delete_thread, get_thread, release_thread, renew_claim, search_threads,
)
from src.models.thread import Thread
from src.models.user import User
from src.orchestrator.core.checkpointer import get_saver
from src.orchestrator.helpers.run_log import RunLog
from src.orchestrator.helpers.utils import message_text, reason, serialize_message, sse, to_jsonable
from src.orchestrator.runtime_service import AssistantNotFound, assistant_exists, get_agent

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/chat", tags=["Chat"])


@router.get("/info")
async def get_info() -> Dict[str, Any]:
    """Server capabilities, read by the LangGraph SDK and the Hub."""
    try:
        version = importlib.metadata.version("langgraph")
    except importlib.metadata.PackageNotFoundError:
        version = "0.0.0"
    return {
        "version": "2.0.0",
        "langgraph_py_version": version,
        "flags": {"assistants": True, "crons": False, "langsmith": True},
        "host": {"kind": "self-hosted", "project_id": None, "host_revision_id": None, "revision_id": None, "tenant_id": None},
    }


##################
# Threads
##################

class ThreadCreateRequest(BaseModel):
    thread_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None
    if_exists: Optional[str] = "raise"


class ThreadSearchRequest(BaseModel):
    metadata: Optional[Dict[str, Any]] = None
    status: Optional[str] = None
    limit: int = 10
    offset: int = 0


class HistoryRequest(BaseModel):
    limit: Optional[int] = 1000
    before: Optional[Dict[str, Any]] = None
    checkpoint: Optional[Dict[str, Any]] = None


def thread_response(thread: Thread, values: Any = None, interrupts: dict | None = None) -> dict:
    if values is None and thread.title:
        # Enough for the history list to show a title without loading the whole conversation.
        values = {"messages": [{"type": "human", "id": f"title-{thread.thread_id}", "content": thread.title}]}
    return {
        "thread_id": thread.thread_id,
        "created_at": thread.created_at.isoformat() if thread.created_at else None,
        "updated_at": thread.updated_at.isoformat() if thread.updated_at else None,
        "metadata": thread.metadata_ or {},
        "status": thread.status,
        "config": {},
        "values": values,
        "interrupts": interrupts or {},
    }


async def _pending_interrupts(thread: Thread, checkpointer) -> dict:
    """What a paused thread waits for: {task id: [{"id", "value"}]}, read without building its graph."""
    if thread.status != "interrupted":
        return {}
    saved = await checkpointer.aget_tuple({"configurable": {"thread_id": thread.thread_id, "checkpoint_ns": ""}})
    writes = (saved.pending_writes if saved else None) or []
    # A task that was answered keeps its old request until the step ends, but has results by then.
    answered = {task_id for task_id, channel, _ in writes if channel not in (INTERRUPT, RESUME, ERROR)}
    pending: dict[str, list] = {}
    for task_id, channel, value in writes:
        if channel == INTERRUPT and task_id not in answered:
            pending[task_id] = to_jsonable([{"id": i.id, "value": i.value} for i in value])
    return pending


async def _owned_thread(db: AsyncSession, thread_id: str, user: User) -> Thread:
    thread = await get_thread(db, thread_id, user.id)
    if not thread:
        raise HTTPException(status_code=404, detail=f"Thread {thread_id} not found")
    return thread


@router.post("/threads")
async def create_thread_endpoint(body: ThreadCreateRequest, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    if body.thread_id:
        existing = await get_thread(db, body.thread_id, user.id)
        if not existing:
            raise HTTPException(status_code=400, detail="The service picks the id of a new thread. Leave thread_id out.")
        if body.if_exists == "do_nothing":
            return thread_response(existing)
        raise HTTPException(status_code=409, detail="Thread already exists")
    return thread_response(await create_thread(db, user.id, body.metadata))


@router.post("/threads/search")
async def search_threads_endpoint(body: ThreadSearchRequest, db: AsyncSession = Depends(get_db), user: User = CurrentUser, checkpointer=Depends(get_saver)):
    threads = await search_threads(db, user.id, body.metadata, body.status, min(body.limit, 1000), body.offset)
    return [thread_response(t, interrupts=await _pending_interrupts(t, checkpointer)) for t in threads]


@router.get("/threads/{thread_id}")
async def get_thread_endpoint(thread_id: str, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return thread_response(await _owned_thread(db, thread_id, user))


@router.delete("/threads/{thread_id}")
async def delete_thread_endpoint(thread_id: str, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    await delete_thread(db, await _owned_thread(db, thread_id, user))
    logger.info("%s deleted chat %s", user.username, thread_id)
    return {"status": "deleted", "thread_id": thread_id}


def _snapshot_response(snapshot, thread_id: str) -> dict:
    configurable = (snapshot.config or {}).get("configurable", {})
    parent = (snapshot.parent_config or {}).get("configurable", {}) if snapshot.parent_config else {}
    # A task that was answered while others still wait keeps its request, but has a result by then.
    waiting = {t.id: [] if t.result is not None else list(t.interrupts or []) for t in snapshot.tasks}
    return to_jsonable({
        "values": snapshot.values,
        "next": list(snapshot.next or []),
        "tasks": [
            {"id": t.id, "name": t.name, "path": list(getattr(t, "path", []) or []), "error": t.error,
             "interrupts": waiting[t.id], "state": t.state, "result": t.result}
            for t in snapshot.tasks
        ],
        "metadata": snapshot.metadata or {},
        "created_at": snapshot.created_at or datetime.now(timezone.utc).isoformat(),
        "checkpoint": {"checkpoint_id": configurable.get("checkpoint_id"), "thread_id": thread_id,
                       "checkpoint_ns": configurable.get("checkpoint_ns", "")},
        "parent_checkpoint": {"checkpoint_id": parent.get("checkpoint_id"), "thread_id": thread_id,
                              "checkpoint_ns": parent.get("checkpoint_ns", "")} if parent else None,
        "interrupts": [i for found in waiting.values() for i in found],
        "checkpoint_id": configurable.get("checkpoint_id"),
        "parent_checkpoint_id": parent.get("checkpoint_id"),
    })


async def _thread_graph(thread: Thread, user: User, checkpointer):
    if not thread.assistant_id:
        return None
    try:
        return await get_agent(thread.assistant_id, user.id, checkpointer, for_reading=True)
    except AssistantNotFound:
        raise HTTPException(status_code=404, detail="The agent for this thread no longer exists")


@router.post("/threads/{thread_id}/history")
async def get_thread_history(thread_id: str, body: HistoryRequest, db: AsyncSession = Depends(get_db),
                             user: User = CurrentUser, checkpointer=Depends(get_saver)):
    """Checkpoints of a thread, most recent first."""
    thread = await _owned_thread(db, thread_id, user)
    await db.close()  # building the graph uses a connection of its own
    graph = await _thread_graph(thread, user, checkpointer)
    if graph is None:
        return []
    config = {"configurable": {"thread_id": thread_id}}
    history = []
    async for snapshot in graph.aget_state_history(config, limit=body.limit or 1000):
        history.append(_snapshot_response(snapshot, thread_id))
    return history


@router.get("/threads/{thread_id}/state")
async def get_thread_state(thread_id: str, db: AsyncSession = Depends(get_db), user: User = CurrentUser, checkpointer=Depends(get_saver)):
    thread = await _owned_thread(db, thread_id, user)
    await db.close()  # building the graph uses a connection of its own
    graph = await _thread_graph(thread, user, checkpointer)
    if graph is None:
        return {"values": {}, "next": [], "tasks": [], "metadata": {}, "checkpoint": None, "interrupts": []}
    snapshot = await graph.aget_state({"configurable": {"thread_id": thread_id}})
    return _snapshot_response(snapshot, thread_id)


##################
# Runs
##################

class RunCreateStateful(BaseModel):
    assistant_id: str
    input: Optional[Any] = None
    command: Optional[Dict[str, Any]] = None
    metadata: Optional[Dict[str, Any]] = None
    config: Optional[Dict[str, Any]] = None
    context: Optional[Dict[str, Any]] = None
    stream_mode: Optional[List[str] | str] = None
    stream_subgraphs: Optional[bool] = False
    stream_resumable: Optional[bool] = False
    on_disconnect: Optional[str] = "cancel"
    checkpoint: Optional[Dict[str, Any]] = None
    checkpoint_id: Optional[str] = None
    interrupt_before: Optional[Any] = None
    interrupt_after: Optional[Any] = None


def _stream_modes(requested) -> set[str]:
    if requested is None:
        return {"values"}
    modes = {requested} if isinstance(requested, str) else set(requested)
    return modes or {"values"}


def _is_top_level(metadata: dict) -> bool:
    """True for model calls of the graph itself, false for nested runs (sub-agents)."""
    namespace = (metadata or {}).get("langgraph_checkpoint_ns", "")
    return "|" not in namespace


def _first_human_text(input_data: Any) -> str | None:
    if isinstance(input_data, dict):
        for message in input_data.get("messages") or []:
            if (isinstance(message, HumanMessage) or (isinstance(message, dict) and message.get("type") in ("human", "user"))
                    or (isinstance(message, dict) and message.get("role") == "user")):
                text = message_text(message).strip()
                if text:
                    return text[:255]
    return None


async def _renew(thread_id: str, run_id: str) -> None:
    """Keep the claim on the conversation while its run goes on."""
    while True:
        await asyncio.sleep(RENEW_SECONDS)
        try:
            async with async_session() as session:
                await renew_claim(session, thread_id, run_id)
        except Exception:  # the database may be back by the next turn
            logger.warning("Could not renew the claim of run %s", run_id, exc_info=True)


async def _release(thread_id: str, run_id: str, status: str) -> None:
    try:
        async with async_session() as session:
            await release_thread(session, thread_id, run_id, status)
    except Exception:  # the claim runs out by itself
        logger.exception("Could not release the claim of run %s", run_id)


_releases: set[asyncio.Task] = set()


def _error_event(error: Exception, event_id: int) -> str:
    name = type(error).__name__
    # The LangGraph SDK takes these names for a stop by the person, and the chat would end without a word.
    if name in ("TimeoutError", "AbortError"):
        name = "TimedOut"
    return sse("error", {"error": name, "message": reason(error)}, event_id)


@router.post("/threads/{thread_id}/runs/stream")
async def stream_run(thread_id: str, request: RunCreateStateful, http_request: Request,
                     db: AsyncSession = Depends(get_db), user: User = CurrentUser, checkpointer=Depends(get_saver)):
    """Stream a run with LangGraph API compatible server-sent events. A conversation has one run at a time."""
    thread = await _owned_thread(db, thread_id, user)
    if not await assistant_exists(db, request.assistant_id, user.id):
        raise HTTPException(status_code=404, detail="Assistant not found")

    metadata = {**(thread.metadata_ or {}), "assistant_id": request.assistant_id, "graph_id": request.assistant_id}
    changes: dict[str, Any] = {"assistant_id": request.assistant_id, "metadata_": metadata}
    title = _first_human_text(request.input)
    if title and not thread.title:
        changes["title"] = title
    status_before = thread.status
    run_id = str(uuid.uuid4())
    claimed = await claim_thread(db, thread, run_id, **changes)
    if not claimed and request.command is None:
        # A run that was just stopped needs a moment to end. An answer to an approval never waits: by
        # the time it got its turn, the conversation could be asking for something else.
        for _ in range(10):
            await asyncio.sleep(0.3)
            if claimed := await claim_thread(db, thread, run_id, **changes):
                break
    if not claimed:
        raise HTTPException(status_code=409, detail="This chat is still working on the last request. Wait for it to finish.")

    modes = _stream_modes(request.stream_mode)
    wants_messages = bool(modes & {"messages", "messages-tuple"})
    configurable = {"thread_id": thread_id}
    checkpoint_id = request.checkpoint_id or (request.checkpoint or {}).get("checkpoint_id")
    if checkpoint_id:
        # Run from an earlier checkpoint, e.g. when the user edits or regenerates a message.
        configurable["checkpoint_id"] = checkpoint_id
        configurable["checkpoint_ns"] = (request.checkpoint or {}).get("checkpoint_ns", "")
    config = {"configurable": configurable, "run_id": run_id, "metadata": {"owner": user.username}, "callbacks": [RunLog()]}
    graph_modes = ["values", "updates", "custom"] + (["messages"] if wants_messages else [])
    owner_id = user.id
    # An answer can take minutes; don't hold a database connection for that long.
    await db.close()

    logger.info("Run %s started: %s, chat %s, assistant %s%s", run_id, user.username, thread_id, request.assistant_id,
                ", with an answer to an approval" if request.command else "")
    started = time.monotonic()

    async def event_generator():
        event_id = 0
        outcome = "was stopped"  # for the log, unless it gets to its end or fails
        # Until the agent is ready nothing has happened, so a waiting approval still waits.
        status = status_before if status_before == "interrupted" else "idle"
        renewing = asyncio.create_task(_renew(thread_id, run_id))
        try:
            yield sse("metadata", {"run_id": run_id, "attempt": 1}, event_id)
            graph_input = Command(**request.command) if request.command else (request.input or {})
            try:
                graph = await get_agent(request.assistant_id, owner_id, checkpointer)
            except Exception as error:  # e.g. a tool server is down or turned off
                logger.exception("Run %s could not start", run_id)
                outcome = None
                yield _error_event(error, event_id + 1)
                return
            status = "idle"
            async for mode, chunk in graph.astream(graph_input, config=config, stream_mode=graph_modes):
                event_id += 1
                if mode == "messages":
                    message, meta = chunk
                    if _is_top_level(meta):
                        yield sse("messages", [serialize_message(message), {**meta, "run_id": run_id, "thread_id": thread_id,
                                                                            "assistant_id": request.assistant_id}], event_id)
                elif mode == "values" and "values" in modes:
                    yield sse("values", chunk, event_id)
                elif mode == "updates":
                    if isinstance(chunk, dict) and "__interrupt__" in chunk:
                        status = "interrupted"
                        if "values" in modes:
                            yield sse("values", {"__interrupt__": chunk["__interrupt__"]}, event_id)
                    if "updates" in modes:
                        yield sse("updates", chunk, event_id)
                elif mode == "custom" and "custom" in modes:
                    yield sse("custom", chunk, event_id)
            outcome = "waits for an approval" if status == "interrupted" else "finished"
        except Exception as error:  # report the failure to the client instead of dropping the stream
            logger.exception("Run %s failed after %.1f s", run_id, time.monotonic() - started)
            status, outcome = "error", None
            yield _error_event(error, event_id + 1)
        finally:
            if outcome:
                logger.info("Run %s %s after %.1f s", run_id, outcome, time.monotonic() - started)
            renewing.cancel()
            # In a task of its own: when the client is gone, this one is already being cancelled.
            release = asyncio.create_task(_release(thread_id, run_id, status))
            _releases.add(release)
            release.add_done_callback(_releases.discard)
            await asyncio.shield(release)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no",
                 "Content-Location": f"/threads/{thread_id}/runs/{run_id}"},
    )


@router.post("/threads/{thread_id}/runs/{run_id}/cancel")
async def cancel_run(thread_id: str, run_id: str, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    """Runs stop when the client closes the stream, so there is nothing left to cancel here."""
    await _owned_thread(db, thread_id, user)
    return {"status": "cancelled", "run_id": run_id}

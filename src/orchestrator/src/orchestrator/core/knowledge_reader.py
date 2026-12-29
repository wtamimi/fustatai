"""Reads documents into their knowledge base, in the background and one at a time.

A document that waits is a row with the text to read, or with the address of a web page. So a restart of the service
loses nothing: start_waiting() goes on with whatever wasn't finished.
"""
import asyncio
import hashlib
import json
import logging
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import delete, select, update
from sqlalchemy.orm import selectinload

from src.core.database import async_session
from src.core.logs import error_kind
from src.models.knowledge import FAILED, READING, READY, WAITING, KnowledgeBase, KnowledgeChunk, KnowledgeDocument
from src.orchestrator.core.knowledge import explain, save_passages
from src.orchestrator.core.knowledge_files import CantRead, Pages, split
from src.orchestrator.core.knowledge_pages import read_page

logger = logging.getLogger(__name__)
BATCH = 16  # small enough to show progress on a slow computer

_tasks: set[asyncio.Task] = set()
_one_at_a_time = asyncio.Lock()


def text_hash(pages: Pages) -> str:
    return hashlib.sha256(json.dumps([list(page) for page in pages], ensure_ascii=False).encode()).hexdigest()


def start_reading(document_id: UUID) -> None:
    task = asyncio.create_task(_read_in_turn(document_id))
    _tasks.add(task)  # asyncio itself only keeps a weak reference
    task.add_done_callback(_tasks.discard)


async def start_waiting() -> None:
    """When the service starts: goes on with what an earlier one left unfinished."""
    async with async_session() as db:
        ids = (await db.scalars(select(KnowledgeDocument.id).where(KnowledgeDocument.status.in_((WAITING, READING)))
                                .order_by(KnowledgeDocument.created_at))).all()
    for document_id in ids:
        start_reading(document_id)


async def finish_reading() -> None:
    """Waits until everything that was started is read. For tests."""
    while _tasks:
        await asyncio.gather(*_tasks)


async def _read_in_turn(document_id: UUID) -> None:
    async with _one_at_a_time:
        try:
            await _read(document_id)
        except Exception:  # also when the document was deleted meanwhile
            logger.exception("Reading document %s stopped", document_id)


async def _change(document_id: UUID, **values) -> bool:
    """False when the document is gone."""
    async with async_session() as db:
        result = await db.execute(update(KnowledgeDocument).where(KnowledgeDocument.id == document_id).values(**values))
        await db.commit()
        return result.rowcount > 0


async def _keep_only(document_id: UUID, reading_id: UUID | None) -> None:
    """Removes the passages of every other reading of this document."""
    others = delete(KnowledgeChunk).where(KnowledgeChunk.document_id == document_id)
    if reading_id:
        others = others.where(KnowledgeChunk.reading_id != reading_id)
    async with async_session() as db:
        await db.execute(others)
        await db.commit()


async def _read(document_id: UUID) -> None:
    async with async_session() as db:
        document = await db.get(KnowledgeDocument, document_id)
        if document is None or document.status not in (WAITING, READING):
            return
        knowledge_base = await db.scalar(select(KnowledgeBase).options(selectinload(KnowledgeBase.api_key))
                                         .where(KnowledgeBase.id == document.knowledge_base_id))
    before = document.reading_id
    await _change(document_id, status=READING, progress=0, error=None)
    try:
        about, pages = await _text_of(document)
        if before and about["text_hash"] == document.text_hash:
            await _change(document_id, status=READY, unread=None, read_at=datetime.now(timezone.utc), **about)
            return
        passages, reading_id = split(pages, about.get("kind", document.kind)), uuid4()
        for start in range(0, len(passages), BATCH):
            size = await save_passages(knowledge_base, document_id, reading_id, passages[start:start + BATCH], start)
            if knowledge_base.vector_size is None:
                await _remember_size(knowledge_base, size)
            if not await _change(document_id, progress=min(99, 100 * (start + BATCH) // len(passages))):
                return  # deleted meanwhile, and its passages with it
        # In one step: from here on, searches see the new text and no longer the old one.
        await _change(document_id, status=READY, reading_id=reading_id, passages=len(passages), progress=100, unread=None,
                      read_at=datetime.now(timezone.utc), **about)
        await _keep_only(document_id, reading_id)
        logger.info("Read document %s: %d passages", document_id, len(passages))
    except Exception as error:
        logger.warning("Could not read document %s: %s", document_id, error_kind(error))
        # What it held before stays, so an agent doesn't lose a page because its site is down for a moment.
        reason = str(error) if isinstance(error, CantRead) else explain(error, knowledge_base.api_key)
        await _change(document_id, status=READY if before else FAILED, error=reason)
        await _keep_only(document_id, before)


async def _text_of(document: KnowledgeDocument) -> tuple[dict, Pages]:
    """(what changes on the document, its text)."""
    if document.unread is not None or document.url is None:
        pages = [(page, text) for page, text in document.unread or []]
        return {"text_hash": text_hash(pages)}, pages
    page = await read_page(document.url)
    return {"text_hash": text_hash(page.pages), "name": page.title[:255], "url": page.url, "kind": page.kind, "size": page.size}, page.pages


async def _remember_size(knowledge_base: KnowledgeBase, size: int) -> None:
    async with async_session() as db:
        await db.execute(update(KnowledgeBase).where(KnowledgeBase.id == knowledge_base.id).values(vector_size=size))
        await db.commit()
    knowledge_base.vector_size = size

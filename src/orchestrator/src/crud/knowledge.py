from uuid import UUID
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from src.crud.common import ensure_owned, library_changed
from src.models.api_key import EMBEDDING, ApiKey
from src.models.knowledge import FAILED, READING, WAITING, KnowledgeBase, KnowledgeDocument


class ModelLocked(ValueError):
    """The vectors of two models can't be compared, so the model stays while there are documents."""


class StillReading(ValueError):
    pass


async def _with_counts(db: AsyncSession, knowledge_bases: list[KnowledgeBase]) -> list[KnowledgeBase]:
    rows = await db.execute(select(
        KnowledgeDocument.knowledge_base_id, func.count(),
        func.count().filter(KnowledgeDocument.status.in_((WAITING, READING))),
        func.count().filter(KnowledgeDocument.status == FAILED),
    ).where(KnowledgeDocument.knowledge_base_id.in_([kb.id for kb in knowledge_bases])).group_by(KnowledgeDocument.knowledge_base_id))
    counts = {row[0]: row[1:] for row in rows}
    for kb in knowledge_bases:
        kb.documents, kb.unfinished, kb.failed = counts.get(kb.id, (0, 0, 0))
    return knowledge_bases


async def get_all_knowledge_bases(db: AsyncSession, owner_id: UUID):
    result = await db.scalars(select(KnowledgeBase).options(selectinload(KnowledgeBase.api_key))
                              .where(KnowledgeBase.owner_id == owner_id).order_by(KnowledgeBase.name))
    return await _with_counts(db, list(result))


async def get_knowledge_base(db: AsyncSession, knowledge_base_id: UUID, owner_id: UUID):
    found = await db.scalar(select(KnowledgeBase).options(selectinload(KnowledgeBase.api_key))
                            .where(KnowledgeBase.id == knowledge_base_id, KnowledgeBase.owner_id == owner_id)
                            .execution_options(populate_existing=True))
    return (await _with_counts(db, [found]))[0] if found else None


async def create_knowledge_base(db: AsyncSession, data: dict, owner_id: UUID, actor: str):
    await ensure_owned(db, ApiKey, [data["api_key_id"]], owner_id, "embedding model", ApiKey.kind == EMBEDDING)
    knowledge_base = KnowledgeBase(**data, owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(knowledge_base)
    await db.commit()
    return await get_knowledge_base(db, knowledge_base.id, owner_id)


async def _locked(db: AsyncSession, knowledge_base_id: UUID, owner_id: UUID):
    """Locked in the database, so that nobody changes the model while a first document arrives."""
    return await db.scalar(select(KnowledgeBase).where(KnowledgeBase.id == knowledge_base_id, KnowledgeBase.owner_id == owner_id)
                           .with_for_update())


async def update_knowledge_base(db: AsyncSession, knowledge_base_id: UUID, data: dict, owner_id: UUID, actor: str):
    knowledge_base = await _locked(db, knowledge_base_id, owner_id)
    if not knowledge_base:
        return None
    if data["api_key_id"] != knowledge_base.api_key_id:
        await ensure_owned(db, ApiKey, [data["api_key_id"]], owner_id, "embedding model", ApiKey.kind == EMBEDDING)
        if await db.scalar(select(KnowledgeDocument.id).where(KnowledgeDocument.knowledge_base_id == knowledge_base_id).limit(1)):
            raise ModelLocked("Its embedding model can't change while it has documents. Make a new knowledge base for another model.")
        knowledge_base.vector_size = None
    for field, value in data.items():
        setattr(knowledge_base, field, value)
    knowledge_base.modified_by = actor
    await library_changed(db, owner_id)
    await db.commit()
    return await get_knowledge_base(db, knowledge_base_id, owner_id)


async def delete_knowledge_base(db: AsyncSession, knowledge_base_id: UUID, owner_id: UUID) -> bool:
    knowledge_base = await _locked(db, knowledge_base_id, owner_id)
    if not knowledge_base:
        return False
    await db.delete(knowledge_base)
    await library_changed(db, owner_id)
    await db.commit()
    return True


# --- Documents. Agents look them up at each search, so a change to one needs no library_changed() ---

def _documents(knowledge_base_id: UUID, owner_id: UUID):
    return select(KnowledgeDocument).where(KnowledgeDocument.knowledge_base_id == knowledge_base_id, KnowledgeDocument.owner_id == owner_id)


async def get_documents(db: AsyncSession, knowledge_base_id: UUID, owner_id: UUID):
    return (await db.scalars(_documents(knowledge_base_id, owner_id).order_by(KnowledgeDocument.name, KnowledgeDocument.id))).all()


async def get_document(db: AsyncSession, knowledge_base_id: UUID, document_id: UUID, owner_id: UUID):
    return await db.scalar(_documents(knowledge_base_id, owner_id).where(KnowledgeDocument.id == document_id).with_for_update())


async def find_file(db: AsyncSession, knowledge_base_id: UUID, name: str, owner_id: UUID):
    return await db.scalar(_documents(knowledge_base_id, owner_id).where(KnowledgeDocument.name == name, KnowledgeDocument.url.is_(None)).limit(1))


async def find_page(db: AsyncSession, knowledge_base_id: UUID, url: str, owner_id: UUID):
    return await db.scalar(_documents(knowledge_base_id, owner_id).where(KnowledgeDocument.url == url).limit(1))


async def add_document(db: AsyncSession, knowledge_base_id: UUID, data: dict, owner_id: UUID, actor: str):
    """None when the knowledge base isn't theirs."""
    if not await _locked(db, knowledge_base_id, owner_id):
        return None
    document = KnowledgeDocument(**data, knowledge_base_id=knowledge_base_id, owner_id=owner_id, created_by=actor, modified_by=actor)
    db.add(document)
    await db.commit()
    await db.refresh(document)
    return document


async def read_again(db: AsyncSession, document: KnowledgeDocument, actor: str, **data):
    """Puts a document back in line, with new text if data brings it. What it holds now is found until then."""
    if document.status in (WAITING, READING):
        raise StillReading("It is still being read. Wait until that is done.")
    for field, value in data.items():
        setattr(document, field, value)
    document.status, document.progress, document.error, document.modified_by = WAITING, 0, None, actor
    await db.commit()
    await db.refresh(document)
    return document


async def delete_document(db: AsyncSession, knowledge_base_id: UUID, document_id: UUID, owner_id: UUID) -> bool:
    document = await get_document(db, knowledge_base_id, document_id, owner_id)
    if not document:
        return False
    await db.delete(document)
    await db.commit()
    return True

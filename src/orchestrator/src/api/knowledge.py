import logging
from uuid import UUID
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import CurrentUser, actor, bad_request
from src.core.database import get_db
from src.crud.common import OwnershipError
from src.crud.knowledge import (
    ModelLocked, StillReading, add_document, create_knowledge_base, delete_document, delete_knowledge_base, find_file, find_page,
    get_all_knowledge_bases, get_document, get_documents, get_knowledge_base, read_again, update_knowledge_base,
)
from src.models.user import User
from src.orchestrator.core.knowledge import SearchFailed, find
from src.orchestrator.core.knowledge_files import MAX_FILE_BYTES, CantRead, kind_of, read_file
from src.orchestrator.core.knowledge_pages import check_address
from src.orchestrator.core.knowledge_reader import start_reading
from src.schemas.knowledge import FoundPassage, KnowledgeBase, KnowledgeBaseIn, KnowledgeDocument, KnowledgeQuestion, WebPageIn

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/knowledge-bases", tags=["Knowledge"])
SAME_NAME = "You already have a knowledge base with that name"


async def _find(knowledge_base_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    knowledge_base = await get_knowledge_base(db, knowledge_base_id, user.id)
    if not knowledge_base:
        raise HTTPException(status_code=404, detail="Knowledge base not found")
    return knowledge_base


@router.get("/", response_model=list[KnowledgeBase])
async def list_knowledge_bases(db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await get_all_knowledge_bases(db, user.id)


@router.get("/{knowledge_base_id}", response_model=KnowledgeBase)
async def read_knowledge_base(knowledge_base=Depends(_find)):
    return knowledge_base


@router.post("/", response_model=KnowledgeBase)
async def create(body: KnowledgeBaseIn, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        created = await create_knowledge_base(db, body.model_dump(), user.id, actor(user))
    except OwnershipError as error:
        raise bad_request(error)
    except IntegrityError:
        raise HTTPException(status_code=409, detail=SAME_NAME)
    logger.info("%s created knowledge base %r (%s)", user.username, created.name, created.id)
    return created


@router.put("/{knowledge_base_id}", response_model=KnowledgeBase)
async def update(knowledge_base_id: UUID, body: KnowledgeBaseIn, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        updated = await update_knowledge_base(db, knowledge_base_id, body.model_dump(), user.id, actor(user))
    except OwnershipError as error:
        raise bad_request(error)
    except ModelLocked as error:
        raise HTTPException(status_code=409, detail=str(error))
    except IntegrityError:
        raise HTTPException(status_code=409, detail=SAME_NAME)
    if not updated:
        raise HTTPException(status_code=404, detail="Knowledge base not found")
    logger.info("%s changed knowledge base %r (%s)", user.username, updated.name, knowledge_base_id)
    return updated


@router.delete("/{knowledge_base_id}")
async def delete(knowledge_base_id: UUID, db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    if not await delete_knowledge_base(db, knowledge_base_id, user.id):
        raise HTTPException(status_code=404, detail="Knowledge base not found")
    logger.info("%s deleted knowledge base %s", user.username, knowledge_base_id)
    return {"message": "Knowledge base deleted"}


@router.post("/{knowledge_base_id}/search", response_model=list[FoundPassage])
async def search(body: KnowledgeQuestion, knowledge_base=Depends(_find), db: AsyncSession = Depends(get_db)):
    """What an agent would get for this question."""
    await db.close()  # the embedding model can take a while
    try:
        return await find(knowledge_base, body.question)
    except SearchFailed as error:
        raise HTTPException(status_code=502, detail=str(error))


# --- Documents ----------------------------------------------------------------------------------

@router.get("/{knowledge_base_id}/documents", response_model=list[KnowledgeDocument])
async def list_documents(knowledge_base=Depends(_find), db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    return await get_documents(db, knowledge_base.id, user.id)


@router.post("/{knowledge_base_id}/documents", response_model=KnowledgeDocument)
async def upload(file: UploadFile = File(...), replace: bool = False, knowledge_base=Depends(_find),
                 db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    """Takes the text out of a file at once, so a bad file is refused here. Its passages are made in the background."""
    name = (file.filename or "document.txt").replace("\\", "/").rsplit("/", 1)[-1][-255:]
    data = await file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail=f"The file is larger than {MAX_FILE_BYTES // 1_000_000} MB")
    if not replace and await find_file(db, knowledge_base.id, name, user.id):
        raise HTTPException(status_code=409, detail=f"{name} is already here")
    await db.close()
    try:
        kind = kind_of(name)
        # In a thread, so that a long file doesn't hold up everyone else.
        pages = await run_in_threadpool(read_file, kind, data)
    except CantRead as error:
        raise bad_request(error)
    new = {"kind": kind, "size": len(data), "unread": pages}
    try:
        if found := await find_file(db, knowledge_base.id, name, user.id):
            document = await read_again(db, await get_document(db, knowledge_base.id, found.id, user.id), actor(user), **new)
        else:
            document = await add_document(db, knowledge_base.id, {"name": name, **new}, user.id, actor(user))
    except StillReading as error:
        raise HTTPException(status_code=409, detail=str(error))
    return _started(document)


@router.post("/{knowledge_base_id}/pages", response_model=KnowledgeDocument)
async def add_page(body: WebPageIn, knowledge_base=Depends(_find), db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    try:
        url = check_address(body.url)
    except CantRead as error:
        raise bad_request(error)
    if await find_page(db, knowledge_base.id, url, user.id):
        raise HTTPException(status_code=409, detail="This page is already here. Refresh it to read it again.")
    return _started(await add_document(db, knowledge_base.id, {"name": url[:255], "kind": "web", "url": url}, user.id, actor(user)))


@router.post("/{knowledge_base_id}/documents/{document_id}/read", response_model=KnowledgeDocument)
async def read_document_again(document_id: UUID, knowledge_base=Depends(_find), db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    """Refreshes a web page, or tries again after a failure."""
    document = await get_document(db, knowledge_base.id, document_id, user.id)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    if document.url is None and document.unread is None:
        raise HTTPException(status_code=400, detail="Only its text is kept, and that is read already. Upload the file again if it changed.")
    try:
        return _started(await read_again(db, document, actor(user)))
    except StillReading as error:
        raise HTTPException(status_code=409, detail=str(error))


@router.delete("/{knowledge_base_id}/documents/{document_id}")
async def delete_one_document(document_id: UUID, knowledge_base=Depends(_find), db: AsyncSession = Depends(get_db), user: User = CurrentUser):
    if not await delete_document(db, knowledge_base.id, document_id, user.id):
        raise HTTPException(status_code=404, detail="Document not found")
    return {"message": "Document deleted"}


def _started(document):
    if document is None:  # the knowledge base was deleted at this very moment
        raise HTTPException(status_code=404, detail="Knowledge base not found")
    start_reading(document.id)
    return document

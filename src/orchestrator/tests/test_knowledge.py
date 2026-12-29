"""Knowledge bases: files and web pages go in, and agents find what they say. Runs on the practice embeddings."""
import asyncio
import io

import pytest
from docx import Document
from pypdf import PdfReader, PdfWriter
from sqlalchemy import func, select

from src.core.database import async_session
from src.models.knowledge import READING, KnowledgeChunk, KnowledgeDocument
from src.orchestrator.core import knowledge, knowledge_pages, knowledge_reader
from src.orchestrator.core.knowledge_files import CantRead, read_file, split
from src.orchestrator.core.practice_embeddings import PracticeEmbeddings
from tests.fakes import tool_call
from tests.helpers import ask, last_values, make_agent, run

LEAVE = "# Leave policy\n\nEveryone has thirty days of leave a year.\n\n# Travel policy\n\nTrains are booked by the office in Giza."


def make_pdf(*pages: str) -> bytes:
    """A small PDF with one line of text on each page."""
    objects = ["<< /Type /Catalog /Pages 2 0 R >>",
               f"<< /Type /Pages /Kids [{' '.join(f'{4 + 2 * i} 0 R' for i in range(len(pages)))}] /Count {len(pages)} >>",
               "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    for i, text in enumerate(pages):
        stream = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET"
        objects += [f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>",
                    f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream"]
    out, places = b"%PDF-1.4\n", []
    for number, body in enumerate(objects, start=1):
        places.append(len(out))
        out += f"{number} 0 obj\n{body}\nendobj\n".encode()
    table = "".join(f"{place:010d} 00000 n \n" for place in places)
    return out + f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n{table}trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{len(out)}\n%%EOF".encode()


def make_docx() -> bytes:
    document = Document()
    document.add_heading("سياسة الإجازات", 1)
    document.add_paragraph("يحق للموظف إجازة سنوية مدتها ثلاثون يوما.")
    table = document.add_table(1, 2)
    table.cell(0, 0).text, table.cell(0, 1).text = "Grade", "30 days"
    out = io.BytesIO()
    document.save(out)
    return out.getvalue()


@pytest.fixture
async def embedder(client, user):
    headers, _ = user
    response = await client.post("/api-keys/", headers=headers, json={
        "name": "Practice embeddings", "kind": "embedding", "provider_name": "practice", "model_name": "practice"})
    assert response.json()["kind"] == "embedding"
    return response.json()


async def make_base(client, headers, model, name="Handbook", **more):
    response = await client.post("/knowledge-bases/", headers=headers, json={"name": name, "description": "House rules", "api_key_id": model["id"]} | more)
    assert response.status_code == 200, response.text
    return response.json()


async def upload(client, headers, base, name="policy.md", data=LEAVE, **params):
    response = await client.post(f"/knowledge-bases/{base['id']}/documents", headers=headers, params=params, files={"file": (name, data)})
    await knowledge_reader.finish_reading()
    return response


async def documents(client, headers, base):
    return (await client.get(f"/knowledge-bases/{base['id']}/documents", headers=headers)).json()


async def search(client, headers, base, question):
    response = await client.post(f"/knowledge-bases/{base['id']}/search", headers=headers, json={"question": question})
    assert response.status_code == 200, response.text
    return response.json()


async def passages_kept(document) -> int:
    async with async_session() as db:
        return await db.scalar(select(func.count()).select_from(KnowledgeChunk).where(KnowledgeChunk.document_id == document["id"]))


# --- Files --------------------------------------------------------------------------------------

def test_the_text_of_each_kind_of_file():
    assert read_file("pdf", make_pdf("First page", "Second page")) == [(1, "First page"), (2, "Second page")]
    [(page, text)] = read_file("docx", make_docx())
    assert page is None and text == "# سياسة الإجازات\n\nيحق للموظف إجازة سنوية مدتها ثلاثون يوما.\n\nGrade | 30 days"
    arabic = "يحق للموظف إجازة سنوية مدتها ثلاثون يوما بعد إكمال سنة واحدة من الخدمة."
    for encoding in ("utf-8", "utf-8-sig", "cp1256", "utf-16"):
        assert read_file("txt", arabic.encode(encoding)) == [(None, arabic)], encoding
    assert read_file("txt", b"zero\x00character") == [(None, "zerocharacter")]


def locked_pdf(password: str) -> bytes:
    writer, out = PdfWriter(clone_from=PdfReader(io.BytesIO(make_pdf("Secret")))), io.BytesIO()
    writer.encrypt(password, "owner")
    writer.write(out)
    return out.getvalue()


def test_files_that_cannot_be_read():
    blank, out = PdfWriter(), io.BytesIO()
    blank.add_blank_page(612, 792)
    blank.write(out)
    for kind, data, reason in (("pdf", out.getvalue(), "no text"), ("pdf", b"%PDF-1.4 broken", "damaged"), ("pdf", locked_pdf("x"), "password"),
                               ("docx", b"not a zip", "damaged"), ("txt", b"  \n ", "no text")):
        with pytest.raises(CantRead, match=reason):
            read_file(kind, data)
    # Locked against changes only: it opens without a password.
    assert read_file("pdf", locked_pdf("")) == [(1, "Secret")]


def test_passages_overlap_and_keep_their_page():
    words = " ".join(f"word{i}" for i in range(600))
    passages = split([(1, words), (2, "short")], "pdf")
    assert all(len(p.text) <= 1500 for p in passages) and passages[-1].page == 2
    assert passages[0].text.split()[-1] in passages[1].text
    assert [p.text.splitlines()[0] for p in split([(None, LEAVE * 20)], "md")][0] == "# Leave policy"


# --- Knowledge bases ----------------------------------------------------------------------------

async def test_upload_and_search(client, user, embedder):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    assert await search(client, headers, base, "leave") == []
    first = (await upload(client, headers, base)).json()
    assert first["status"] == "waiting"
    await upload(client, headers, base, "guide.pdf", make_pdf("Coffee is free", "The parking garage opens at seven"))

    found = await search(client, headers, base, "When does the parking garage open?")
    assert (found[0]["document"], found[0]["page"]) == ("guide.pdf", 2)
    assert "Giza" in (await search(client, headers, base, "Who books trains?"))[0]["text"]
    assert [(d["name"], d["status"], d["progress"]) for d in await documents(client, headers, base)] == [("guide.pdf", "ready", 100), ("policy.md", "ready", 100)]
    [listed] = (await client.get("/knowledge-bases/", headers=headers)).json()
    assert (listed["documents"], listed["unfinished"], listed["failed"]) == (2, 0, 0)
    assert "unread" not in first

    for document in await documents(client, headers, base):
        assert (await client.delete(f"/knowledge-bases/{base['id']}/documents/{document['id']}", headers=headers)).status_code == 200
        assert await passages_kept(document) == 0
    assert await search(client, headers, base, "leave") == []


async def test_what_an_upload_refuses(client, user, embedder):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    for name, data, status, reason in (("sheet.xlsx", b"x", 400, "Use a PDF"), ("scan.txt", b" ", 400, "no text"), ("old.docx", b"x", 400, "older .doc")):
        response = await upload(client, headers, base, name, data)
        assert response.status_code == status and reason in response.json()["detail"]
    assert (await upload(client, headers, base, "big.txt", b"a" * 20_000_001)).status_code == 413
    assert await documents(client, headers, base) == []


async def test_a_file_with_the_same_name_replaces_only_when_asked(client, user, embedder):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    before = (await upload(client, headers, base)).json()
    response = await upload(client, headers, base, data="# Leave\n\nEveryone has forty days of leave.")
    assert response.status_code == 409 and "already here" in response.json()["detail"]
    await upload(client, headers, base, data="# Leave\n\nEveryone has forty days of leave.", replace=True)
    [document] = await documents(client, headers, base)
    assert document["id"] == before["id"] and document["passages"] == await passages_kept(document) == 1
    assert "forty" in (await search(client, headers, base, "leave"))[0]["text"]


async def test_the_embedding_model_is_locked(client, user, embedder, api_key):
    headers, _ = user
    other = (await client.post("/api-keys/", headers=headers, json={
        "name": "Local", "kind": "embedding", "provider_name": "ollama", "model_name": "embeddinggemma"})).json()
    # A chat model can't read documents, and an embedding model can't run an agent, a team or a skill test.
    assert (await client.post("/knowledge-bases/", headers=headers, json={"name": "x", "api_key_id": api_key["id"]})).status_code == 400
    agent = {"name": "x", "role": "r", "task": "t", "instructions": "i", "api_key_id": other["id"]}
    assert (await client.post("/agents/", headers=headers, json=agent)).status_code == 400
    assert (await client.post("/orchestrators/", headers=headers, json=agent)).status_code == 400
    assert (await client.post("/agents/ai-generate", headers=headers, json={"user_prompt": "Plan", "api_key_id": other["id"]})).status_code == 400
    response = await client.post("/api-keys/", headers=headers, json={"name": "y", "kind": "embedding", "provider_name": "anthropic", "model_name": "m", "secret_key": "k"})
    assert response.status_code == 400 and "no embedding models" in response.json()["detail"]

    base = await make_base(client, headers, other)
    change = {"name": "Handbook", "api_key_id": embedder["id"]}
    assert (await client.put(f"/knowledge-bases/{base['id']}", headers=headers, json=change)).json()["api_key"]["name"] == "Practice embeddings"
    await upload(client, headers, base)
    response = await client.put(f"/knowledge-bases/{base['id']}", headers=headers, json=change | {"api_key_id": other["id"]})
    assert response.status_code == 409 and "can't change while it has documents" in response.json()["detail"]
    assert (await client.put(f"/knowledge-bases/{base['id']}", headers=headers, json=change | {"name": "Renamed"})).json()["name"] == "Renamed"
    # Nor can the connection itself turn into another model or go away.
    response = await client.put(f"/api-keys/{embedder['id']}", headers=headers, json={"name": "P", "provider_name": "ollama", "model_name": "other"})
    assert response.status_code == 409 and "Renamed" in response.json()["detail"]
    assert (await client.put(f"/api-keys/{embedder['id']}", headers=headers, json={"name": "P", "provider_name": "practice", "model_name": "practice"})).status_code == 200
    assert (await client.delete(f"/api-keys/{embedder['id']}", headers=headers)).status_code == 409
    assert (await client.delete(f"/api-keys/{other['id']}", headers=headers)).status_code == 200


async def test_two_models_with_different_sizes(client, user, embedder, monkeypatch):
    headers, _ = user

    class Small(PracticeEmbeddings):
        def embed_query(self, text):
            whole = super().embed_query(text)
            return [sum(whole[i::64]) + 0.001 for i in range(64)]

    second = (await client.post("/api-keys/", headers=headers, json={"name": "Small", "kind": "embedding", "provider_name": "practice", "model_name": "small"})).json()
    real = knowledge.get_embeddings_for
    monkeypatch.setattr(knowledge, "get_embeddings_for", lambda row: Small() if row.model_name == "small" else real(row))
    one, two = await make_base(client, headers, embedder, "One"), await make_base(client, headers, second, "Two")
    await upload(client, headers, one)
    await upload(client, headers, two, "cars.md", "The garage holds forty cars.")
    assert "leave" in (await search(client, headers, one, "leave"))[0]["text"]
    assert [p["document"] for p in await search(client, headers, two, "cars in the garage")] == ["cars.md"]
    # The same connection now answers with another size, as when someone pulls another model under the same name.
    monkeypatch.setattr(knowledge, "get_embeddings_for", lambda row: Small())
    await upload(client, headers, one, "more.md", "More")
    [failed] = [d for d in await documents(client, headers, one) if d["status"] == "failed"]
    assert "seems to have changed" in failed["error"] and await passages_kept(failed) == 0


async def test_nobody_reaches_someone_elses(client, user, embedder, api_key):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    document = (await upload(client, headers, base)).json()
    other = await client.post("/auth/signup", json={"username": "mallory_kb", "password": "password123"})
    theirs = {"Authorization": f"Bearer {other.json()['access_token']}"}
    path = f"/knowledge-bases/{base['id']}"
    assert (await client.get("/knowledge-bases/", headers=theirs)).json() == []
    for answer in (
        await client.get(path, headers=theirs), await client.delete(path, headers=theirs),
        await client.put(path, headers=theirs, json={"name": "x", "api_key_id": embedder["id"]}),
        await client.get(f"{path}/documents", headers=theirs), await client.post(f"{path}/search", headers=theirs, json={"question": "leave"}),
        await client.post(f"{path}/documents", headers=theirs, files={"file": ("a.txt", "a")}),
        await client.post(f"{path}/pages", headers=theirs, json={"url": "https://example.com"}),
        await client.post(f"{path}/documents/{document['id']}/read", headers=theirs),
        await client.delete(f"{path}/documents/{document['id']}", headers=theirs),
    ):
        assert answer.status_code == 404
    assert (await client.post("/knowledge-bases/", headers=theirs, json={"name": "x", "api_key_id": embedder["id"]})).status_code == 400
    key = (await client.post("/api-keys/", headers=theirs, json={"name": "P", "provider_name": "practice", "model_name": "practice"})).json()
    agent = {"name": "x", "role": "r", "task": "t", "instructions": "i", "api_key_id": key["id"], "knowledge_bases": [{"knowledge_base_id": base["id"]}]}
    assert (await client.post("/agents/", headers=theirs, json=agent)).status_code == 400
    assert len(await documents(client, headers, base)) == 1
    # A document of another knowledge base of the same person isn't in this one either.
    second = await make_base(client, headers, embedder, "Second")
    assert (await client.delete(f"/knowledge-bases/{second['id']}/documents/{document['id']}", headers=headers)).status_code == 404
    assert await search(client, headers, second, "leave") == []
    assert (await client.post("/knowledge-bases/", headers=headers, json={"name": " Second ", "api_key_id": embedder["id"]})).status_code == 409


# --- When reading goes wrong --------------------------------------------------------------------

class Failing(PracticeEmbeddings):
    """Works for the first batch only."""
    calls = 0

    async def aembed_documents(self, texts):
        Failing.calls += 1
        if Failing.calls > 1:
            raise ConnectionError("Failed to connect to Ollama")
        return self.embed_documents(texts)


async def test_a_failure_leaves_nothing_behind_and_can_be_tried_again(client, user, embedder, monkeypatch):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    Failing.calls = 0
    with monkeypatch.context() as patch:
        patch.setattr(knowledge, "get_embeddings_for", lambda row: Failing())
        long = "\n\n".join(f"Paragraph {i} about leave. " + "x" * 1300 for i in range(20))
        await upload(client, headers, base, "long.txt", long)
    [document] = await documents(client, headers, base)
    assert document["status"] == "failed" and "didn't answer as expected" in document["error"]
    assert await passages_kept(document) == 0 and await search(client, headers, base, "leave") == []
    [listed] = (await client.get("/knowledge-bases/", headers=headers)).json()
    assert listed["failed"] == 1

    response = await client.post(f"/knowledge-bases/{base['id']}/documents/{document['id']}/read", headers=headers)
    assert response.json()["status"] == "waiting"
    await knowledge_reader.finish_reading()
    [document] = await documents(client, headers, base)
    assert (document["status"], document["error"], document["passages"]) == ("ready", None, 20)
    # Only its text was kept, so there is nothing to read again now.
    response = await client.post(f"/knowledge-bases/{base['id']}/documents/{document['id']}/read", headers=headers)
    assert response.status_code == 400 and "Upload the file again" in response.json()["detail"]


async def test_a_restart_goes_on_with_what_was_not_finished(client, user, embedder, monkeypatch):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    with monkeypatch.context() as patch:
        patch.setattr("src.api.knowledge.start_reading", lambda _: None)  # as if the service stopped right after the upload
        document = (await upload(client, headers, base)).json()
        async with async_session() as db:
            (await db.get(KnowledgeDocument, document["id"])).status = READING
            await db.commit()
        # Meanwhile it can't be read or replaced a second time.
        assert (await client.post(f"/knowledge-bases/{base['id']}/documents/{document['id']}/read", headers=headers)).status_code == 409
        assert (await upload(client, headers, base, replace=True)).status_code == 409
    await knowledge_reader.start_waiting()
    await knowledge_reader.finish_reading()
    assert (await documents(client, headers, base))[0]["status"] == "ready"


async def test_deleted_while_it_is_read(client, user, embedder, monkeypatch):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    started, go_on = asyncio.Event(), asyncio.Event()

    class Slow(PracticeEmbeddings):
        async def aembed_documents(self, texts):
            started.set()
            await go_on.wait()
            return self.embed_documents(texts)

    monkeypatch.setattr(knowledge, "get_embeddings_for", lambda row: Slow())
    document = (await client.post(f"/knowledge-bases/{base['id']}/documents", headers=headers, files={"file": ("a.md", LEAVE)})).json()
    await started.wait()
    assert (await client.delete(f"/knowledge-bases/{base['id']}", headers=headers)).status_code == 200
    go_on.set()
    await knowledge_reader.finish_reading()
    assert await passages_kept(document) == 0


@pytest.mark.parametrize("error, says", [
    (ConnectionError("no"), "Ollama doesn't answer at http://localhost:11434"), (TimeoutError(), "took too long"),
    (type("ResponseError", (Exception,), {"status_code": 404})("secret text"), "ollama pull embeddinggemma"),
    (type("Denied", (Exception,), {"status_code": 401})("sk-123"), "refused the API key"),
])
def test_errors_say_what_to_do(error, says):
    from src.models.api_key import ApiKey
    text = knowledge.explain(error, ApiKey(name="Local", provider_name="ollama", model_name="embeddinggemma"))
    assert says in text and "secret" not in text and "sk-123" not in text


# --- Web pages ----------------------------------------------------------------------------------

class Site:
    """A web site of our own. Each address maps to what it answers: (status, headers, body), or a coroutine."""

    def __init__(self):
        self.pages, self.url = {}, ""

    async def answer(self, reader, writer):
        path = (await reader.readline()).split()[1].decode()
        while (await reader.readline()).strip():
            pass
        found = self.pages.get(path, (404, {}, b""))
        try:
            if callable(found):
                await found(writer)
            else:
                status, headers, body = found
                lines = [f"HTTP/1.1 {status} X", "Connection: close"] + [f"{k}: {v}" for k, v in ({"Content-Type": "text/html; charset=utf-8"} | headers).items()]
                writer.write("\r\n".join(lines).encode() + b"\r\n\r\n" + body)
            await writer.drain()
        except ConnectionError:
            pass
        writer.close()

    def article(self, path, title, *paragraphs):
        body = "".join(f"<p>{p}</p>" for p in paragraphs)
        self.pages[path] = (200, {}, (f"<html><head><title>{title}</title></head><body><nav><a href='/'>Menu of the site</a></nav>"
                                      f"<article><h1>{title}</h1>{body}</article><footer>Imprint</footer></body></html>").encode())


@pytest.fixture
async def site(monkeypatch):
    for name in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"):
        monkeypatch.delenv(name, raising=False)
    site = Site()
    server = await asyncio.start_server(site.answer, "127.0.0.1", 0)
    site.url = f"http://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    yield site
    server.close()


HOURS = ("The museum opens at nine in the morning on every day but Friday.", "On Friday it opens after the noon prayer, at two.",
         "Tickets are sold at the gate and cost less for students and teachers.", "Large bags stay in the cloakroom, which is free.")


async def add_page(client, headers, base, url):
    response = await client.post(f"/knowledge-bases/{base['id']}/pages", headers=headers, json={"url": url})
    await knowledge_reader.finish_reading()
    return response


async def test_a_web_page_and_its_refresh(client, user, embedder, site):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    site.article("/hours", "Opening hours", *HOURS)
    site.pages["/old"] = (301, {"Location": "/hours"}, b"")
    document = (await add_page(client, headers, base, f"{site.url}/old")).json()
    [listed] = await documents(client, headers, base)
    assert (listed["name"], listed["url"], listed["kind"], listed["status"]) == ("Opening hours", f"{site.url}/hours", "web", "ready")
    [found] = await search(client, headers, base, "When does the museum open on Friday?")
    assert found["url"] == f"{site.url}/hours" and "Menu" not in found["text"] and "Imprint" not in found["text"]
    assert (await add_page(client, headers, base, f"{site.url}/hours")).status_code == 409

    async def refresh():
        assert (await client.post(f"/knowledge-bases/{base['id']}/documents/{document['id']}/read", headers=headers)).status_code == 200
        await knowledge_reader.finish_reading()
        return (await documents(client, headers, base))[0]

    async def reading():
        async with async_session() as db:
            return (await db.get(KnowledgeDocument, document["id"])).reading_id

    first = await reading()
    assert (await refresh())["read_at"] > listed["read_at"] and await reading() == first  # the same text isn't read twice
    site.article("/hours", "New hours", "The museum now opens at eight.", *HOURS[1:])
    assert (await refresh())["name"] == "New hours" and await reading() != first
    [found] = await search(client, headers, base, "museum opens")
    assert "eight" in found["text"] and await passages_kept(document) == 1
    # When the page is gone, what was read before stays.
    del site.pages["/hours"]
    after = await refresh()
    assert after["status"] == "ready" and "no page at this address" in after["error"]
    assert "eight" in (await search(client, headers, base, "museum opens"))[0]["text"]


async def test_a_link_to_a_pdf(client, user, embedder, site):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    site.pages["/files/map.pdf"] = (200, {"Content-Type": "application/pdf"}, make_pdf("Gate one", "Gate two is closed"))
    await add_page(client, headers, base, f"{site.url}/files/map.pdf")
    [found, _] = await search(client, headers, base, "Which gate is closed?")
    assert (found["document"], found["page"], found["url"]) == ("map.pdf", 2, f"{site.url}/files/map.pdf")


async def test_pages_that_cannot_be_read(client, user, embedder, site, monkeypatch):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    monkeypatch.setattr(knowledge_pages, "TOTAL_SECONDS", 0.5)
    monkeypatch.setattr(knowledge_pages, "MAX_PAGE_BYTES", 50_000)

    async def endless(writer):
        writer.write(b"HTTP/1.1 200 X\r\nContent-Type: text/html\r\n\r\n")
        while True:
            writer.write(b"<p>x</p>")
            await writer.drain()
            await asyncio.sleep(0.05)

    site.pages |= {
        "/loop": (302, {"Location": "/loop"}, b""), "/members": (403, {}, b""), "/down": (503, {}, b""),
        "/app": (200, {}, b"<html><body><div id='root'></div><script>start()</script></body></html>"),
        "/big": (200, {}, b"a" * 60_000), "/photo": (200, {"Content-Type": "image/png"}, b"x"), "/slow": endless,
    }
    for path, reason in (("/loop", "keeps sending on"), ("/members", "doesn't let FustatAI"), ("/down", "error (503)"), ("/none", "no page"),
                         ("/app", "almost no text"), ("/big", "larger than"), ("/photo", "not a web page"), ("/slow", "took longer")):
        await add_page(client, headers, base, site.url + path)
        [document] = [d for d in await documents(client, headers, base) if d["url"] == site.url + path]
        assert document["status"] == "failed" and reason in document["error"], (path, document["error"])
    await add_page(client, headers, base, "http://127.0.0.1:1/")
    assert any("couldn't be reached" in (d["error"] or "") for d in await documents(client, headers, base))
    for address in ("ftp://example.com/a", "example.com", "http://", "http://me:secret@example.com/", "http://[bad"):
        response = await add_page(client, headers, base, address)
        assert response.status_code == 400, address


# --- In a chat ----------------------------------------------------------------------------------

async def talk(client, headers, assistant, text="Hi"):
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]
    events = await run(client, headers, thread_id, assistant["id"], text)
    assert events[-1][0] != "error", events[-1]
    return last_values(events)["messages"], thread_id


def sources(messages):
    return [s for m in messages if m["type"] == "tool" for s in (m["artifact"] or {}).get("sources", [])]


async def test_an_agent_searches_and_the_chat_shows_where(client, user, embedder, api_key, model):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    await upload(client, headers, base, "guide.pdf", make_pdf("Coffee is free", "Parking opens at seven"))
    agent = await make_agent(client, headers, api_key["id"], knowledge_bases=[{"knowledge_base_id": base["id"]}])
    assert agent["knowledge_bases"][0]["knowledge_base"] == {"id": base["id"], "name": "Handbook", "description": "House rules"}
    model.queue(tool_call("search_knowledge", {"question": "parking"}), "At seven.")
    messages, thread_id = await talk(client, headers, agent)
    [result] = [m for m in messages if m["type"] == "tool"]
    assert "[1] guide.pdf, page 2\nParking opens at seven" in result["content"]
    first = sources(messages)[0]
    assert (first["document"], first["page"], first["text"], first["knowledge_base"]) == ("guide.pdf", 2, "Parking opens at seven", "Handbook")
    assert "search_knowledge" in str(model.calls[0][0].content)
    # The model reads the text, never the artifact, and the chat still has it later.
    assert "closeness" not in str(model.calls[1][-1].content)
    state = (await client.get(f"/chat/threads/{thread_id}/state", headers=headers)).json()
    assert sources(state["values"]["messages"])[0]["page"] == 2

    # A new document is found from the next message on, and an agent without the knowledge base loses the tool.
    await upload(client, headers, base, "tea.md", "Tea is served at four.")
    model.queue(tool_call("search_knowledge", {"question": "tea served"}), "At four.")
    assert sources((await talk(client, headers, agent))[0])[0]["document"] == "tea.md"
    assert (await client.delete(f"/knowledge-bases/{base['id']}", headers=headers)).status_code == 200
    assert (await client.get(f"/agents/{agent['id']}", headers=headers)).json()["knowledge_bases"] == []
    model.queue(tool_call("search_knowledge", {"question": "tea"}), "No.")
    assert sources((await talk(client, headers, agent))[0]) == []


async def test_several_knowledge_bases_teams_and_deep_agents(client, user, embedder, api_key, model):
    headers, _ = user
    rules, trips = await make_base(client, headers, embedder, "Rules"), await make_base(client, headers, embedder, "Trips")
    await upload(client, headers, rules)
    await upload(client, headers, trips, "trips.md", "The spring trip goes to Fayoum.")
    both = [{"knowledge_base_id": b["id"]} for b in (rules, trips)]
    agent = await make_agent(client, headers, api_key["id"], name="Clerk", knowledge_bases=both)
    model.queue(tool_call("search_knowledge", {"question": "trip"}), "ok", tool_call("search_knowledge", {"question": "trip", "knowledge_base": "Rules"}), "ok")
    assert {s["knowledge_base"] for s in sources((await talk(client, headers, agent))[0])} == {"Rules", "Trips"}
    assert {s["knowledge_base"] for s in sources((await talk(client, headers, agent))[0])} == {"Rules"}

    team = (await client.post("/orchestrators/", headers=headers, json={
        "name": "Team", "instructions": "i", "api_key_id": api_key["id"], "agents": [{"agent_id": agent["id"]}]})).json()
    model.queue(tool_call(ask(agent), {"task": "Where to?"}), tool_call("search_knowledge", {"question": "spring trip Fayoum", "knowledge_base": "Trips"}, "c2"), "Fayoum", "Fayoum")
    assert [s["document"] for s in sources((await talk(client, headers, team))[0])] == ["trips.md"]

    deep = await make_agent(client, headers, api_key["id"], name="Deep", agent_type="deep", knowledge_bases=both, sub_agents=[{"sub_agent_id": agent["id"]}])
    model.queue(tool_call("search_knowledge", {"question": "spring trip", "knowledge_base": "Trips"}), "Fayoum")
    assert [s["document"] for s in sources((await talk(client, headers, deep))[0])] == ["trips.md"]


async def test_a_search_that_fails_does_not_end_the_chat(client, user, embedder, api_key, model, monkeypatch):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    await upload(client, headers, base)

    class Down(PracticeEmbeddings):
        async def aembed_query(self, text):
            raise ConnectionError("Failed to connect")

    monkeypatch.setattr(knowledge, "get_embeddings_for", lambda row: Down())
    response = await client.post(f"/knowledge-bases/{base['id']}/search", headers=headers, json={"question": "leave"})
    assert response.status_code == 502
    agent = await make_agent(client, headers, api_key["id"], knowledge_bases=[{"knowledge_base_id": base["id"]}])
    model.queue(tool_call("search_knowledge", {"question": "leave"}), "I can't search now.")
    messages, _ = await talk(client, headers, agent)
    [result] = [m for m in messages if m["type"] == "tool"]
    assert result["status"] == "error" and "The search didn't work" in result["content"]
    assert messages[-1]["content"] == "I can't search now."


async def test_with_the_practice_model(client, user, embedder):
    headers, _ = user
    key = (await client.post("/api-keys/", headers=headers, json={"name": "P", "provider_name": "practice", "model_name": "practice"})).json()
    base = await make_base(client, headers, embedder)
    await upload(client, headers, base)
    for kind in ("standard", "deep"):
        agent = await make_agent(client, headers, key["id"], agent_type=kind, knowledge_bases=[{"knowledge_base_id": base["id"]}])
        messages, _ = await talk(client, headers, agent, "Search for the days of leave")
        assert sources(messages)[0]["document"] == "policy.md", kind
        if kind == "standard":
            assert "policy.md" in messages[-1]["content"] and "thirty days" in messages[-1]["content"]


async def test_a_draft_can_suggest_one(client, user, embedder, api_key, model):
    headers, _ = user
    base = await make_base(client, headers, embedder)
    model.structured.update(name="n", description="d", role="r", task="t", instructions=["i"], agent_type="standard", knowledge_base_names=["handbook", "none"])
    draft = (await client.post("/agents/ai-generate", headers=headers, json={"user_prompt": "Answer HR questions", "api_key_id": api_key["id"]})).json()
    assert draft["knowledge_base_ids"] == [base["id"]]

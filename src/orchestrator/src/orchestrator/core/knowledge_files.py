"""Takes the text out of a file and cuts it into passages. Nothing of the file itself is kept."""
import io
import zipfile
from dataclasses import dataclass
from pathlib import PurePosixPath

from charset_normalizer import from_bytes
from langchain_text_splitters import Language, RecursiveCharacterTextSplitter

MAX_FILE_BYTES = 20_000_000
MAX_UNPACKED_BYTES = 200_000_000  # a Word file is a zip, and a small zip can hold gigabytes
MAX_TEXT_CHARS = 5_000_000  # about 2,000 pages
# Short enough for every embedding model, long enough to hold a thought. The overlap keeps a sentence at a cut in both.
PASSAGE_CHARS, OVERLAP_CHARS = 1500, 200

KINDS = {".pdf": "pdf", ".docx": "docx", ".md": "md", ".markdown": "md", ".txt": "txt"}
NO_TEXT = "There is no text in it. If it is a scan, run it through a program that recognizes text (OCR) first."

# [page number, or None for a file without pages; text]
Pages = list[tuple[int | None, str]]


class CantRead(ValueError):
    """Its message is for whoever added the file or page."""


@dataclass
class Passage:
    page: int | None
    text: str


def kind_of(filename: str) -> str:
    kind = KINDS.get(PurePosixPath(filename.lower()).suffix)
    if not kind:
        raise CantRead("Use a PDF, Word (.docx), Markdown or plain text file.")
    return kind


def read_file(kind: str, data: bytes) -> Pages:
    """Slow for a long PDF, so call it in a thread."""
    pages = {"pdf": _read_pdf, "docx": _read_docx}.get(kind, _read_text)(data)
    return clean_pages(pages)


def clean_pages(pages: Pages) -> Pages:
    pages = [(page, text.replace("\x00", "").strip()) for page, text in pages]  # PostgreSQL can't keep a zero character
    pages = [(page, text) for page, text in pages if text]
    if not pages:
        raise CantRead(NO_TEXT)
    if sum(len(text) for _, text in pages) > MAX_TEXT_CHARS:
        raise CantRead("It holds more text than fits in one document. Split it into parts.")
    return pages


def split(pages: Pages, kind: str) -> list[Passage]:
    size = {"chunk_size": PASSAGE_CHARS, "chunk_overlap": OVERLAP_CHARS}
    if kind in ("md", "docx", "web"):  # these arrive as Markdown, which is cut at headings where possible
        splitter = RecursiveCharacterTextSplitter.from_language(Language.MARKDOWN, **size)
    else:
        splitter = RecursiveCharacterTextSplitter(**size)
    return [Passage(page, text) for page, whole in pages for text in splitter.split_text(whole) if text.strip()]


def _read_text(data: bytes) -> Pages:
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:  # e.g. an older Windows file in Arabic
        found = from_bytes(data).best()
        if found is None:
            raise CantRead("This doesn't look like a text file.")
        text = str(found)
    return [(None, text)]


def _read_pdf(data: bytes) -> Pages:
    from pypdf import PdfReader
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted and not reader.decrypt(""):  # many are locked only against printing, without a password
            raise CantRead("It is protected with a password. Save a copy without one.")
        return [(number, page.extract_text()) for number, page in enumerate(reader.pages, start=1)]
    except CantRead:
        raise
    except Exception as error:  # pypdf raises all kinds of errors on a damaged file
        raise CantRead("The PDF is damaged and can't be read.") from error


def _read_docx(data: bytes) -> Pages:
    from docx import Document
    from docx.table import Table
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if sum(info.file_size for info in archive.infolist()) > MAX_UNPACKED_BYTES:
                raise CantRead("The Word file is too large once unpacked.")
        blocks = []
        for block in Document(io.BytesIO(data)).iter_inner_content():
            blocks.append(_table(block) if isinstance(block, Table) else _paragraph(block))
        return [(None, "\n\n".join(block for block in blocks if block))]
    except CantRead:
        raise
    except Exception as error:
        raise CantRead("The Word file is damaged, or it is an older .doc file. Save it as .docx.") from error


def _paragraph(paragraph) -> str:
    text = paragraph.text.strip()
    style = (paragraph.style.name or "") if paragraph.style is not None else ""
    level = style.removeprefix("Heading ")
    if text and style == "Title":
        return f"# {text}"
    if text and style.startswith("Heading ") and level.isdigit():
        return f"{'#' * min(int(level), 6)} {text}"
    return f"- {text}" if text and style.startswith("List") else text


def _table(table) -> str:
    rows = []
    for row in table.rows:
        cells = []
        for cell in row.cells:  # a merged cell comes once for every column it covers
            text = " ".join(cell.text.split())
            if not cells or text != cells[-1]:
                cells.append(text)
        rows.append(" | ".join(cells))
    return "\n".join(rows)

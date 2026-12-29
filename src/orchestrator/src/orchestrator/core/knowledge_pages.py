"""Reads one web page the way a file is read: its main text, without menus and ads.

It asks for the page once and runs none of its scripts. The page is opened from this computer, so an address on
the home or office network works too. That is by design in an app for one's own computer: see the setup guide.
"""
import asyncio
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx
import trafilatura
from fastapi.concurrency import run_in_threadpool

from src.orchestrator.core.knowledge_files import MAX_FILE_BYTES, CantRead, Pages, clean_pages, read_file

MAX_PAGE_BYTES = 5_000_000
MAX_REDIRECTS = 5
ANSWER_SECONDS, TOTAL_SECONDS = 10, 30
MIN_CHARS = 100  # below that it is a page that needs scripts, or a sign-in form
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; FustatAI)", "Accept": "text/html,application/xhtml+xml,application/pdf,text/plain"}

AS_PDF = "Open it in your browser, save it as a PDF and upload that."


@dataclass
class WebPage:
    url: str  # where the redirects ended
    title: str
    kind: str  # web, or pdf for a link to one
    size: int
    pages: Pages


def check_address(url: str) -> str:
    url = url.strip()
    try:
        parts = urlsplit(url)
        host, _ = parts.hostname, parts.port
    except ValueError:
        host = None
    if not host or parts.scheme not in ("http", "https"):
        raise CantRead("Enter a full address that starts with http:// or https://")
    if parts.username or parts.password:
        raise CantRead("Leave the name and password out of the address.")
    return url


async def read_page(url: str) -> WebPage:
    address, kind, data = await _open(url)
    name = urlsplit(address).path.rstrip("/").rsplit("/", 1)[-1]
    if kind == "application/pdf":
        return WebPage(address, name or address, "pdf", len(data), await run_in_threadpool(read_file, "pdf", data))
    if kind == "text/plain":
        return WebPage(address, name or address, "txt", len(data), await run_in_threadpool(read_file, "txt", data))
    title, pages = await run_in_threadpool(_main_text, data, address)
    return WebPage(address, title or address, "web", len(data), pages)


async def _open(url: str) -> tuple[str, str, bytes]:
    try:
        async with asyncio.timeout(TOTAL_SECONDS):
            async with httpx.AsyncClient(follow_redirects=True, max_redirects=MAX_REDIRECTS, timeout=ANSWER_SECONDS, headers=HEADERS) as client:
                async with client.stream("GET", check_address(url)) as answer:
                    kind = _check_answer(answer)
                    limit = MAX_FILE_BYTES if kind == "application/pdf" else MAX_PAGE_BYTES
                    data = bytearray()
                    async for part in answer.aiter_bytes():
                        data += part
                        if len(data) > limit:
                            raise CantRead(f"The page is larger than {limit // 1_000_000} MB.")
                    return check_address(str(answer.url)), kind, bytes(data)
    except TimeoutError:
        raise CantRead(f"The page took longer than {TOTAL_SECONDS} seconds. Try again later.") from None
    except httpx.TimeoutException:
        raise CantRead("The site didn't answer in time. Try again later.") from None
    except httpx.TooManyRedirects:
        raise CantRead("The site keeps sending on to another address.") from None
    except (httpx.HTTPError, httpx.InvalidURL) as error:
        raise CantRead("The site couldn't be reached. Check the address and your connection.") from error


def _check_answer(answer: httpx.Response) -> str:
    if answer.status_code in (401, 402, 403, 429, 451):
        raise CantRead(f"The site doesn't let FustatAI read this page. {AS_PDF}")
    if answer.status_code in (404, 410):
        raise CantRead("The site has no page at this address.")
    if answer.status_code >= 400:
        raise CantRead(f"The site answered with an error ({answer.status_code}). Try again later.")
    kind = answer.headers.get("content-type", "text/html").split(";")[0].strip().lower()
    if kind in ("text/html", "application/xhtml+xml"):
        return "text/html"
    if kind in ("application/pdf", "text/plain"):
        return kind
    raise CantRead("This address is not a web page or PDF. Download the file and upload it, if it is one FustatAI can read.")


def _main_text(data: bytes, url: str) -> tuple[str | None, Pages]:
    text = trafilatura.extract(data, url=url, output_format="markdown", include_comments=False) or ""
    if len(text.strip()) < MIN_CHARS:
        raise CantRead(f"There is almost no text on this page without a browser. It may need a sign-in or scripts. {AS_PDF}")
    found = trafilatura.extract_metadata(data, default_url=url)
    return (found.title if found else None), clean_pages([(None, text)])

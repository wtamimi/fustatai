"""The log: the terminal and logs/fustatai.log get the same lines, made with Python's own logging module.

To log something, use a logger named after the module, as everywhere in Python:

    logger = logging.getLogger(__name__)
    logger.info("%s created agent %r (%s)", user.username, agent.name, agent.id)

Model keys, passwords, tool settings and chat text must never get here. Errors and libraries can repeat them in
their messages, so of an error only its kind and place are written, and of a library's message only its place.
"""
import logging
import traceback
import uuid
from contextvars import ContextVar
from logging.handlers import RotatingFileHandler
from pathlib import Path

LOG_FILE: Path | None = Path(__file__).resolve().parents[2] / "logs" / "fustatai.log"  # the tests set None: no file
MAX_BYTES = 5_000_000
OLD_FILES = 3
LEVELS = ("DEBUG", "INFO", "WARNING", "ERROR")

# Whose messages are written as they are. The queries of SQLAlchemy (DB_ECHO) come without their values, see database.py.
TRUSTED = ("src", "uvicorn", "sqlalchemy")
# Errors whose message is only about the code
CODE_ERRORS = (AttributeError, ImportError, NameError)

# Ties together the lines of one request. It is "-" outside of one, e.g. when the service starts.
request_id: ContextVar[str] = ContextVar("request_id", default="-")


class RequestId:
    """Middleware that gives each request an id. It stays set to the end of a streamed answer."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            request_id.set(uuid.uuid4().hex[:8])
        await self.app(scope, receive, send)


def _status(error: BaseException) -> int | None:
    """The HTTP status that a model provider or tool server answered with."""
    for source, name in ((error, "status_code"), (getattr(error, "response", None), "status_code"), (error, "code")):
        if isinstance(status := getattr(source, name, None), int):
            return status
    return None


def error_kind(error: BaseException) -> str:
    """What may be written about an error: its type and status. Its message only if it is one of our own, which
    never hold anything private, or about the code."""
    while isinstance(error, BaseExceptionGroup):  # connection errors arrive wrapped in these
        error = error.exceptions[0]
    kind = type(error).__name__
    if (status := _status(error)) is not None:
        kind += f" ({status})"
    if type(error).__module__.startswith("src.") or isinstance(error, CODE_ERRORS):
        kind += f": {error}"
    return kind


def _trace(error: BaseException) -> str:
    """Like Python's own, without the messages of the errors."""
    parts, seen = [], set()

    def add(error: BaseException | None) -> None:
        if error is None or id(error) in seen:
            return
        seen.add(id(error))
        add(error.__cause__ or (None if error.__suppress_context__ else error.__context__))
        group = isinstance(error, BaseExceptionGroup)
        parts.append("".join(traceback.format_tb(error.__traceback__)) + (type(error).__name__ if group else error_kind(error)))
        for inner in error.exceptions if group else ():
            add(inner)

    add(error)
    return "\n\n".join(parts)


class LogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        if record.name.split(".")[0] in TRUSTED:
            text = record.getMessage().strip()
        else:
            text = f"Message left out, it could hold private text. It is at {record.filename}:{record.lineno}"
        line = f"{self.formatTime(record)} {record.levelname:<7} [{request_id.get()}] {record.name}: {text}"
        if record.exc_info and record.exc_info[1]:
            line += "\n" + _trace(record.exc_info[1])
        return line


def setup_logging(level: str) -> None:
    """level is for our own code. Libraries stay at WARNING: at DEBUG some write whole requests, chat text included."""
    known = level in LEVELS
    wanted = logging.getLevelName(level) if known else logging.INFO
    root = logging.getLogger()
    for handler in root.handlers[:]:  # e.g. those that the MCP library makes when it is imported
        root.removeHandler(handler)
        handler.close()
    handlers, problem = [logging.StreamHandler()], None
    if LOG_FILE:
        try:
            LOG_FILE.parent.mkdir(exist_ok=True)
            handlers.append(RotatingFileHandler(LOG_FILE, maxBytes=MAX_BYTES, backupCount=OLD_FILES, encoding="utf-8"))
        except OSError as error:  # a log file isn't worth stopping for
            problem = error
    for handler in handlers:
        handler.setFormatter(LogFormatter())
        root.addHandler(handler)
    root.setLevel(logging.WARNING)
    logging.getLogger("src").setLevel(wanted)
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        logging.getLogger(name).setLevel(max(wanted, logging.INFO))
    for name in ("uvicorn", "uvicorn.access", "sqlalchemy.engine.Engine"):  # they write to the terminal themselves
        logging.getLogger(name).handlers.clear()
        logging.getLogger(name).propagate = True

    logger = logging.getLogger(__name__)
    if not known:
        logger.warning("LOG_LEVEL is none of %s, so it is INFO", ", ".join(LEVELS))
    if problem:
        logger.warning("Can't write to %s (%s), so the log is only in the terminal", LOG_FILE, problem.strerror)

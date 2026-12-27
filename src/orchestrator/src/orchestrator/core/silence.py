"""Ends a model call that has gone silent. A provider can stop answering without closing the connection, and most of
LangChain's packages then wait forever. Any model that LangChain streams gets the same limit here."""
import asyncio
from functools import lru_cache

from langchain_core.language_models.chat_models import BaseChatModel

# Between two pieces of an answer, not for the whole of it: some models think for minutes before their first word.
# Below 300, where the web app's own connection to this service gives up.
SILENCE_SECONDS = 240
# After the model said it's done. Only its token count can still come.
LAST_PIECE_SECONDS = 15
FINISH_KEYS = ("finish_reason", "stop_reason", "done_reason")


class ModelWentSilent(Exception):
    """Its message is for the chat."""

    def __init__(self, model: str):
        super().__init__(f"The model {model} sent nothing for {SILENCE_SECONDS // 60} minutes, so the chat stopped waiting. "
                         "Send your message again, or try another model.")


def _is_last(chunk) -> bool:
    found = {**(chunk.message.response_metadata or {}), **(chunk.generation_info or {})}
    return any(found.get(key) for key in FINISH_KEYS)


async def _until_silent(chunks, model: str):
    finished = False
    try:
        while True:
            limit = asyncio.timeout(LAST_PIECE_SECONDS if finished else SILENCE_SECONDS)
            try:
                async with limit:
                    chunk = await anext(chunks)
            except StopAsyncIteration:
                return
            except TimeoutError:
                if not limit.expired():  # one of the library's own
                    raise
                if finished:  # the answer is complete, only the connection was left open
                    return
                raise ModelWentSilent(model) from None
            finished = finished or _is_last(chunk)
            yield chunk
    finally:
        await chunks.aclose()


@lru_cache
def ends_when_silent(model_class: type[BaseChatModel]) -> type[BaseChatModel]:
    """The same class with the limit. It keeps its name, which LangChain and traces go by."""
    class Limited(model_class):
        async def _astream(self, *args, **kwargs):
            name = getattr(self, "model_name", None) or getattr(self, "model", "")
            async for chunk in _until_silent(super()._astream(*args, **kwargs), name):
                yield chunk

    Limited.__name__, Limited.__qualname__, Limited.__module__ = model_class.__name__, model_class.__qualname__, model_class.__module__
    return Limited

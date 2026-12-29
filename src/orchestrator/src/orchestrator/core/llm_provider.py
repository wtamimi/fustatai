"""LLM-agnostic model factory: one model connection row becomes a LangChain chat model, or an embedding model."""
import os

from langchain_core.embeddings import Embeddings
from langchain_core.language_models.chat_models import BaseChatModel

from src.core.encryption import Lost
from src.orchestrator.core.silence import ends_when_silent

PROVIDER_ALIASES = {
    "openai": "openai",
    "anthropic": "anthropic",
    "claude": "anthropic",
    "google": "google",
    "gemini": "google",
    "google_genai": "google",
    "groq": "groq",
    "ollama": "ollama",
    "ollama_chat": "ollama",
    "practice": "practice",
}
KEYLESS = ("ollama", "practice")  # Ollama may have one, for its cloud
EMBEDDERS = ("openai", "google", "ollama", "practice")  # Anthropic and Groq have no embedding models

# Where each provider answers, in the form its library expects. The web app fills in the same ones, from models.ts.
ENDPOINTS = {
    "openai": "https://api.openai.com/v1",
    "anthropic": "https://api.anthropic.com",
    "google": "https://generativelanguage.googleapis.com",
    "groq": "https://api.groq.com",
    "ollama": "http://localhost:11434",
}
# These libraries add the version path themselves, but the providers' docs and FustatAI's first version give it too.
VERSION_PATHS = {"anthropic": ("/v1",), "google": ("/v1beta", "/v1"), "groq": ("/openai/v1",), "ollama": ("/v1", "/api")}


def normalize_provider(provider: str) -> str:
    key = (provider or "").strip().lower().replace("-", "_").replace(" ", "_")
    if key not in PROVIDER_ALIASES:
        raise ValueError(f"Unsupported provider: {provider}")
    return PROVIDER_ALIASES[key]


def endpoint_for(provider: str, base_url: str | None) -> str:
    """Where to call a normalized provider. Without an address, as older connections have it, that's the provider's own."""
    endpoint = (base_url or "").strip().rstrip("/") or ENDPOINTS[provider]
    for path in VERSION_PATHS.get(provider, ()):
        if endpoint.endswith(path):
            return endpoint.removesuffix(path)
    return endpoint


def _ollama_auth(api_key: str | None):
    """Sends this model's key, or none. The library itself would send OLLAMA_API_KEY from the server's own environment.
    A header among its settings would work too, but those can show up in a trace."""
    def auth(request):
        if api_key:
            request.headers["Authorization"] = f"Bearer {api_key}"
        elif request.headers.get("Authorization") == f"Bearer {os.getenv('OLLAMA_API_KEY')}":
            del request.headers["Authorization"]
        return request
    return auth


def _check_key(provider: str, api_key: str | None) -> None:
    if not api_key and provider not in KEYLESS:
        # Without this, some of the libraries below would use a key from the server's own environment.
        raise ValueError("This model has no API key yet. Add one under Models.")


def get_llm(provider: str, api_key: str | None, model: str, base_url: str | None = None) -> BaseChatModel:
    """Return a chat model for the provider. base_url points at self-hosted or OpenAI-compatible endpoints."""
    provider = normalize_provider(provider)
    model = model.strip()
    _check_key(provider, api_key)

    if provider == "practice":
        from src.orchestrator.core.practice_model import PracticeModel
        return PracticeModel()
    # Always given, so that a key only goes where the form says, not to an address in the server's own environment.
    base_url = endpoint_for(provider, base_url)
    # ends_when_silent takes the place of stream_chunk_timeout, a limit that only two of these libraries have.
    if provider == "openai":
        from langchain_openai import ChatOpenAI
        # With any address, the library stops counting tokens and noticing answers that were cut off. OpenAI's own can do both.
        own = True if base_url == ENDPOINTS["openai"] else None
        return ends_when_silent(ChatOpenAI)(api_key=api_key, model=model, base_url=base_url, streaming=True, stream_usage=own,
                                            require_finish_signal=own, stream_chunk_timeout=None)
    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic
        return ends_when_silent(ChatAnthropic)(api_key=api_key, model=model, base_url=base_url, streaming=True, stream_chunk_timeout=None)
    if provider == "google":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ends_when_silent(ChatGoogleGenerativeAI)(api_key=api_key, model=model, base_url=base_url, streaming=True)
    if provider == "groq":
        from langchain_groq import ChatGroq
        return ends_when_silent(ChatGroq)(api_key=api_key, model=model, base_url=base_url, streaming=True)
    # A local Ollama needs no key, its cloud does.
    from langchain_ollama import ChatOllama
    return ends_when_silent(ChatOllama)(model=model, base_url=base_url, client_kwargs={"auth": _ollama_auth(api_key)})


def get_embeddings(provider: str, api_key: str | None, model: str, base_url: str | None = None) -> Embeddings:
    """Return an embedding model: it turns a text into numbers, so that texts with a similar meaning are close."""
    provider = normalize_provider(provider)
    model = model.strip()
    if provider not in EMBEDDERS:
        raise ValueError("This provider has no embedding models. Pick another one under Models.")
    _check_key(provider, api_key)
    if provider == "practice":
        from src.orchestrator.core.practice_embeddings import PracticeEmbeddings
        return PracticeEmbeddings()
    base_url = endpoint_for(provider, base_url)
    if provider == "openai":
        from langchain_openai import OpenAIEmbeddings
        # Our passages are far below the limit that the library would check. Checking makes it send numbers instead of
        # text, which other servers with OpenAI's API don't understand.
        return OpenAIEmbeddings(api_key=api_key, model=model, base_url=base_url, check_embedding_ctx_length=False)
    if provider == "google":
        from langchain_google_genai import GoogleGenerativeAIEmbeddings
        return GoogleGenerativeAIEmbeddings(google_api_key=api_key, model=model, base_url=base_url)
    from langchain_ollama import OllamaEmbeddings
    return OllamaEmbeddings(model=model, base_url=base_url, client_kwargs={"auth": _ollama_auth(api_key)})


def _check_readable(api_key_row) -> None:
    if isinstance(api_key_row.secret_key, Lost):
        raise ValueError(f"The saved key of {api_key_row.name} can't be read, because the key that encrypts it changed. "
                         "Enter it again under Models.")


def get_embeddings_for(api_key_row) -> Embeddings:
    _check_readable(api_key_row)
    return get_embeddings(api_key_row.provider_name, api_key_row.secret_key, api_key_row.model_name, api_key_row.base_url)


def get_llm_for(api_key_row, connect: bool = True) -> BaseChatModel:
    """Without connect, the model is never called: it only completes a graph that reads a conversation."""
    if connect:
        _check_readable(api_key_row)
    return get_llm(
        provider=api_key_row.provider_name,
        api_key=api_key_row.secret_key if connect else "not-used",
        model=api_key_row.model_name,
        base_url=api_key_row.base_url,
    )

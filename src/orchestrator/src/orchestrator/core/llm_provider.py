"""LLM-agnostic model factory: one LLM connection row becomes a LangChain chat model."""
from langchain_core.language_models.chat_models import BaseChatModel

from src.core.encryption import Lost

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
KEYLESS = ("ollama", "practice")


def normalize_provider(provider: str) -> str:
    key = (provider or "").strip().lower().replace("-", "_").replace(" ", "_")
    if key not in PROVIDER_ALIASES:
        raise ValueError(f"Unsupported provider: {provider}")
    return PROVIDER_ALIASES[key]


def get_llm(provider: str, api_key: str | None, model: str, base_url: str | None = None) -> BaseChatModel:
    """Return a chat model for the provider. base_url points at self-hosted or OpenAI-compatible endpoints."""
    provider = normalize_provider(provider)
    base_url = (base_url or "").strip() or None
    model = model.strip()
    if not api_key and provider not in KEYLESS:
        # Without this, some of the libraries below would use a key from the server's own environment.
        raise ValueError("This model has no key yet. Add one under Models.")

    if provider == "practice":
        from src.orchestrator.core.practice_model import PracticeModel
        return PracticeModel()
    if provider == "openai":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(api_key=api_key, model=model, base_url=base_url, streaming=True)
    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic
        kwargs = {"base_url": base_url} if base_url else {}
        return ChatAnthropic(api_key=api_key, model=model, streaming=True, **kwargs)
    if provider == "google":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(api_key=api_key, model=model, streaming=True)
    if provider == "groq":
        from langchain_groq import ChatGroq
        kwargs = {"base_url": base_url} if base_url else {}
        return ChatGroq(api_key=api_key, model=model, streaming=True, **kwargs)
    # ollama runs locally and needs no key
    from langchain_ollama import ChatOllama
    kwargs = {"base_url": base_url} if base_url else {}
    return ChatOllama(model=model, **kwargs)


def get_llm_for(api_key_row, connect: bool = True) -> BaseChatModel:
    """Without connect, the model is never called: it only completes a graph that reads a conversation."""
    if connect and isinstance(api_key_row.secret_key, Lost):
        raise ValueError(f"The saved key of {api_key_row.name} can't be read, because the key that encrypts it changed. "
                         "Enter it again under Models.")
    return get_llm(
        provider=api_key_row.provider_name,
        api_key=api_key_row.secret_key if connect else "not-used",
        model=api_key_row.model_name,
        base_url=api_key_row.base_url,
    )

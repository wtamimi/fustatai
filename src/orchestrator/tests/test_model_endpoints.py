"""Every provider is called at the endpoint that the model form shows."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

import pytest

from src.orchestrator.core.llm_provider import ENDPOINTS, endpoint_for, get_llm


@pytest.fixture
def server():
    """Notes which paths are called and with which key, and answers nothing useful."""
    paths, keys = [], []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            self.rfile.read(int(self.headers.get("Content-Length", 0)))
            paths.append(self.path.split("?")[0])
            keys.append(self.headers.get("Authorization"))
            self.send_response(404)
            self.send_header("Content-Length", "0")
            self.end_headers()

        def log_message(self, *args):
            pass

    http = HTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=http.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{http.server_port}", paths, keys
    http.shutdown()
    http.server_close()


# The second path is how the provider's own docs or FustatAI's first version write it.
@pytest.mark.parametrize("provider, path, called", [
    ("openai", "/v1", "/v1/chat/completions"),
    ("anthropic", "", "/v1/messages"), ("anthropic", "/v1/", "/v1/messages"),
    ("google", "", "/v1beta/models/a-model:"), ("google", "/v1/", "/v1beta/models/a-model:"), ("google", "/v1beta", "/v1beta/models/a-model:"),
    ("groq", "", "/openai/v1/chat/completions"), ("groq", "/openai/v1", "/openai/v1/chat/completions"),
    ("ollama", "", "/api/chat"), ("ollama", "/v1", "/api/chat"), ("ollama", "/api", "/api/chat"),
])
async def test_the_endpoint_is_called(server, provider, path, called):
    address, paths, _ = server
    with pytest.raises(Exception):
        await get_llm(provider, "a-key", "a-model", address + path).ainvoke("Hi")
    assert paths and all(p.startswith(called) for p in paths)


@pytest.mark.parametrize("key, sent", [("a-cloud-key", "Bearer a-cloud-key"), ("", None), (None, None)])
async def test_ollama_gets_the_models_own_key_or_none(server, monkeypatch, key, sent):
    monkeypatch.setenv("OLLAMA_API_KEY", "from-the-server")
    address, _, keys = server
    llm = get_llm("ollama", key, "a-model", address)
    assert "a-cloud-key" not in repr(llm)
    with pytest.raises(Exception):
        await llm.ainvoke("Hi")
    with pytest.raises(Exception):
        llm.invoke("Hi")
    assert keys == [sent, sent]


@pytest.mark.parametrize("path", ["", "/", "/api", "/v1"])
def test_ollamas_cloud_by_any_of_its_addresses(path):
    assert endpoint_for("ollama", f"https://ollama.com{path}") == "https://ollama.com"


@pytest.mark.parametrize("provider", ENDPOINTS)
def test_without_an_endpoint_it_is_the_providers_own(provider):
    assert endpoint_for(provider, None) == endpoint_for(provider, " ") == endpoint_for(provider, ENDPOINTS[provider] + "/") == ENDPOINTS[provider]


def test_an_address_in_the_servers_environment_is_not_used(monkeypatch):
    monkeypatch.setenv("OPENAI_BASE_URL", "https://elsewhere.example/v1")
    monkeypatch.setenv("OPENAI_API_BASE", "https://elsewhere.example/v1")
    assert str(get_llm("openai", "a-key", "a-model").root_client.base_url) == "https://api.openai.com/v1/"


def test_openai_itself_counts_tokens_and_other_servers_need_not():
    own, other = get_llm("openai", "a-key", "a-model", ENDPOINTS["openai"]), get_llm("openai", "a-key", "a-model", "https://elsewhere.example/v1")
    assert own.stream_usage and own.require_finish_signal
    assert not other.stream_usage and not other.require_finish_signal

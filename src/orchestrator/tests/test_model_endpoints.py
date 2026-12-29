"""Every provider is called at the endpoint that the model form shows."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

import pytest

from src.models.api_key import ApiKey
from src.orchestrator.core.knowledge import explain
from src.orchestrator.core.llm_provider import ENDPOINTS, endpoint_for, get_embeddings, get_llm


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


# What each provider sends back for the texts it got.
ANSWERS = {
    "/v1/embeddings": lambda sent: {"object": "list", "model": "m", "usage": {"prompt_tokens": 1, "total_tokens": 1},
                                    "data": [{"object": "embedding", "index": i, "embedding": [len(t), 1.0]} for i, t in enumerate(sent["input"])]},
    "/v1beta/models/a-model:batchEmbedContents": lambda sent: {"embeddings": [{"values": [len(r["content"]["parts"][0]["text"]), 1.0]} for r in sent["requests"]]},
    "/api/embed": lambda sent: {"model": "m", "embeddings": [[len(t), 1.0] for t in ([sent["input"]] if isinstance(sent["input"], str) else sent["input"])]},
}


@pytest.fixture
def embedding_server():
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            sent = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            answer = ANSWERS.get(self.path.split("?")[0])
            body = json.dumps(answer(sent) if answer else {"error": "not here"}).encode()
            self.send_response(200 if answer else 404)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    http = HTTPServer(("127.0.0.1", 0), Handler)
    Thread(target=http.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{http.server_port}"
    http.shutdown()
    http.server_close()


@pytest.mark.parametrize("provider, path", [("openai", "/v1"), ("google", ""), ("ollama", "")])
async def test_embeddings_come_back_in_order(embedding_server, provider, path):
    model = get_embeddings(provider, "a-key", "a-model", embedding_server + path)
    assert await model.aembed_documents(["one", "three", "seven"]) == [[3, 1], [5, 1], [5, 1]]
    assert await model.aembed_query("four") == [4, 1]


async def test_a_model_that_ollama_does_not_have(server):
    address, _, _ = server
    with pytest.raises(Exception) as caught:
        await get_embeddings("ollama", "", "embeddinggemma", address).aembed_query("Hi")
    row = ApiKey(name="Local", provider_name="ollama", model_name="embeddinggemma", base_url=address)
    assert "ollama pull embeddinggemma" in explain(caught.value, row)
    with pytest.raises(Exception) as caught:
        await get_embeddings("ollama", "", "embeddinggemma", "http://127.0.0.1:1").aembed_query("Hi")
    assert "Start it, then try again" in explain(caught.value, row)

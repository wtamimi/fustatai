"""The log: where it goes, how much it holds, and that nothing private gets into it."""
import logging
import re

import httpx
import pytest
from langchain_core.tools import StructuredTool, ToolException
from sqlalchemy import text as sql

from src.core import logs
from src.core.database import async_session
from src.orchestrator.core import mcp_service
from src.orchestrator.core.mcp_service import LocalToolsOff
from tests.fakes import ScriptedModel, patch_models, tool_call
from tests.helpers import ask, make_agent, run
from tests.test_mcp_and_generate import make_server
from tests.test_teams import make_team

LINE = re.compile(r"^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,\d{3} (\w+) +\[([0-9a-f]{8}|-)\] ([\w.]+): (.*)$", re.M)
ours = logging.getLogger("src.tests")


class Log:
    def __init__(self, file):
        self.file = file

    @property
    def text(self) -> str:
        return self.file.read_text(encoding="utf-8")

    @property
    def lines(self) -> list[tuple[str, str, str, str]]:
        """(level, request id, logger, message)"""
        return LINE.findall(self.text)

    def ids(self, message: str) -> list[str]:
        return [request for _, request, _, text in self.lines if message in text]


@pytest.fixture
def log(tmp_path, monkeypatch):
    monkeypatch.setattr(logs, "LOG_FILE", tmp_path / "logs" / "fustatai.log")
    logs.setup_logging("INFO")
    yield Log(logs.LOG_FILE)
    logs.LOG_FILE = None
    logs.setup_logging("INFO")


async def new_thread(client, headers) -> str:
    return (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]


def test_the_file_and_the_terminal_get_the_same(log, capsys):
    logs.setup_logging("INFO")  # again, now that capsys holds the terminal
    ours.info("Hello %s", "مرحبا")
    logging.getLogger("uvicorn.access").info('%s - "%s %s HTTP/%s" %d', "127.0.0.1:1", "GET", "/", "1.1", 200)
    assert [line[0::2] + line[3:] for line in log.lines] == [
        ("INFO", "src.tests", "Hello مرحبا"), ("INFO", "uvicorn.access", '127.0.0.1:1 - "GET / HTTP/1.1" 200')]
    assert capsys.readouterr().err == log.text


@pytest.mark.parametrize("level, written", [
    ("DEBUG", ["debug", "info", "warning", "error"]), ("INFO", ["info", "warning", "error"]),
    ("WARNING", ["warning", "error"]), ("ERROR", ["error"]),
])
def test_log_level(log, level, written):
    logs.setup_logging(level)
    for name in ("debug", "info", "warning", "error"):
        getattr(ours, name)(name)
        logging.getLogger("openai._base_client").log(logging.DEBUG, "Request options: %s", {"messages": ["private"]})
    assert [text for *_, text in log.lines] == written


def test_an_unknown_level_counts_as_info(log):
    logs.setup_logging("LOUD")
    ours.debug("debug")
    ours.info("info")
    assert [text for *_, text in log.lines] == ["LOG_LEVEL is none of DEBUG, INFO, WARNING, ERROR, so it is INFO", "info"]


def test_old_files_go(log, monkeypatch):
    monkeypatch.setattr(logs, "MAX_BYTES", 2000)
    logs.setup_logging("INFO")
    for number in range(200):
        ours.info("Line %03d", number)
    files = sorted(log.file.parent.iterdir())
    assert [f.name for f in files] == ["fustatai.log", "fustatai.log.1", "fustatai.log.2", "fustatai.log.3"]
    assert all(f.stat().st_size <= 2000 for f in files)
    assert "Line 199" in log.text


def test_a_folder_that_cant_be_written_stops_nothing(tmp_path, monkeypatch, capsys, log):
    (tmp_path / "taken").write_text("a file, not a folder")
    monkeypatch.setattr(logs, "LOG_FILE", tmp_path / "taken" / "fustatai.log")
    logs.setup_logging("INFO")
    ours.info("Still here")
    written = capsys.readouterr().err
    assert "so the log is only in the terminal" in written and "Still here" in written


async def test_one_id_for_each_request(client, user, api_key, model, log):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])
    thread_id = await new_thread(client, headers)
    for text in ("one", "two"):
        await run(client, headers, thread_id, agent["id"], text)
    started, finished = log.ids(" started: "), log.ids(" finished after ")
    assert started == finished and len(set(started)) == 2
    assert log.ids("Built 'Helper'") == started[:1]
    assert "-" not in [request for _, request, _, _ in log.lines]


async def test_changes_and_sign_ins(client, log):
    signed_up = (await client.post("/auth/signup", json={"username": "log.reader", "password": "password-1"})).json()
    headers = {"Authorization": f"Bearer {signed_up['access_token']}"}
    await client.post("/auth/login", json={"username": "log.reader", "password": "wrong-password"})
    await client.post("/auth/login", json={"username": "my-password-by-mistake", "password": "x"})
    skill = (await client.post("/skills/", headers=headers, json={"name": "notes", "description": "d", "content": "c"})).json()
    await client.delete(f"/skills/{skill['id']}", headers=headers)
    await client.post("/auth/logout", headers=headers)
    assert [(level, text) for level, _, _, text in log.lines] == [
        ("INFO", "log.reader signed up"), ("INFO", "log.reader signed in"),
        ("WARNING", "Sign-in refused for log.reader"), ("WARNING", "Sign-in refused for an unknown username"),
        ("INFO", f"log.reader created skill 'notes' ({skill['id']})"), ("INFO", f"log.reader deleted skill {skill['id']}"),
        ("INFO", "log.reader signed out"),
    ]


async def test_a_name_cant_write_a_line_of_its_own(client, user, api_key, log):
    headers, _ = user
    await make_agent(client, headers, api_key["id"], name="A\n2026-01-01 00:00:00,000 ERROR   [-] src.main: made up")
    assert len(log.text.splitlines()) == len(log.lines) == 1


async def test_tools_and_approvals_in_a_team(client, user, api_key, model, log):
    """The lead's call to its agent and the agent's own tool both show, and a waiting approval isn't a failure."""
    headers, _ = user
    server = await make_server(client, headers, "supervised")
    agent = await make_agent(client, headers, api_key["id"], mcp_servers=[{"mcp_server_id": server["id"]}])
    team = await make_team(client, headers, api_key, [agent])
    thread_id = await new_thread(client, headers)
    model.queue(tool_call(ask(agent), {"task": "echo hi"}), tool_call("echo", {"text": "hi"}))
    await run(client, headers, thread_id, team["id"], "echo hi")
    said = [re.sub(r"\d+\.\d s", "0 s", text) for *_, name, text in log.lines if "orchestrator.helpers" in name]
    assert said == ["Tool 'echo' waits for approval"]
    assert log.ids(" waits for an approval after ")

    model.queue("Said hi", "Done")
    await run(client, headers, thread_id, team["id"], command={"resume": [{"type": "accept", "args": None}]})
    said = [re.sub(r"\d+\.\d s", "0 s", text) for *_, name, text in log.lines if "orchestrator.helpers" in name]
    assert said[1:] == ["Tool 'echo': the person chose accept", "Tool 'echo' finished in 0 s", f"Tool '{ask(agent)}' finished in 0 s"]
    assert not [line for line in log.lines if line[0] != "INFO"]


PRIVATE = ["sk-private-key", "tool-private-key", "private-password", "private question", "private answer", "private argument",
           "private edit", "private reply", "private result", "private instructions"]


async def test_nothing_private_is_written(client, monkeypatch, log):
    """A whole pass at the most detailed level, with errors that repeat what is private, as real ones do."""
    logs.setup_logging("DEBUG")
    signed_up = (await client.post("/auth/signup", json={"username": "private.pass", "password": "private-password"})).json()
    headers = {"Authorization": f"Bearer {signed_up['access_token']}"}
    await client.post("/auth/login", json={"username": "private-password", "password": "private-password"})
    key = (await client.post("/api-keys/", headers=headers, json={
        "name": "Mine", "provider_name": "openai", "model_name": "gpt", "secret_key": "sk-private-key"})).json()
    server = (await client.post("/mcp-servers/", headers=headers, json={
        "name": "Search", "transport": "streamable_http", "mode": "supervised",
        "config_json": {"url": "http://127.0.0.1:9/mcp?key=tool-private-key"}})).json()
    assert (await client.get(f"/mcp-servers/{server['id']}/tools", headers=headers)).status_code == 502

    async def search(server):
        async def call(text: str) -> str:
            if "edit" in text:
                raise ToolException(f"{PRIVATE[1]} refused {text}")
            return "private result"
        return [StructuredTool.from_function(coroutine=call, name="search", description="Search")]

    monkeypatch.setattr(mcp_service, "get_server_tools", search)
    model = ScriptedModel()
    patch_models(monkeypatch, model)
    agent = await make_agent(client, headers, key["id"], instructions="private instructions", mcp_servers=[{"mcp_server_id": server["id"]}])

    async def chat(decision):
        thread_id = await new_thread(client, headers)
        model.queue(tool_call("search", {"text": "private argument"}))
        await run(client, headers, thread_id, agent["id"], "private question")
        model.queue("private answer")
        return await run(client, headers, thread_id, agent["id"], command={"resume": [decision]})

    await chat({"type": "accept", "args": None})
    await chat({"type": "response", "args": "private reply"})
    failed = await chat({"type": "edit", "args": {"args": {"text": "private edit"}}})
    assert failed[-1][0] == "error" and "private edit" in failed[-1][1]["message"]  # the person sees why

    class Refused(Exception):
        status_code = 401

    def refuse(self, messages, *args, **kwargs):
        raise Refused(f"Wrong key {PRIVATE[0]}, in answer to {messages[-1].content}")

    monkeypatch.setattr(ScriptedModel, "_generate", refuse)
    await run(client, headers, await new_thread(client, headers), agent["id"], "private question")
    skill = (await client.post("/skills/", headers=headers, json={"name": "notes", "description": "d", "content": "private instructions"})).json()
    tested = await client.post(f"/skills/{skill['id']}/test", headers=headers, json={"api_key_id": key["id"], "message": "private question"})
    assert tested.status_code == 502
    logging.getLogger("mcp.client.streamable_http").warning("Raw result: private result")
    logging.getLogger("asyncio").error("Task exception was never retrieved: %r", ValueError("private answer"))

    assert [word for word in PRIVATE if word in log.text] == []
    for expected in ("Sign-in refused for an unknown username", "Could not reach tool 'Search'", "ConnectError",
                     "Tool 'search' waits for approval", "Tool 'search' finished", "Tool 'search' failed after", "ToolException",
                     "Tool 'search': the person chose response", "failed after 0.0 s: Refused (401)", "in refuse",
                     "The test of skill 'notes' with model 'Mine' failed", "Model 'ScriptedModel' answered in",
                     "It is at test_logs.py:"):
        assert expected in log.text, expected


async def test_a_database_error_keeps_its_values(log):
    with pytest.raises(Exception) as error:
        async with async_session() as db:
            await db.execute(sql("SELECT CAST(:value AS text) FROM no_such_table"), {"value": "private answer"})
    assert "no_such_table" in str(error.value) and "private answer" not in str(error.value)


def test_what_is_said_about_an_error():
    request = httpx.Request("GET", "http://x/?key=private")
    refused = httpx.HTTPStatusError("private", request=request, response=httpx.Response(403, request=request))
    assert logs.error_kind(ExceptionGroup("private", [ExceptionGroup("private", [refused])])) == "HTTPStatusError (403)"
    assert logs.error_kind(ValueError("private")) == "ValueError"
    assert logs.error_kind(AttributeError("'X' object has no attribute 'y'")) == "AttributeError: 'X' object has no attribute 'y'"
    assert logs.error_kind(LocalToolsOff("Files")).startswith("LocalToolsOff: Files: Tools that run a command")

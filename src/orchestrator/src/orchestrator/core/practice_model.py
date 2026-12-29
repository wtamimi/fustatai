"""The practice model: a script that behaves like a model, so FustatAI runs without a key.

It is for trying the app, building pages and testing. It understands nothing: a few words in the last
message decide what it does (see docs/developer/testing.md), and every answer says that it isn't a real model.
"""
import asyncio
import json
import re
import uuid
from collections.abc import AsyncIterator, Iterator
from textwrap import shorten
from typing import Any

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, AIMessageChunk, BaseMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.messages.tool import tool_call_chunk
from langchain_core.outputs import ChatGeneration, ChatGenerationChunk, ChatResult
from langchain_core.runnables import Runnable, RunnableLambda
from langchain_core.utils.function_calling import convert_to_openai_tool
from pydantic import Field

from src.orchestrator.core.tool_names import DEEP_TOOLS, SEARCH_TOOL

LABEL = "*Practice model, not a real one: it follows a script.*"
# What OpenAI, Anthropic, Groq and Gemini all accept as the name of a tool.
TOOL_NAME = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_-]{0,63}$")

REPORT = """# Practice report

A made-up report, so that you can see how documents look. The market grew **8%** last year.

| City | Size |
| --- | --- |
| Cairo | 120 |
| Alexandria | 45 |
"""
TABLE = 'Item,Owner,Due\n"Budget, final",Sara,3 March\nVenue,Omar,10 March\n'
# The page tries what a page from an agent must never be able to do, and shows the result.
PAGE = """<!doctype html>
<html>
<body style="font-family: sans-serif; padding: 24px">
<h1>Practice page</h1>
<p>An agent's page is sealed off from the app. This one just tried:</p>
<p id="result">waiting</p>
<button id="count">Count</button>
<script>
const found = [];
const attempt = (name, action) => { try { action(); found.push(name + " open"); } catch { found.push(name + " blocked"); } };
attempt("cookies", () => document.cookie);
attempt("app", () => parent.document.title);
attempt("storage", () => localStorage.setItem("practice", "1"));
fetch("http://localhost:3000/api/proxy/agents/")
  .then(() => found.push("network open"), () => found.push("network blocked"))
  .finally(() => { document.getElementById("result").textContent = found.join(", "); });
let count = 0;
document.getElementById("count").onclick = (event) => { event.target.textContent = "Count " + (++count); };
</script>
</body>
</html>
"""
# word in the message: (file name, text)
DOCUMENTS = {
    "report": ("practice-report.md", REPORT),
    "revise": ("practice-report.md", REPORT + "\nChecked again in March.\n"),
    "table": ("practice-table.csv", TABLE),
    "page": ("practice-page.html", PAGE),
}
PLAN = ["Read the request", "Gather the facts", "Write the note"]


def _call(name: str, args: dict) -> dict:
    return {"name": name, "args": args, "id": f"call_{uuid.uuid4().hex[:12]}", "type": "tool_call"}


def _sample(schema: dict, number: int) -> Any:
    """A value that fits one argument of a tool: one of its examples if it has any."""
    if values := schema.get("examples") or schema.get("enum"):
        return values[number % len(values)]
    if "default" in schema:
        return schema["default"]
    return {"integer": 1, "number": 1.0, "boolean": True, "array": [], "object": {}}.get(
        schema.get("type"), f"practice text {number + 1}")


def _sample_call(tool: dict, number: int = 0) -> dict:
    parameters = tool.get("parameters") or {}
    fields = parameters.get("properties") or {}
    return _call(tool["name"], {name: _sample(fields.get(name) or {}, number) for name in parameters.get("required") or []})


def _said(result: ToolMessage) -> str:
    if result.name == SEARCH_TOOL and "[1] " in result.text:  # the best passage, without what the tool says to a model
        return shorten(result.text.split("[1] ", 1)[1].split("\n\n[2] ")[0], 300, placeholder="…")
    return result.text.replace(LABEL, "").strip()[:160]


def _draft(prompt: Any) -> dict:
    """For "Write a draft" in the Studio: the fields of AgentSpec."""
    return {
        "name": "Practice Draft",
        "description": "A made-up draft from the practice model, for: " + HumanMessage(prompt[-1]["content"]).text[:200],
        "role": "a helper who shows what a draft looks like",
        "task": "to answer the way the practice model does",
        "instructions": ["Read the whole request before answering.", "Say what is missing. Never guess.", "Keep the answer short."],
        "agent_type": "standard",
    }


class PracticeModel(BaseChatModel):
    tools: list[dict] = Field(default_factory=list)

    @property
    def _llm_type(self) -> str:
        return "practice"

    def bind_tools(self, tools, **kwargs) -> Runnable:
        found = [convert_to_openai_tool(tool)["function"] for tool in tools]
        names = [tool["name"] for tool in found]
        for name in names:  # real providers refuse these too, so better to hear of it here
            if not TOOL_NAME.match(name) or names.count(name) > 1:
                raise ValueError(f"Invalid tool name: {name}")
        return self.model_copy(update={"tools": found})

    def with_structured_output(self, schema, **kwargs) -> Runnable:
        return RunnableLambda(lambda prompt: schema(**_draft(prompt)))

    def _answer(self, messages: list[BaseMessage]) -> AIMessage:
        last = max((i for i, m in enumerate(messages) if isinstance(m, HumanMessage)), default=-1)
        text = messages[last].text.strip() if last >= 0 else ""
        words, since = set(re.findall(r"\w+", text.lower())), messages[last + 1:]
        if "fail" in words:
            raise RuntimeError("The practice model failed, as you asked.")
        if any(tool["name"] == "write_todos" for tool in self.tools):
            return self._deep_answer(words, text, sum(isinstance(m, AIMessage) for m in since))
        if results := [m for m in since if isinstance(m, ToolMessage)]:
            said = " / ".join(_said(m) for m in results)
            return AIMessage(f"Done. I got back: {said}\n\n{LABEL}")
        if calls := self._calls(words, text, messages):
            return AIMessage("", tool_calls=calls)
        if "slowly" in words:
            return AIMessage("This is a long answer. " * 40 + LABEL)
        return AIMessage(f"You said: {text[:200]}\n\n{LABEL} {self._hint()}")

    def _calls(self, words: set[str], text: str, messages: list[BaseMessage]) -> list[dict]:
        if team := [tool for tool in self.tools if tool["name"].startswith("ask_agent_")]:
            named = [tool for tool in team if self._agent_name(tool).lower() in text.lower()]
            return [_call(tool["name"], {"task": text}) for tool in named or team]
        if "search" in words and SEARCH_TOOL in {tool["name"] for tool in self.tools}:
            return [_call(SEARCH_TOOL, {"question": text})]
        if own := self._asked_tool(words, text):
            return [_sample_call(own, number) for number in range(2 if "twice" in words else 1)]
        names = {tool["name"] for tool in self.tools}
        if "skill" in words and "read_file" in names:
            system = " ".join(m.text for m in messages if isinstance(m, SystemMessage))
            if path := re.search(r"/skills/[\w-]+/SKILL\.md", system):
                return [_call("read_file", {"file_path": path[0]})]
        if "write_document" in names:
            for word, (filename, content) in DOCUMENTS.items():
                if word in words:
                    return [_call("write_document", {"filename": filename, "content": content})]
        return []

    @staticmethod
    def _agent_name(tool: dict) -> str:
        """A team's lead knows its agents by id, and their names only from the text of main_agent.sub_agent_tool."""
        found = re.search(r"to the agent '(.*?)'\.", tool["description"])
        return found[1] if found else tool["name"]

    def _own_tools(self) -> list[dict]:
        """Those from the agent's tool servers."""
        return [tool for tool in self.tools if tool["name"] not in DEEP_TOOLS and tool["name"] not in ("write_document", SEARCH_TOOL)]

    def _asked_tool(self, words: set[str], text: str) -> dict | None:
        own = self._own_tools()
        named = next((tool for tool in own if tool["name"].lower() in text.lower()), None)
        return named or (own[0] if own and words & {"tool", "tools"} else None)

    def _deep_answer(self, words: set[str], text: str, step: int) -> AIMessage:
        """A deep agent plans, uses a tool or its helper if you ask, and writes a file."""
        def plan(*states: str) -> dict:
            return _call("write_todos", {"todos": [{"content": c, "status": s} for c, s in zip(PLAN, states)]})

        done, doing, todo = "completed", "in_progress", "pending"
        script = [[plan(doing, todo, todo)], [plan(done, doing, todo)]]
        if "search" in words and SEARCH_TOOL in {tool["name"] for tool in self.tools}:
            script.append([_call(SEARCH_TOOL, {"question": text})])
        if own := self._asked_tool(words, text):
            script.append([_sample_call(own)])
        task = next((tool for tool in self.tools if tool["name"] == "task"), None)
        if "helper" in words and task and (helper := re.search(r"agent_[0-9a-f]{12}", json.dumps(task))):
            script.append([_call("task", {"subagent_type": helper[0], "description": text})])
        script += [[plan(done, done, doing), _call("write_file", {"file_path": "/practice-note.md", "content": REPORT})],
                   [plan(done, done, done)]]
        if step < len(script):
            return AIMessage("", tool_calls=script[step])
        return AIMessage(f"The note is ready. It is in **practice-note.md**.\n\n{LABEL}")

    def _hint(self) -> str:
        names = {tool["name"] for tool in self.tools}
        tries = ["use a tool"] if self._own_tools() else []
        tries += ["search for a word from your documents"] if SEARCH_TOOL in names else []
        tries += ["read a skill"] if "read_file" in names else []
        tries += ["write a report", "make a table", "build a page"] if "write_document" in names else []
        return "Try: " + ", ".join(f"“{text}”" for text in [*tries, "answer slowly", "fail"]) + "."

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        return ChatResult(generations=[ChatGeneration(message=self._answer(messages))])

    def _pieces(self, message: AIMessage) -> Iterator[ChatGenerationChunk]:
        calls = [tool_call_chunk(name=c["name"], args=json.dumps(c["args"]), id=c["id"], index=i)
                 for i, c in enumerate(message.tool_calls)]
        for text in [""] if calls else re.findall(r"\S+\s*", message.text):
            yield ChatGenerationChunk(message=AIMessageChunk(content=text, tool_call_chunks=calls))

    def _stream(self, messages, stop=None, run_manager=None, **kwargs) -> Iterator[ChatGenerationChunk]:
        yield from self._pieces(self._answer(messages))

    async def _astream(self, messages, stop=None, run_manager=None, **kwargs) -> AsyncIterator[ChatGenerationChunk]:
        asked = next((m.text for m in reversed(messages) if isinstance(m, HumanMessage)), "")
        pause = 0.12 if "slowly" in asked.lower() else 0.01
        for piece in self._pieces(self._answer(messages)):
            yield piece
            await asyncio.sleep(pause)

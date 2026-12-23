"""A scripted chat model so the runtime can be tested without calling a real LLM."""
from typing import Any

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from langchain_core.runnables import RunnableLambda
from pydantic import Field

MODULES = [
    "src.orchestrator.llm_agents.sub_agent",
    "src.orchestrator.llm_agents.main_agent",
    "src.orchestrator.llm_agents.deep_agent",
    "src.orchestrator.llm_agents.skill_tester",
    "src.orchestrator.llm_agents.ai_agent_generator",
]


class ScriptedModel(BaseChatModel):
    """Answers with the queued messages in order, then with 'done'."""
    responses: list = Field(default_factory=list)
    structured: dict = Field(default_factory=dict)
    calls: list = Field(default_factory=list)

    @property
    def _llm_type(self) -> str:
        return "scripted"

    def queue(self, *messages):
        for message in messages:
            self.responses.append(AIMessage(content=message) if isinstance(message, str) else message)

    def _generate(self, messages, stop=None, run_manager=None, **kwargs: Any) -> ChatResult:
        self.calls.append(messages)
        message = self.responses.pop(0) if self.responses else AIMessage(content="done")
        return ChatResult(generations=[ChatGeneration(message=message)])

    def bind_tools(self, tools, **kwargs):
        return self

    def with_structured_output(self, schema, **kwargs):
        return RunnableLambda(lambda _input: schema(**self.structured))


def tool_call(name: str, args: dict, call_id: str = "call-1") -> AIMessage:
    return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": call_id, "type": "tool_call"}])


def patch_models(monkeypatch, model: ScriptedModel):
    import importlib
    for module_name in MODULES:
        module = importlib.import_module(module_name)
        monkeypatch.setattr(module, "get_llm_for", lambda _row, _m=model: _m)
    from src.orchestrator import runtime_service
    runtime_service.graph_store.clear()

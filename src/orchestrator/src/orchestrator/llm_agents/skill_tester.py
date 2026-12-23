"""Try a skill on its own: a throwaway agent with only that skill answers one message."""
from langchain.agents import create_agent
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

from src.orchestrator.core.llm_provider import get_llm_for
from src.orchestrator.core.skills_service import NO_SCRIPTS_NOTE, skills_middleware_for_standard_agent
from src.orchestrator.llm_agents.main_agent import final_text

TEST_PROMPT = (
    "You are testing a skill. If the user's request matches the skill, read its SKILL.md with "
    "read_file and follow it. " + NO_SCRIPTS_NOTE
)


def _summarize(message) -> dict:
    item = {"type": message.type, "content": message.text if hasattr(message, "text") else str(message.content)}
    if isinstance(message, AIMessage) and message.tool_calls:
        item["tool_calls"] = [{"name": c["name"], "args": c["args"]} for c in message.tool_calls]
    if isinstance(message, ToolMessage):
        item["name"] = message.name
    return item


async def test_skill(skill, api_key, message: str) -> dict:
    middleware, tools = skills_middleware_for_standard_agent([skill])
    agent = create_agent(model=get_llm_for(api_key), tools=tools, middleware=middleware, system_prompt=TEST_PROMPT)
    result = await agent.ainvoke({"messages": [HumanMessage(content=message)]})
    messages = result.get("messages", [])
    skill_path = f"/skills/{skill.name}/SKILL.md"
    loaded = any(
        isinstance(m, AIMessage) and any(
            c["name"] == "read_file" and str(c["args"].get("file_path", "")).endswith(skill_path) for c in m.tool_calls
        )
        for m in messages
    )
    return {"output": final_text(messages), "skill_loaded": loaded, "messages": [_summarize(m) for m in messages]}

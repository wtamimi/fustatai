"""Orchestrators: a supervisor agent whose tools are its sub-agents.

This replaces langgraph-supervisor (no longer maintained) with the pattern LangChain now
recommends: each sub-agent is wrapped as a tool and called with the delegated task.
"""
from langchain.agents import create_agent
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from src.models.orchestrator import Orchestrator as DbOrchestrator
from src.orchestrator.core.agent_ids import agent_key, ask_tool_name
from src.orchestrator.core.documents import collect_documents
from src.orchestrator.core.knowledge import collect_sources
from src.orchestrator.core.llm_provider import get_llm_for
from src.orchestrator.core.skills_service import skills_middleware_for_standard_agent
from src.orchestrator.llm_agents.deep_agent import get_deep_agent
from src.orchestrator.llm_agents.main_agent_prompt import get_system_prompt
from src.orchestrator.llm_agents.sub_agent import get_sub_agent


class DelegateInput(BaseModel):
    task: str = Field(description="The complete task for this agent, with every detail it needs. "
                                  "It does not see the rest of the conversation.")


def final_text(messages) -> str:
    for message in reversed(messages or []):
        if isinstance(message, AIMessage) and message.text:
            return message.text
    return "The agent finished without a written answer."


def sub_agent_tool(db_agent, graph) -> StructuredTool:
    async def delegate(task: str, config: RunnableConfig = None) -> tuple[str, dict]:
        result = await graph.ainvoke({"messages": [HumanMessage(content=task)]}, config)
        documents = collect_documents(result.get("messages"), result.get("files"))
        text = final_text(result.get("messages"))
        if documents:
            text += "\n\n(Documents the user can now read beside the chat: " + ", ".join(d["path"] for d in documents) + ")"
        return text, {"documents": documents, "sources": collect_sources(result.get("messages")), "agent": db_agent.name}

    description = (db_agent.description or db_agent.role or db_agent.name).strip()
    return StructuredTool.from_function(
        coroutine=delegate,
        name=ask_tool_name(db_agent),
        description=f"Delegate a task to the agent '{db_agent.name}'. {description}",
        args_schema=DelegateInput,
        response_format="content_and_artifact",
    )


async def get_main_agent(db_orchestrator: DbOrchestrator, checkpointer=None, connect: bool = True):
    model = get_llm_for(db_orchestrator.api_key, connect)
    tools = []
    for link in db_orchestrator.agents or []:
        agent = link.agent
        if agent.agent_type == "deep":
            graph = await get_deep_agent(agent, connect=connect)
        else:
            graph = await get_sub_agent(agent, connect=connect)
        tools.append(sub_agent_tool(agent, graph))

    middleware, skill_tools = skills_middleware_for_standard_agent(db_orchestrator.skills or [])

    return create_agent(
        model=model,
        name=agent_key(db_orchestrator),
        system_prompt=get_system_prompt(db_orchestrator),
        tools=[*tools, *skill_tools],
        middleware=middleware,
        checkpointer=checkpointer,
    )

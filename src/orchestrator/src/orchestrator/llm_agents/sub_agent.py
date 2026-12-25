"""Standard agents: a LangChain tool-calling agent with MCP tools and skills."""
from langchain.agents import create_agent

from src.models.agent import Agent as DbAgent
from src.orchestrator.core.documents import write_document, writes_documents
from src.orchestrator.core.llm_provider import get_llm_for
from src.orchestrator.core.mcp_service import get_mcp_servers_tools
from src.orchestrator.core.skills_service import skills_middleware_for_standard_agent
from src.orchestrator.llm_agents.sub_agent_prompt import get_system_prompt


def agent_graph_name(name: str) -> str:
    return "".join(ch if ch.isalnum() or ch in "_-" else "_" for ch in str(name)).strip("_") or "agent"


async def get_sub_agent(db_agent: DbAgent, checkpointer=None, connect: bool = True):
    """Build a standard agent. Pass a checkpointer when it runs on its own (chat); leave it
    out when it runs inside an orchestrator, which owns the conversation state."""
    model = get_llm_for(db_agent.api_key, connect)
    tools = await get_mcp_servers_tools(db_agent.mcp_servers, db_agent.name, connect) if db_agent.mcp_servers else []
    if writes_documents(db_agent):
        tools = [*tools, write_document]
    middleware, skill_tools = skills_middleware_for_standard_agent(db_agent.skills or [])

    return create_agent(
        model=model,
        name=agent_graph_name(db_agent.name),
        system_prompt=get_system_prompt(db_agent),
        tools=[*tools, *skill_tools],
        middleware=middleware,
        checkpointer=checkpointer,
    )

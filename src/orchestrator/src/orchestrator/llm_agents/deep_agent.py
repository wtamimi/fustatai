"""Deep agents (deepagents): planning, a virtual file system, sub-agents and skills.

Files live in the thread state (StateBackend), so there is no disk or shell access and the
execute tool is unavailable. Skills are mounted read-only at /skills/.
"""
from deepagents import create_deep_agent
from langchain.agents.middleware import TodoListMiddleware
from deepagents.middleware.subagents import SubAgent

from src.models.agent import Agent as DbAgent
from src.orchestrator.core.agent_ids import agent_key
from src.orchestrator.core.knowledge import knowledge_tools
from src.orchestrator.core.llm_provider import get_llm_for
from src.orchestrator.core.mcp_service import get_mcp_servers_tools
from src.orchestrator.core.skills_service import (
    NO_SCRIPTS_NOTE, SKILLS_READ_ONLY, SKILLS_ROOT, build_skills_backend, unique_skills,
)
from src.orchestrator.core.tool_names import built_in_tools
from src.orchestrator.llm_agents.deep_agent_prompt import get_system_prompt
from src.orchestrator.llm_agents.sub_agent_prompt import get_system_prompt as sub_agent_prompt


async def _sub_agent_spec(db_agent: DbAgent, connect: bool) -> SubAgent:
    tools = await get_mcp_servers_tools(db_agent.mcp_servers, db_agent.name, built_in_tools(db_agent, is_helper=True), connect)
    spec: SubAgent = {
        "name": agent_key(db_agent),
        "description": f"{db_agent.name}. {(db_agent.description or db_agent.role).strip()}",
        "system_prompt": sub_agent_prompt(db_agent),
        "tools": [*tools, *knowledge_tools(db_agent)],
        "model": get_llm_for(db_agent.api_key, connect),
    }
    if db_agent.skills:
        spec["skills"] = [SKILLS_ROOT]
    return spec


async def get_deep_agent(db_agent: DbAgent, checkpointer=None, connect: bool = True):
    model = get_llm_for(db_agent.api_key, connect)
    tools = await get_mcp_servers_tools(db_agent.mcp_servers, db_agent.name, built_in_tools(db_agent), connect)

    sub_agents = [link.sub_agent for link in (db_agent.sub_agents or [])]
    subagent_specs = [await _sub_agent_spec(a, connect) for a in sub_agents]

    all_skills = list(db_agent.skills or [])
    for sub in sub_agents:
        all_skills.extend(sub.skills or [])
    skills = unique_skills(all_skills)

    system_prompt = get_system_prompt(db_agent)
    if skills:
        system_prompt += f"\n{NO_SCRIPTS_NOTE}\n"

    return create_deep_agent(
        model=model,
        tools=[*tools, *knowledge_tools(db_agent)],
        system_prompt=system_prompt,
        # deepagents no longer plans by default; the todo list shows the plan in the Hub.
        middleware=[TodoListMiddleware()],
        subagents=subagent_specs or None,
        skills=[SKILLS_ROOT] if db_agent.skills else None,
        backend=build_skills_backend(skills),
        permissions=SKILLS_READ_ONLY,
        checkpointer=checkpointer,
        name=agent_key(db_agent),
    )

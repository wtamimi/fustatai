"""AI generate: turn a short description into a draft agent for the Studio form."""
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from src.orchestrator.core.llm_provider import get_llm_for
from src.orchestrator.llm_agents.ai_agent_generator_prompt import build_prompt


class AgentSpec(BaseModel):
    name: str = Field(description="A short name for the agent, at most 60 characters")
    description: str = Field(description="What the agent does and when to use it, in two or three sentences")
    role: str = Field(description="Completes the sentence 'Your role is ...', e.g. 'a data analyst who explains numbers in plain words'")
    task: str = Field(description="Completes the sentence 'Your task is ...', e.g. 'to turn a spreadsheet into a short summary'")
    instructions: list[str] = Field(description="Step-by-step, actionable instructions the agent follows")
    agent_type: Literal["standard", "deep"] = Field(
        description="'deep' for long multi-step work that needs planning, notes and sub-agents; otherwise 'standard'"
    )
    mcp_server_names: list[str] = Field(default_factory=list, description="Names of useful MCP servers from the catalog, if any")
    skill_names: list[str] = Field(default_factory=list, description="Names of useful skills from the catalog, if any")
    knowledge_base_names: list[str] = Field(default_factory=list, description="Names of knowledge bases from the catalog that it should search, if any")
    sub_agent_names: list[str] = Field(default_factory=list, description="For deep agents only: names of existing agents to use as sub-agents")


def _pick(names: list[str], catalog: list) -> list[UUID]:
    by_name = {item.name.strip().lower(): item.id for item in catalog}
    picked = []
    for name in names:
        item_id = by_name.get(name.strip().lower())
        if item_id and item_id not in picked:
            picked.append(item_id)
    return picked


async def generate_agent(api_key, user_prompt: str, mcp_servers: list, skills: list, knowledge_bases: list, agents: list) -> dict:
    """Return a draft (dict for schemas.agent.AgentDraft). Nothing is saved."""
    model = get_llm_for(api_key)
    structured = model.with_structured_output(AgentSpec)
    spec: AgentSpec = await structured.ainvoke(build_prompt(user_prompt, mcp_servers, skills, knowledge_bases, agents))
    standard_agents = [a for a in agents if a.agent_type != "deep"]
    instructions = "\n".join(f"{i}. {step.strip()}" for i, step in enumerate(spec.instructions, start=1))
    return {
        "name": spec.name.strip()[:150],
        "description": spec.description.strip(),
        "role": spec.role.strip(),
        "task": spec.task.strip(),
        "instructions": instructions,
        "agent_type": spec.agent_type,
        "mcp_server_ids": _pick(spec.mcp_server_names, mcp_servers),
        "skill_ids": _pick(spec.skill_names, skills),
        "knowledge_base_ids": _pick(spec.knowledge_base_names, knowledge_bases),
        "sub_agent_ids": _pick(spec.sub_agent_names, standard_agents) if spec.agent_type == "deep" else [],
    }

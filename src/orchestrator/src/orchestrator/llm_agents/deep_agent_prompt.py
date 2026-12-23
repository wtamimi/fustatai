from src.models.agent import Agent as DbAgent
from src.orchestrator.llm_agents.sub_agent_prompt import get_system_prompt as base_prompt


def get_system_prompt(agent: DbAgent) -> str:
    prompt = base_prompt(agent)
    prompt += """
Work like a careful analyst on multi-step tasks: plan with your todo list, keep notes and
drafts in your virtual files, and hand focused sub-tasks to your sub-agents when that helps.
You have no shell and cannot run code or scripts.
"""
    return prompt

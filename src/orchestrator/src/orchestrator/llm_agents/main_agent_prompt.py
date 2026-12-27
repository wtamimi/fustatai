from src.models.orchestrator import Orchestrator as DbOrchestrator
from src.orchestrator.core.agent_ids import ask_tool_name


def get_system_prompt(orchestrator: DbOrchestrator) -> str:
    """Convert orchestrator config to a system instruction."""
    prompt = f"""You are {orchestrator.name}.

Your goal: {(orchestrator.description or "").strip().rstrip(".")}.

You always follow these Instructions:
{orchestrator.instructions}
"""
    agents = [link.agent for link in (orchestrator.agents or [])]
    if agents:
        prompt += "\nYou coordinate a team of agents. Delegate work to them with their tools, giving each one a complete, self-contained task:\n"
        for agent in agents:
            prompt += f"- **{agent.name}** (`{ask_tool_name(agent)}`): {agent.description or agent.role}\n"
        prompt += "\nCombine their answers into one reply for the user and say which agents you used, by name. Don't invent data an agent didn't return.\n"
    return prompt

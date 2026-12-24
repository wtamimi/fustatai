from src.models.agent import Agent as DbAgent


def get_system_prompt(agent: DbAgent) -> str:
    """Convert agent config to a system instruction."""
    prompt = f"""You are {agent.name}. You act in a professional and concise manner.

Your role is {agent.role.strip().rstrip(".")}.

Your task is {agent.task.strip().rstrip(".")}.

Always follow these Instructions:
{agent.instructions}
"""
    if agent.mcp_servers:
        prompt += """
You have access to MCP Servers and tools. If an MCP server is relevant, then use it to retrieve live or structured data before responding.
MCP Servers available are:
"""
        for link in agent.mcp_servers:
            prompt += f"- **{link.mcp_server.name}**: {link.mcp_server.description}.\n"
    return prompt

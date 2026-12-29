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
    if agent.knowledge_bases:
        prompt += """
You can search the user's own documents with `search_knowledge`. Search before you answer anything they may cover, and try
other words when the first search misses. Say which document, and which page, an answer comes from. When the documents don't
hold the answer, say so instead of guessing.
"""
    return prompt

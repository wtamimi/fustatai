SYSTEM_PROMPT = """You are an AI agent specialist. Given a high-level description of an agent,
write a complete, practical specification for it.

- Keep the name short and specific.
- Write instructions as clear, actionable steps the agent follows every time.
- Choose 'deep' only for long, multi-step work that benefits from planning, notes and sub-agents.
- Only pick MCP servers, skills, knowledge bases and sub-agents that appear in the catalog below and clearly help.
  Pick none if nothing fits."""


def _catalog(title: str, items: list) -> str:
    if not items:
        return f"{title}: none available."
    lines = [f"- {item.name}: {(getattr(item, 'description', None) or '').strip()}" for item in items]
    return f"{title}:\n" + "\n".join(lines)


def build_prompt(user_prompt: str, mcp_servers: list, skills: list, knowledge_bases: list, agents: list) -> list[dict]:
    standard_agents = [a for a in agents if getattr(a, "agent_type", "standard") != "deep"]
    catalog = "\n\n".join([
        _catalog("MCP servers", mcp_servers),
        _catalog("Skills", skills),
        _catalog("Knowledge bases (the user's own documents)", knowledge_bases),
        _catalog("Existing agents (possible sub-agents for a deep agent)", standard_agents),
    ])
    return [
        {"role": "system", "content": f"{SYSTEM_PROMPT}\n\n{catalog}"},
        {"role": "user", "content": user_prompt},
    ]

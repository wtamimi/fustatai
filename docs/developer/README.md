# Developer guide

FustatAI lets people build AI agents, put them in teams and chat with them, on their own computer. This guide gets you from a fresh copy to your first change.

## Run it, without a key

```bash
git clone https://github.com/wtamimi/fustatai.git
cd fustatai
./setup.sh      # once: checks, libraries, database, samples
./start.sh      # opens http://localhost:3000
```

You need [uv](https://docs.astral.sh/uv/getting-started/installation/), Node.js 22 and PostgreSQL 16 or Docker. The [setup guide](../install/SETUP.md) has the details, and the same steps by hand.

Sign in with username `demo` and password `demo`, open **Note Taker** and send "Use a tool". It asks before it runs, and you see an approval. The samples run on the **practice model**, a script that behaves like a model, so nothing here needs a key or costs money. [What you can ask it](testing.md#the-practice-model).

## Two parts

| Part | Folder | What it does | Built with |
|---|---|---|---|
| Service | `src/orchestrator` | Stores everything, builds agents and runs them. Port 8000 | Python 3.13, FastAPI, SQLAlchemy, LangChain, LangGraph, deepagents |
| Web app | `src/web` | Hub (chat) and Studio (builders). Port 3000 | Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui |

The screens and the code use different words for the same thing:

| On screen | In code, API and database |
|---|---|
| Team | orchestrator |
| Tool | MCP server (`mcp_server`) |
| Model | API key (`api_key`): a provider, a model and its key |
| Chat | thread |
| Agent, deep agent, skill | the same: `agent_type` is `standard` or `deep` |

## Pages

1. [Architecture](architecture.md): the parts, the data, and why it is built this way.
2. [Code map](code-map.md): where things are, and where to look when you want to change one.
3. [How a message travels](message.md): from the message box to the agent and back, with approvals.
4. [Recipes](recipes.md): add a provider, a page, a table, a tool.
5. [Testing](testing.md): the practice model, the service tests, the browser tests, and the checks on GitHub.
6. [Debugging](debugging.md): breakpoints, logs, and what to do when something is off.

To send a change, read [how to contribute](../../CONTRIBUTING.md). Coding assistants get their rules from [AGENTS.md](../../AGENTS.md).

New to agents? [Learn agents with FustatAI](../learn.md) explains the ideas with this code. How the project got here is in [the journey](../journey.md).

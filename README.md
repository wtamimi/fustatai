# FustatAI

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

FustatAI is an open-source journey into learning, understanding, and experimenting with:

- Large Language Models (LLMs)
- Agentic AI
- Multi-agent systems
- Orchestration patterns
- Human‑in‑the‑loop workflows
- Vibe coding with multiple frontier LLMs

FustatAI is a sandbox environment for curiosity — to explore how AI agents and orchestration work, and how humans and LLMs can collaborate through reasoning, workflows, and tools.

> [!NOTE]
> 🎥 Watch our [YouTube Channel](https://www.youtube.com/@fustatai-eg).

> [!IMPORTANT]
> FustatAI is made to run on your own computer, for you, and not on the internet. The web app and the service only answer on that computer. The [setup guide](./docs/install/SETUP.md#41-who-can-open-it) shows how to change that.

## Getting Started

On Mac or Linux (on Windows, inside WSL), with [uv](https://docs.astral.sh/uv/getting-started/installation/), [Node.js 22+](https://nodejs.org/en/download) and PostgreSQL 16+ or Docker:

```bash
git clone https://github.com/wtamimi/fustatai.git
cd fustatai
./setup.sh    # once, and again after an update
./start.sh    # every time: opens http://localhost:3000, Ctrl+C stops it
```

Sign in with username `demo` and password `demo`, or create your own account.

The [setup guide](./docs/install/SETUP.md) explains what they do, how to do it by hand, and how to debug both parts in VS Code. New to all this? Start with the [getting started guide](./docs/README.md).

To learn how to use the app, with two step-by-step walkthroughs (a market research deep agent, and a proposal team), read the [user guide](./docs/user-guide/README.md).

## Features

![FustatAI Architecture Diagram](./docs/assets/overview.png)

FustatAI v2 is two services: one web app and one orchestration service.

### Web app: Hub + Studio (Next.js, `src/web`)

![Home, with a request that waits for an answer, recent chats and your agents](./docs/user-guide/images/04-home.png)

One app with one menu, on computers and phones, in a light and a dark look. Sign in with the default user, `demo`, or create an account. Everything you create belongs to your account.

- **Home**: ask an agent something, answer requests that wait for you, and go back to recent chats.
- **Chats** (Hub): chat with any published agent or team.
  - **Approvals**: when a tool asks first, you allow the call, edit it, reply instead or skip it. This also works for agents inside a team, and for several requests at once.
  - **Documents**: agents write reports, tables and web pages that open beside the chat, with every version kept. A web page runs in a sealed frame, apart from the app.
  - Follow a deep agent's plan, and open any step to see what was sent and what came back.
- **Agents** (Studio): describe an agent in a sentence and get a draft, or start from a blank one. Try it beside its settings before you publish it, and pick its icon from 40 ready-made tiles.
  - Standard agents and **deep agents** (LangChain deepagents: planning, virtual files, sub-agents, no shell).
- **Teams**: an orchestrator and its agents on one canvas. Drag agents, skills and tools onto it.
- **Skills** in the Agent Skills format (`SKILL.md` + files): write, import, preview and test them.
- **Tools** (MCP servers) and **Models** (LLM connections).

### Orchestration Service (FastAPI + LangGraph, `src/orchestrator`)

- LLM-agnostic: OpenAI (and OpenAI-compatible servers through a base URL), Anthropic, Google Gemini, Groq and Ollama.
- MCP servers over streamable HTTP or SSE, and over stdio where the installation allows local tools (`ALLOW_LOCAL_TOOLS`, off by default), autonomous or supervised (each tool call waits for approval, and the decision is kept with the result).
- Orchestrators that delegate to their agents (sub-agents as tools), and deep agents.
- Users with sessions that end when they sign out; every agent, skill, MCP server, LLM connection and conversation belongs to one user.
- Model keys and tool secrets are encrypted in the database and never sent to the browser.
- A LangGraph-compatible chat API: every agent and orchestrator can be called by any LangGraph SDK client with its id.
- Conversations stored in PostgreSQL (LangGraph Postgres checkpointer), with optional LangSmith tracing.

### Vibe Coding

A defining part of FustatAI is how it was built. The project grew through vibe coding using multiple frontier LLMs:

- Claude: used for frontend and UI development, and the v2 refresh
- DeepSeek: backend development
- Gemini CLI: code reviews, debugging, and code fixing

## Tech Stack

Web app (Hub + Studio)
- Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, also for the chat
- LangGraph SDK for chat, React Flow for the team canvas

Orchestration Service
- Python 3.13, FastAPI, SQLAlchemy, Alembic, PostgreSQL
- LangChain 1.7, LangGraph 1.3, deepagents 0.7

LLM / Agent Integrations
- LLM-agnostic (API models and local models)
- MCP (Model Context Protocol) support
- Orchestrator pattern with sub-agents as tools, and deep agents

## For developers

`./setup.sh`, `./start.sh`, and you have a running FustatAI that needs no model key. Then:

- [Developer guide](./docs/developer/README.md): architecture, code map, recipes, testing and debugging
- [Contributing](./CONTRIBUTING.md): how to send a change
- [AGENTS.md](./AGENTS.md): the rules for coding assistants

## Versions

- `main`: the released code.
- `archive/v1`: v1 as it was before the v2 refresh, kept unchanged.
- `refresh/v2`: the v2 refresh under review. The plan and decisions are in [docs/spec.md](./docs/spec.md).
- `refresh/v2-glazed-tiles`: `refresh/v2` with the new front end, under review. See section 12 of the spec.
- `refresh/v2-review-fixes`: `refresh/v2-glazed-tiles` with fixes from a code review and the latest stable libraries, under review. See section 13 of the spec.
- `refresh/v2-remaining-fixes`: `refresh/v2-review-fixes` with the remaining fixes for teams, tool names, saved keys and sessions, under review. See section 14 of the spec.
- `refresh/v2-setup-scripts`: `refresh/v2-remaining-fixes` with `setup.sh`, `start.sh` and one debug setting for both parts, under review. See section 15 of the spec.
- `refresh/v2-developer-docs`: `refresh/v2-setup-scripts` with the developer guide, a practice model, browser tests and checks on GitHub, under review. See section 16 of the spec.
- `refresh/v2-logging`: `refresh/v2-developer-docs` with a log for the service, under review. See section 17 of the spec.
- `refresh/v2-default-user`: `refresh/v2-logging` with a default user in place of the demo login, under review. See section 18 of the spec.

## Fun Facts

FustatAI project name is inspired by Fustat, the first capital of Egypt and the foundational city for modern Cairo.

## The Journey

FustatAI has undergone three major ports as part of its exploration and learning journey:

1. OpenAI Agents SDK — the first experimental version
2. Google ADK — the second experimental prototype
3. LangGraph — the current architecture for agent orchestration
4. v2 refresh — one web app, users, skills, deep agents, a team canvas and a new front end

### Next Steps

FustatAI is still in an MVP and exploration stage, with plenty of room to grow.

If you have ideas, suggestions, or areas you’d like to see enhanced, then please [open an issue](https://github.com/wtamimi/fustatai/issues/new/choose) and share your thoughts — your input helps shape the journey.

### Join the Journey

If you’re curious about LLMs, agents, orchestration, or vibe coding, then:
Fork the repo. Experiment. Learn and Share.

Welcome to FustatAI.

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

## Getting Started

Follow our getting started guide [here](./docs/README.md).

To learn how to use the app, with two step-by-step walkthroughs (a market research deep agent, and a proposal team built with an orchestrator), read the [user guide](./docs/user-guide/README.md).

## Features

![FustatAI Architecture Diagram](./docs/assets/overview.png)

FustatAI v2 is two services: one web app and one orchestration service.

### Web app: Agent Hub + Agent Studio (Next.js, `src/web`)

One app with a top navigation bar to switch between the Hub and the Studio. Sign in with a username and password, create an account, or continue as the shared demo user. Everything you create belongs to your account.

- **Agent Hub**: pick a published agent and chat with it, reopen past conversations, approve tool calls (human in the loop), and follow a deep agent's plan and files.
- **Agent Studio**: build agents and orchestrators, attach MCP servers and skills, and test them in the same chat the Hub uses.
  - Standard agents and **deep agents** (LangChain deepagents: planning, virtual files, sub-agents, no shell).
  - **Skills** in the Agent Skills format (`SKILL.md` + files): write, import as a zip, preview and test them.
  - **AI generate**: describe an agent and get a draft form to review.
  - **Designer**: a drag-and-drop canvas for an orchestrator and its agents, skills and MCP servers.

### Orchestration Service (FastAPI + LangGraph, `src/orchestrator`)

- LLM-agnostic: OpenAI (and OpenAI-compatible servers through a base URL), Anthropic, Google Gemini, Groq and Ollama.
- MCP servers over stdio, streamable HTTP or SSE, autonomous or supervised (each tool call waits for approval).
- Orchestrators that delegate to their agents (sub-agents as tools), and deep agents.
- Users with sign-in tokens; every agent, skill, MCP server, LLM connection and conversation belongs to one user.
- A LangGraph-compatible chat API: every agent and orchestrator can be called by any LangGraph SDK client with its id.
- Conversations stored in PostgreSQL (LangGraph Postgres checkpointer), with optional LangSmith tracing.

### Vibe Coding

A defining part of FustatAI is how it was built. The project grew through vibe coding using multiple frontier LLMs:

- Claude: used for frontend and UI development, and the v2 refresh
- DeepSeek: backend development
- Gemini CLI: code reviews, debugging, and code fixing

## Tech Stack

Web app (Agent Hub + Agent Studio)
- Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui
- LangGraph SDK for chat, React Flow for the designer

Orchestration Service
- Python 3.13, FastAPI, SQLAlchemy, Alembic, PostgreSQL
- LangChain 1.7, LangGraph 1.3, deepagents 0.7

LLM / Agent Integrations
- LLM-agnostic (API models and local models)
- MCP (Model Context Protocol) support
- Orchestrator pattern with sub-agents as tools, and deep agents

## Versions

- `main`: the released code.
- `archive/v1`: v1 as it was before the v2 refresh, kept unchanged.
- `refresh/v2`: the v2 refresh under review. The plan and decisions are in [docs/spec.md](./docs/spec.md).

## Fun Facts

FustatAI project name is inspired by Fustat, the first capital of Egypt and the foundational city for modern Cairo.

## The Journey

FustatAI has undergone three major ports as part of its exploration and learning journey:

1. OpenAI Agents SDK — the first experimental version
2. Google ADK — the second experimental prototype
3. LangGraph — the current architecture for agent orchestration
4. v2 refresh — one web app, users, skills, deep agents and the designer

### Next Steps

FustatAI is still in an MVP and exploration stage, with plenty of room to grow.

If you have ideas, suggestions, or areas you’d like to see enhanced, then please open an issue and share your thoughts — your input helps shape the journey.

### Join the Journey

If you’re curious about LLMs, agents, orchestration, or vibe coding, then:
Fork the repo. Experiment. Learn and Share.

Welcome to FustatAI.

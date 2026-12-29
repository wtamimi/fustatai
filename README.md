# FustatAI

**FustatAI** is an open source journey into learning and experimenting with AI agents. A sandbox environment that runs on your own computer.

<img src="./docs/assets/readme/look.webp" alt="The Home page, half in light and half in dark, with recent chats and agents. In front of it, a phone shows an agent that asks before it reads a page." width="100%">

> [!NOTE]
> 🎥 Watch our [YouTube channel](https://www.youtube.com/@fustatai-eg) · 📖 Read the [user guide](./docs/user-guide/README.md) · 🛠️ Learn with the [developer documentation](./docs/developer/README.md)

## What you can do

- **Build** agents and deep agents, and put them in a team with multi-agent orchestration.
- **Use** agent skills, and tools connect through [MCP](https://modelcontextprotocol.io).
- **Give** agents knowledge: documents and web pages they search, with sources in the chat.
- **Approve** agent tool calls with human-in-the-loop.
- **Use any model**: OpenAI, Anthropic, Google Gemini, Groq, or Ollama on your own computer.

## Getting started

On Mac or Linux (on Windows, inside WSL):

```bash
git clone https://github.com/wtamimi/fustatai.git
cd fustatai
./setup.sh    # once, and again after an update
./start.sh    # every time: opens http://localhost:3000, Ctrl+C stops it
```

Sign in with username `demo` and password `demo`. More in the [setup guide](./docs/install/SETUP.md).

## For developers

- **[Learn agents](./docs/learn.md)**: ideas to try in the app, read in the code and change.
- **[Developer guide](./docs/developer/README.md)**: architecture, code map, recipes and testing.
- **[Contributing](./CONTRIBUTING.md)**, and [AGENTS.md](./AGENTS.md) for coding assistants.

**Tech stack**: Next.js 16, React 19, TypeScript, Tailwind 4 and shadcn/ui for the web app. Python 3.13, FastAPI and PostgreSQL for the backend. LangChain, LangGraph and Deep Agents for the agents.

## The journey

FustatAI is a journey into LLMs, AI agents, and agentic coding. It began on the OpenAI Agents SDK, moved to Google ADK, and runs on LangChain, LangGraph and Deep Agents today. [The journey so far](./docs/journey.md) tells what changed and why.

**Next steps**: FustatAI is still in exploration stage. Try it, and [tell us how it went](https://github.com/wtamimi/fustatai/discussions).

### Join the journey

**Fork the repo. Experiment. Learn and share.** Post what you built in [Show and tell](https://github.com/wtamimi/fustatai/discussions/categories/show-and-tell), or [open an issue](https://github.com/wtamimi/fustatai/issues/new/choose) with your idea.

## Fun facts

FustatAI project name is inspired by Fustat, the first capital of Egypt and the foundational city for modern Cairo.

<p align="center">
  <img src="./docs/assets/readme/banner.svg" alt="FustatAI. Learn AI agents by building them." width="100%">
</p>

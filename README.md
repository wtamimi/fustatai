<p align="center">
  <img src="./docs/assets/readme/banner.svg" alt="FustatAI. Learn AI agents by building them." width="100%">
</p>

**FustatAI is an open source workshop for AI agents, on your own computer.** Describe an agent in a sentence, give it skills and tools, put it in a team, and see every step it takes.

> [!NOTE]
> 🎥 Watch our [YouTube channel](https://www.youtube.com/@fustatai-eg) · 📖 Read the [user guide](./docs/user-guide/README.md) · 🛠️ Look inside with the [developer documentation](./docs/developer/README.md)

> [!IMPORTANT]
> FustatAI is made to run on your own computer, and not on the internet. The [setup guide](./docs/install/SETUP.md#41-who-can-open-it) says who can open it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/demo-dark.gif">
  <img src="./docs/assets/readme/demo-light.gif" alt="A chat with an agent called History Guide. Someone asks for a one-page story about Fustat. The agent plans three steps and asks to read a web page. The person allows it, and the finished page opens beside the chat." width="100%">
</picture>

<sub>Recorded in the app, with a scripted stand-in for the model.</sub>

## What you can do

- **Build agents** from a sentence, or from a blank page, and try them beside their settings.
- **Stay in charge**: when a tool is set to ask first, nothing runs until you say so.
- **Put agents in a team** by dragging them, their skills and their tools onto one canvas.
- **Give long work to deep agents**, which plan, keep files and hand tasks to others.
- **Get documents**, tables and web pages beside the chat, with every version kept.
- **Use any model**: OpenAI, Anthropic, Google Gemini, Groq, or Ollama on your own computer. Tools connect through [MCP](https://modelcontextprotocol.io).

## Getting started

On Mac or Linux (on Windows, inside WSL), with [uv](https://docs.astral.sh/uv/getting-started/installation/), [Node.js 22+](https://nodejs.org/en/download) and PostgreSQL 16+ or Docker:

```bash
git clone https://github.com/wtamimi/fustatai.git
cd fustatai
./setup.sh    # once, and again after an update
./start.sh    # every time: opens http://localhost:3000, Ctrl+C stops it
```

Sign in with username `demo` and password `demo`. You need no model key to look around: open **Note Taker** and send "Use a tool". More in the [setup guide](./docs/install/SETUP.md).

## For developers

- **[Learn agents](./docs/learn.md)**: seven ideas to try in the app, read in the code and change.
- **[Developer guide](./docs/developer/README.md)**: architecture, code map, recipes and testing.
- **[Contributing](./CONTRIBUTING.md)**, and [AGENTS.md](./AGENTS.md) for coding assistants.

**Tech stack**: Next.js 16, React 19, TypeScript, Tailwind 4 and shadcn/ui for the web app. Python 3.13, FastAPI and PostgreSQL for the service. LangChain, LangGraph and deepagents for the agents.

## The journey

FustatAI is a journey into LLMs, agents, orchestration and vibe coding. It began on the OpenAI Agents SDK, moved to Google ADK, and runs on LangGraph today. [The journey so far](./docs/journey.md) tells what changed and why.

**Next steps**: it is still exploring, with plenty of room to grow. Try it with your own model, on a Mac, or in Firefox or Safari, and [tell us how it went](https://github.com/wtamimi/fustatai/discussions).

### Join the journey

**Fork the repo. Experiment. Learn and share.** Post what you built in [Show and tell](https://github.com/wtamimi/fustatai/discussions/categories/show-and-tell), or [open an issue](https://github.com/wtamimi/fustatai/issues/new/choose) with your idea.

## Fun facts

- The name comes from Fustat (الفسطاط), the first capital of Egypt under Muslim rule, and part of Cairo today.
- Fustat was a major centre for ceramics, so every agent in the app gets its own glazed tile.

Welcome to FustatAI.

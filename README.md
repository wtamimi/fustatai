<p align="center">
  <img src="./docs/assets/readme/banner.svg" alt="FustatAI. Learn AI agents by building them." width="100%">
</p>

**FustatAI is an open source workshop for AI agents, on your own computer.** Describe an agent in a sentence, give it skills and tools, put it in a team, and see every step it takes. Then open the code: each idea sits in one short file that you can read, change and learn from.

<p align="center">
  <a href="#getting-started"><b>Try it</b></a> ·
  <a href="./docs/user-guide/README.md">User guide</a> ·
  <a href="./docs/learn.md">Learn agents</a> ·
  <a href="./docs/developer/README.md">Developer guide</a> ·
  <a href="https://github.com/wtamimi/fustatai/discussions">Discussions</a> ·
  <a href="./LICENSE">Apache 2.0</a>
</p>

> [!NOTE]
> - 🎥 **Watch** our [YouTube channel](https://www.youtube.com/@fustatai-eg).
> - 📖 **Use it** with the [user guide](./docs/user-guide/README.md): every page in pictures, and two walkthroughs from start to finish.
> - 🛠️ **Change it** with the [developer documentation](./docs/developer/README.md): how it works, where things are, and short recipes.

> [!IMPORTANT]
> FustatAI is made to run on your own computer, for you, and not on the internet. The web app and the service only answer on that computer. The [setup guide](./docs/install/SETUP.md#41-who-can-open-it) shows how to change that.

## A new look, and a lot more inside

### Nothing runs until you say so

When a tool is set to ask first, the agent stops and shows you exactly what it will send. Allow it, edit it, answer it or skip it. Then read what the agent wrote, right beside the chat.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/demo-dark.gif">
  <img src="./docs/assets/readme/demo-light.gif" alt="A chat with an agent called History Guide. Someone asks for a one-page story about Fustat. The agent plans three steps and asks to read a web page. The person allows it, and the finished page opens beside the chat." width="100%">
</picture>

<sub>Recorded in the app, with a scripted stand-in for the model. With your own model, agents write their own words.</sub>

### Say what you need, get an agent

One sentence becomes a draft with a role, a task and instructions. Change what you like, try it beside its settings, and publish it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/describe-dark.webp">
  <img src="./docs/assets/readme/describe-light.webp" alt="The New agent page. On the left, a request to plan a week of dinners from what is in the fridge. On the right, the draft: a Dinner Planner with a role, a task and four instructions." width="100%">
</picture>

### Put agents in a team

Drag agents, skills and tools onto one canvas. The lead hands out the work, and each agent does the part it is good at.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/team-dark.webp">
  <img src="./docs/assets/readme/team-light.webp" alt="The team canvas. A lead called Newsroom is linked to a Fact Checker, a Researcher and a Writer, each with its own skills and tools." width="100%">
</picture>

### Light, dark, and on a phone

Every agent gets its own glazed tile, so you know who is talking. Pick from 40.

<img src="./docs/assets/readme/look.webp" alt="The Home page, half in light and half in dark, with recent chats and agents. In front of it, a phone shows an agent that asks before it reads a page." width="100%">

### And in the box

- **Any model**: OpenAI and servers that speak its API, Anthropic, Google Gemini, Groq, or Ollama on your own computer.
- **Any tool**: connect [MCP](https://modelcontextprotocol.io) servers, and choose which ones ask first.
- **Deep agents**: they plan long work, keep files and hand tasks to other agents.
- **Skills**: write a method once in the [Agent Skills](https://agentskills.io) format, and give it to every agent that needs it.
- **Documents**: reports, tables and web pages, with every version kept. Web pages run sealed off from the app.
- **An API for each agent**: call any agent or team [from your own code](./docs/install/SETUP.md#7-calling-agents-from-code) with the LangGraph SDK.
- **Your data stays yours**: chats and agents live in your own PostgreSQL, and model keys are encrypted.

## Getting started

On Mac or Linux (on Windows, inside WSL), with [uv](https://docs.astral.sh/uv/getting-started/installation/), [Node.js 22+](https://nodejs.org/en/download) and PostgreSQL 16+ or Docker:

```bash
git clone https://github.com/wtamimi/fustatai.git
cd fustatai
./setup.sh    # once, and again after an update
./start.sh    # every time: opens http://localhost:3000, Ctrl+C stops it
```

Sign in with username `demo` and password `demo`, or create your own account.

**No model key? No problem.** The sample agents run on a practice model that costs nothing. Open **Note Taker** and send "Use a tool". When you're ready for real answers, connect your own model under **Models**.

The [setup guide](./docs/install/SETUP.md) explains what the scripts do and how to do it by hand. New to all this? The [environment guide](./docs/install/PREREQUISITES.md) sets up a fresh Windows or Ubuntu computer.

## Learn agents by taking one apart

FustatAI is here to learn from. Try an idea in the app, then read the file that makes it work. All of these run on the practice model, so you need no key.

| The idea | Try it | Read the code |
|---|---|---|
| An agent is a model that uses tools in a loop | Send **Note Taker** "Use a tool" | [The agent](./src/orchestrator/src/orchestrator/llm_agents/sub_agent.py) |
| People decide before anything happens | Answer its request with **Edit request** | [The approval](./src/orchestrator/src/orchestrator/helpers/hitl.py) |
| Skills are read only when they are needed | Send **Note Taker** "Read a skill" | [Skills](./src/orchestrator/src/orchestrator/core/skills_service.py) |
| Long work needs a plan | Send **Research Analyst** "Write a note" | [The deep agent](./src/orchestrator/src/orchestrator/llm_agents/deep_agent.py) |
| A team is an agent whose tools are agents | Send **Office Manager** "Write a report" | [The team](./src/orchestrator/src/orchestrator/llm_agents/main_agent.py) |
| What an agent writes can't be trusted | Send **Note Taker** "Build a page" | [The sealed page](./src/web/src/hub/chat/document-view.tsx) |

[**Learn agents with FustatAI**](./docs/learn.md) goes through them one by one, adds a seventh, and gives you something to change in each.

## For developers

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/architecture-dark.svg">
  <img src="./docs/assets/readme/architecture-light.svg" alt="How FustatAI fits together. On your computer: a web app, where you build and chat, calls the service, which builds and runs your agents and asks you before a tool runs. Your own code can call the service too. The service keeps everything in PostgreSQL, and reaches the models and tools you connect." width="100%">
</picture>

### Tech stack

| Part | Built with |
|---|---|
| Web app, `src/web` | Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui, React Flow |
| Service, `src/orchestrator` | Python 3.13, FastAPI, SQLAlchemy, Alembic, PostgreSQL |
| Agents | LangChain 1.7, LangGraph 1.3, deepagents 0.7, MCP |

### Where to start

- [Developer guide](./docs/developer/README.md): architecture, code map, recipes, testing and debugging
- [Contributing](./CONTRIBUTING.md): ways to help, with and without code
- [AGENTS.md](./AGENTS.md): the rules for coding assistants

## The journey

FustatAI is an open source journey into large language models, agents, multi-agent systems, orchestration, human-in-the-loop work and vibe coding. It has moved through three frameworks along the way:

1. **OpenAI Agents SDK**: the first experiment
2. **Google ADK**: the second prototype
3. **LangGraph**: what it runs on today

It is also built the way it teaches, together with AI: Claude for the front end and the new version, DeepSeek for the back end, and Gemini CLI for reviews, debugging and fixes.

[**The journey so far**](./docs/journey.md) tells what changed, what was decided and why, so you can borrow what worked.

### Next steps

FustatAI is still exploring, with plenty of room to grow. This is where help counts most right now:

- **Try it with your model or on your Mac**, and [tell us how it went](https://github.com/wtamimi/fustatai/discussions). So far its tests ran on Linux, in Chrome, with a stand-in for the model.
- **Open it in Firefox or Safari**, and [report what looks wrong](https://github.com/wtamimi/fustatai/issues/new/choose).
- **Have an idea?** [Open an issue](https://github.com/wtamimi/fustatai/issues/new/choose). Your input shapes what comes next.

### Join the journey

If you're curious about LLMs, agents, orchestration or vibe coding, you're in the right place. **Fork the repo. Experiment. Learn and share.**

- **Show what you built**: post your agent, team or skill in [Show and tell](https://github.com/wtamimi/fustatai/discussions/categories/show-and-tell).
- **Ask anything**: the [Q&A](https://github.com/wtamimi/fustatai/discussions/categories/q-a) is for beginners too.
- **Send a change**: small ones are welcome, and so is your first ever pull request. [Here is how](./CONTRIBUTING.md).

Did FustatAI teach you something? A star helps the next curious person find it.

## Fun facts

- **The name** comes from Fustat (الفسطاط), the first capital of Egypt under Muslim rule. It was founded in 641 and is part of Cairo today.
- **The tiles** do too: Fustat was a major centre for ceramics. The 40 tiles in the app are drawn in code, in eight glaze colors.
- **The logo** is an eight-pointed star, made of two crossed squares.
- **The practice model** follows orders. Tell it to "fail", and it will.

Welcome to FustatAI.

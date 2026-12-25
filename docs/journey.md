# The journey so far

How FustatAI got here, and what was decided on the way. Borrow what helps you. For the code as it is today, read the [developer guide](developer/README.md).

## The stops

1. **OpenAI Agents SDK.** The first experiment.
2. **Google ADK.** The second prototype.
3. **LangGraph.** The third, and the one that stayed. The first version came out in the open in December 2025: a service with two web apps, one to build agents and one to chat with them.
4. **One workshop.** In December 2026 it was rebuilt on the same base: one web app with a new look, accounts, skills, deep agents, a team canvas, documents beside the chat, a practice model and tests. The first version stays on the branch [`archive/v1`](https://github.com/wtamimi/fustatai/tree/archive/v1).

## What changed, and why

| Before | Now | Why |
|---|---|---|
| Two web apps, to build and to chat | One app with one menu | People build, try and fix in the same place |
| Teams with `langgraph-supervisor` | Each member is a tool of the lead | The library is no longer actively maintained, and LangChain's own guide recommends this pattern |
| Chats partly in memory, partly in SQLite | Everything in PostgreSQL | Chats survive a restart, and there is one thing to back up |
| A change to an agent needed a restart | It works from the next message on | You see what an edit does right away |
| No accounts | Everything belongs to one user | Several people can share one copy, and nobody sees what isn't theirs |
| You needed a model key to see anything | A practice model | Anyone can look around for free, and tests give the same answer each time |

## Decisions worth knowing

**Approvals wrap the tool, not the agent.** LangChain has a ready-made middleware for approvals. We kept a small wrapper around each tool, because it also works for an agent inside a team, and keeps the decision with the result.

**Skills are for reading.** A skill can bring a script, but nothing runs it, and deep agents have no shell.

**Different words on screen and in the code.** People see Team, Tool and Model. The code, the API and the database kept orchestrator, MCP server and API key. [Which is which](developer/README.md#two-parts).

**Icons are picked, not generated.** There are 40 ready-made tiles, and a new agent gets the color that your other agents use least.

**A few libraries stay behind.** We use the latest stable versions, except where the tools around them aren't ready:

| Library | Used | Why |
|---|---|---|
| `mcp` | 1.x | `langchain-mcp-adapters` doesn't support 2.x yet |
| TypeScript | 6 | Next.js and typescript-eslint don't support 7 yet |
| ESLint | 9 | the plugins that Next.js uses don't support 10 yet |
| `@types/node` | 22 | matches Node.js 22 |

**No tool for the whole repo.** Two scripts, `setup.sh` and `start.sh`, are enough for two parts.

More of them, with the code they shape, are in [Architecture](developer/architecture.md#decisions-that-shape-the-code).

## Built together with AI

FustatAI grew through vibe coding with several models: Claude for the front end and the new version, DeepSeek for the back end, and Gemini CLI for reviews, debugging and fixes. What helped:

- **Questions first.** The new version began with a written plan and its open questions. Code came after the answers.
- **Rules in the repo.** [AGENTS.md](../AGENTS.md) holds what every assistant must keep: whose data it is, who decides, what never goes into a log.
- **Tests that need no model.** An assistant can check its own work, as often as it likes, for free.
- **Small branches, and a person who reads them.** Nothing goes into `main` before that.

## Still open

- The new version's own tests run with a stand-in for the model. Every provider needs people who use it for real.
- They run in Chrome on Linux. Macs, Firefox and Safari are waiting for their first report.

Want to be part of the next stop? [Join the journey](../README.md#join-the-journey).

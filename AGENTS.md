# Rules for coding assistants

FustatAI: a Python service (`src/orchestrator`) and a Next.js web app (`src/web`). People build AI agents and teams, and chat with them, on their own computer.

Read first: [the code map](docs/developer/code-map.md). For the kind of change you're making: [recipes](docs/developer/recipes.md). For why things are as they are: [architecture](docs/developer/architecture.md).

## Commands

| | In | Run |
|---|---|---|
| Set up once, then start | the root folder | `./setup.sh`, `./start.sh` |
| Service tests | `src/orchestrator` | `uv run pytest`, or one file: `uv run pytest tests/test_teams.py` |
| Web checks | `src/web` | `npm run lint && npm run typecheck && npm run build` |
| Browser tests | `src/web` | `npm run test:browser`, or one file: `npm run test:browser -- teams` |
| New migration | `src/orchestrator` | `uv run alembic revision --autogenerate -m "..."` |

`setup.sh` and `start.sh` ask questions and keep running, so leave them to the person unless they asked. The tests need PostgreSQL and no model key.

## Always

- Filter every query by `owner_id`, and answer 404 for someone else's id.
- Call `library_changed()` before each commit that changes an agent, team, skill, tool, model or knowledge base.
- Search knowledge only through `find()` in `core/knowledge.py`, which keeps to one owner and one knowledge base.
- Make every tool connection through `mcp_service.server_connection()`.
- Keep the wrapper for supervised tools: nothing runs before the person answers.
- Never return, log or put in an error message a model key or a tool's settings.
- Never log chat text or `str(error)`, which can repeat it. Use `logger.exception` or `error_kind` ([how](docs/developer/debugging.md#the-log)).
- Keep `sandbox="allow-scripts"` and the content policy on pages that agents write.
- Keep the two icon lists the same: `src/web/src/shared/brand/icon-presets.json` and `src/orchestrator/src/core/icon_presets.json`.
- On screen it's Team, Tool and Model. In code it's orchestrator, MCP server and API key. Don't mix them.

## Style

- The smallest change that does the job. No new library, layer or setting without asking.
- Match the code around it: short functions, comments that say why.
- Words on screen are plain and short. Errors say what to do next.
- Use `shared/ui` components and color tokens. Every control has a name.
- Change the docs in the same change: `docs/user-guide` for what people see, `docs/developer` for how it works.

## Before you say it's done

- Run the tests for what you changed, and say which you didn't run.
- Test chats with the practice model, not a paid one. [What it understands](docs/developer/testing.md#the-practice-model).
- Next.js 16 differs from what you may remember. Its own docs are in `src/web/node_modules/next/dist/docs`.

## Never

- Commit to `main`, push, or open a pull request without being asked.
- Commit `.env`, keys, or anything from `~/.fustatai`.
- Skip or delete a failing test to get a green check.
- Run `scripts/seed.py` without asking: it deletes the agents and chats of the default user, `demo`.

# Debugging

## Breakpoints

Open the root folder in VS Code and press F5. The service, the web app and Chrome start together, and breakpoints work in all three. The [setup guide](../install/SETUP.md#5-debug-both-in-vs-code) says what you need for it.

Good places to stop, for a chat:

- `stream_run` in `src/orchestrator/src/api/chat.py`: a message arrives.
- `get_agent` in `src/orchestrator/src/orchestrator/runtime_service.py`: the agent is built.
- `_review` in `src/orchestrator/src/orchestrator/helpers/hitl.py`: a tool asks first.
- `buildBlocks` in `src/web/src/hub/chat/transcript.ts`: the browser draws the chat.

## Looking inside

- **The API**: http://127.0.0.1:8000/docs lists every route. `src/orchestrator/test.http` has ready-made requests for the REST Client extension.
- **The log**: the service writes to the terminal of `./start.sh`, with the full error when a run fails.
- **Every database query**: `DB_ECHO=true` in `src/orchestrator/.env`.
- **Every model call**: `LANGSMITH_TRACING=true` and a `LANGSMITH_API_KEY` send traces to [LangSmith](https://smith.langchain.com). Prompts and answers leave your computer then.
- **The database**: `psql` with the login in `src/orchestrator/.env`. [Which table is where](architecture.md#data).

## When something is off

| What you see | Why, and what to do |
|---|---|
| An agent doesn't follow your edit in the code | Builders and prompts are read when a graph is built. The service reloads on its own when a Python file changes; if it didn't, restart it |
| An agent keeps old settings after a change you added | The change doesn't call `library_changed()` before its commit |
| "This chat is still working on the last request" | A run holds the chat. A run that was killed lets go after 90 seconds |
| `alembic` says "Target database is not up to date" | Run `uv run alembic upgrade head` in `src/orchestrator` first |
| The demo account is a mess | `uv run scripts/seed.py` in `src/orchestrator` resets it, chats included. Other accounts stay |
| You want an empty start | Delete the database named in `src/orchestrator/.env`, then run `./setup.sh` again. Every account goes with it |

More in the setup guide, under [Troubleshooting](../install/SETUP.md#8-troubleshooting).

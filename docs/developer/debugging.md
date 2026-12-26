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
- **The log**: what the service did, in the terminal of `./start.sh` and in a file. See [below](#the-log).
- **Every database query**: `DB_ECHO=true` in `src/orchestrator/.env`. The values are left out, because they can be chat text or keys.
- **Every model call**: `LANGSMITH_TRACING=true` and a `LANGSMITH_API_KEY` send traces to [LangSmith](https://smith.langchain.com). Prompts and answers leave your computer then.
- **The database**: `psql` with the login in `src/orchestrator/.env`. [Which table is where](architecture.md#data).

## The log

The service writes the same lines to its terminal and to `src/orchestrator/logs/fustatai.log`. At 5 MB a new file starts, and the three before it are kept. Git ignores them all.

```
2026-12-25 14:22:16,319 INFO    [151293b3] src.api.chat: Run fd074167-... started: demo, chat f09fe6e2-..., assistant 01a2ac81-...
2026-12-25 14:22:16,411 INFO    [151293b3] src.orchestrator.helpers.hitl: Tool 'send_invitation' waits for approval
2026-12-25 14:22:16,516 INFO    [151293b3] src.api.chat: Run fd074167-... waits for an approval after 0.2 s
```

- **The id in brackets** is the same for every line of one request: `grep 151293b3 logs/fustatai.log`. An answer to an approval is a request of its own, so look for the chat's id to follow a whole chat.
- **How much**: `LOG_LEVEL` in `src/orchestrator/.env`. `INFO` has sign-ins, runs, tools, approvals, errors and changes. `DEBUG` adds each model answer and tool server with how long it took. `WARNING` and `ERROR` only have what went wrong. Restart the service after you change it.
- **What is left out**: keys, passwords, tool settings and chat text. Errors and libraries can repeat those in their messages. So the log has an error's type, HTTP status and place in the code, and for a library's warning only the place it came from. The chat still shows the person the message of an error.

To write to it, use Python's `logging`, with names in `%r` so that they can't start a new line:

```python
logger = logging.getLogger(__name__)
logger.info("%s created agent %r (%s)", user.username, agent.name, agent.id)
```

For an error, `logger.exception("...")` adds where it happened, and `error_kind(error)` is the short form. Never put `str(error)` in a message. The setup is in `src/orchestrator/src/core/logs.py`, and `helpers/run_log.py` writes the lines about tools and models.

## When something is off

| What you see | Why, and what to do |
|---|---|
| An agent doesn't follow your edit in the code | Builders and prompts are read when a graph is built. The service reloads on its own when a Python file changes; if it didn't, restart it |
| An agent keeps old settings after a change you added | The change doesn't call `library_changed()` before its commit |
| "This chat is still working on the last request" | A run holds the chat. A run that was killed lets go after 90 seconds |
| `ModelWentSilent` in the log | The model sent nothing for 4 minutes and left the connection open. The limit is `SILENCE_SECONDS` in `src/orchestrator/core/silence.py`. Keep it below 300, where the web app gives up |
| `alembic` says "Target database is not up to date" | Run `uv run alembic upgrade head` in `src/orchestrator` first |
| The samples are a mess | `uv run scripts/seed.py` in `src/orchestrator` deletes everything the default user has, chats included, and brings the samples back. Its password and other accounts stay |
| You want an empty start | Delete the database named in `src/orchestrator/.env`, then run `./setup.sh` again. Every account goes with it |

More in the setup guide, under [Troubleshooting](../install/SETUP.md#8-troubleshooting).

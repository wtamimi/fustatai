# Testing

| What | Where to run it | Command | Needs |
|---|---|---|---|
| Service tests | `src/orchestrator` | `uv run pytest` | PostgreSQL with pgvector |
| Lint and types | `src/web` | `npm run lint` and `npm run typecheck` | |
| Build | `src/web` | `npm run build` | |
| Browser tests | `src/web` | `npm run test:browser` | PostgreSQL with pgvector, `uv sync` done, a browser |

No test calls a real model. GitHub runs all of these on every pull request: `.github/workflows/checks.yml`.

## The practice model

A script that behaves like a model. Choose **Practice, not a real model** as the provider under **Models**. The samples of the default user use it from the start.

It looks for a few words in your last message:

| Write | It does |
|---|---|
| use a tool | Calls the agent's first tool with sample values. Or write the name of an action, such as `send_invitation` |
| use a tool twice | Calls it twice at once, for two approvals |
| write a report, make a table, build a page | Writes a document, if the agent may |
| revise it | Writes the report again, as version 2 |
| search | Searches the agent's knowledge with your message |
| read a skill | Reads the agent's first skill |
| answer slowly | Takes its time, so you can press Stop |
| fail | Fails, as a provider would |
| anything else | Repeats what you said |

- **A team** hands your message to every member, or only to those you name.
- **A deep agent** makes a plan and writes a file. "Let your helper use a tool" hands the task to its helper.
- **Write a draft** in the Studio always returns the same draft.

For knowledge bases there are practice embeddings, in `practice_embeddings.py` beside it: they match words, not meaning.

It lives in `src/orchestrator/src/orchestrator/core/practice_model.py`. When a new feature needs the model to do something, teach it there, with one more word.

The Note Taker's tool, **Practice Invitations**, is a small MCP server inside the service (`src/orchestrator/src/api/practice_tool.py`). It sends nothing. To give it to your own agents, connect `http://127.0.0.1:8000/practice/mcp` under **Tools**.

## Service tests

```bash
cd src/orchestrator
uv run pytest                         # everything, about a minute
uv run pytest tests/test_teams.py     # one file
uv run pytest -k approval             # by name
```

They run the real app against a real database called `fustat_test`, which they delete and make again each time. They use the database login in `.env`, so nothing needs setting up after `./setup.sh`. For another server, set `TEST_DB_USER`, `TEST_DB_PASSWORD`, `TEST_DB_HOST` or `TEST_DB_PORT`.

- `tests/conftest.py` has the fixtures: `client`, `user` (a new account) and `api_key`.
- `model` is a scripted model. Queue what it should answer: `model.queue(tool_call("echo", {"text": "hi"}), "All done")`.
- `tests/helpers.py` has `make_agent`, and `run` to send a chat message and read the events.

## Browser tests

Once, to get the browser:

```bash
cd src/web
npx playwright install chromium       # on Linux, add --with-deps
```

Then:

```bash
npm run test:browser                  # everything: builds the app first, a few minutes in all
npm run test:browser -- teams         # one file
npm run test:browser -- --ui          # watch and step through
npx playwright show-report            # what went wrong, with pictures of each step
```

They start a service on port 8100 with its own database (`fustat_browser_test`) and a web app on port 3100. Your own FustatAI can keep running, and its data isn't touched.

Already have Chrome? Set `CHROME_PATH` to its program and skip the download.

**Writing one**: `tests/app.ts` has what they share. The `account` fixture signs in a new user with a model, a tool, a skill, three agents and a team. `press`, `fill`, `say` and `see` find things by the names people see. An error in the browser's console fails the test, unless it calls `expectErrors`.

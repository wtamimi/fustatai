# FustatAI – Local Development Setup (v2)

FustatAI v2 has two parts:

- **Orchestration Service** (`src/orchestrator`): FastAPI backend and agent runtime, port 8000
- **Web app** (`src/web`): Hub and Studio in one Next.js app, port 3000

The browser only talks to the web app. The web app forwards API calls to the orchestration service with the signed-in user's token.

---

## 1. Prerequisites

See the [environment guide](PREREQUISITES.md), or make sure you have:

- Python 3.13+ and [`uv`](https://docs.astral.sh/uv/getting-started/installation/)
- Node.js 22+
- PostgreSQL 16+
- Optional: `npx` (Node) for the sample File System MCP server

## 2. Clone the repo

```bash
git clone https://github.com/wtamimi/fustatai.git
cd fustatai
```

```
src/
├── orchestrator/   # Orchestration Service – API & agents runtime
└── web/            # Web app – Hub (src/hub) and Studio (src/studio)
```

## 3. Orchestration Service

### 3.1 Create the database

```bash
sudo -u postgres psql -c "CREATE DATABASE fustat;"
```

### 3.2 Configure

```bash
cd src/orchestrator
cp .env.example .env
```

Edit `.env`:

- `DB_*`: your PostgreSQL connection.
- `AUTH_SECRET`: a long random string, for example the output of `openssl rand -hex 32`. Tokens are signed with it.
- `ALLOW_SIGNUP` and `DEMO_ENABLED`: turn self sign-up and the shared demo account on or off.
- `OPENAI_API_KEY` (optional): used for the demo account's sample OpenAI connection.

### 3.3 Install, migrate and seed

```bash
uv sync
uv run alembic upgrade head     # creates the tables and the shared demo user
uv run scripts/seed.py          # optional: sample agents, skills and an MCP server for the demo user
```

Run `scripts/seed.py` again at any time to reset the demo account. It never touches other users.

Upgrading from `refresh/v2`: `alembic upgrade head` also gives every existing agent one of the ready-made icons.

Upgrading from v1: `alembic upgrade head` keeps your data and assigns everything that existed to the demo user.

### 3.4 Run

```bash
uv run run.py
```

API docs: http://127.0.0.1:8000/docs

### 3.5 Tests

The tests need a PostgreSQL server where they may create and drop a database (default `fustat_test`):

```bash
uv run pytest
```

Set `TEST_DB_USER`, `TEST_DB_PASSWORD`, `TEST_DB_HOST`, `TEST_DB_PORT` or `TEST_DB_NAME` if your server differs from `.env`.

## 4. Web app

```bash
cd src/web
cp .env.example .env.local      # ORCHESTRATOR_API_URL=http://127.0.0.1:8000/api/v1
npm install
npm run dev
```

Open http://localhost:3000. Sign in, create an account, or choose **Continue as demo user**.

Production build: `npm run build` then `npm start`. Behind plain HTTP (no TLS), set `COOKIE_SECURE=false`.

## 5. Both at once

From the repo root:

```bash
./scripts/dev.sh
```

It starts the orchestration service and the web app together and stops both on Ctrl+C.

## 6. First steps

1. **Models → Connect a model**: for example OpenAI with your key, or Ollama with base URL `http://localhost:11434`.
2. **New agent**: describe the agent and get a draft, or start from a blank one. Add skills and tools under **What it can use**.
3. Try it beside its settings, then choose **Publish** and chat with it from **Home** or **Chats**.
4. **Teams → New team**: drag agents onto the canvas and tell the lead how to hand out the work.

The [user guide](../user-guide/README.md) covers each page, with two full walkthroughs.

## 7. Calling agents from code

Every agent and orchestrator is reachable through the LangGraph-compatible chat API at `/api/v1/chat`, with its id as the assistant id. Get a token from `POST /api/v1/auth/login` and send it as `Authorization: Bearer <token>`:

```python
from langgraph_sdk import get_client

client = get_client(url="http://127.0.0.1:8000/api/v1/chat", headers={"Authorization": f"Bearer {token}"})
thread = await client.threads.create()
async for chunk in client.runs.stream(thread["thread_id"], "<agent id>", input={"messages": [{"role": "user", "content": "Hi"}]}):
    print(chunk.event, chunk.data)
```

When a tool asks first, the run pauses with an interrupt that holds the request. Resume it with one decision for each request:

```python
state = await client.threads.get_state(thread["thread_id"])
waiting = [i for task in state["tasks"] for i in task["interrupts"]]
resume = {i["id"]: [{"type": "accept", "args": None}] for i in waiting}   # or "edit", "response", "ignore"
async for chunk in client.runs.stream(thread["thread_id"], "<agent id>", command={"resume": resume}):
    print(chunk.event, chunk.data)
```

## 8. Troubleshooting

- **Database connection failures**: check `.env` and that PostgreSQL is running.
- **401 in the web app**: your session expired; sign in again. Check that `AUTH_SECRET` didn't change.
- **The web app can't reach the service**: check `ORCHESTRATOR_API_URL` in `src/web/.env.local`.
- **MCP server tools don't load**: open **Tools**, then the three dots on the tool and **See what it can do**, to see the error.

# Setup guide

FustatAI has two parts:

- **Orchestration Service** (`src/orchestrator`): FastAPI backend and agent runtime, port 8000
- **Web app** (`src/web`): Hub and Studio in one Next.js app, port 3000

The browser only talks to the web app. The web app forwards API calls to the orchestration service with the signed-in user's token.

---

## 1. Prerequisites

See the [environment guide](PREREQUISITES.md), or make sure you have:

- [`uv`](https://docs.astral.sh/uv/getting-started/installation/), which can also download Python 3.13 for you
- Node.js 22+
- PostgreSQL 16+ with [pgvector](https://github.com/pgvector/pgvector#installation), or Docker to run both in
- Optional: `npx` (Node) for the sample File System MCP server, only where local tools are allowed (see 3.2)

## 2. Quick start (Mac and Linux)

```bash
git clone https://github.com/wtamimi/fustatai.git
cd fustatai
./setup.sh
./start.sh
```

On Windows, do this inside WSL.

**`./setup.sh`** you run once. It:

1. Checks for uv, Node.js and Python. It tells you what is missing and where to get it, and installs none of them without asking.
2. Installs the service's libraries.
3. Asks for your PostgreSQL login, or starts a PostgreSQL in Docker if you choose that, creates the database and checks for pgvector. The login goes into `src/orchestrator/.env`.
4. Creates the tables, the default user and, the first time, the sample agents.
5. Installs the web app's libraries.

You can run it again at any time. It keeps your settings, secrets and data, and doesn't bring back samples you changed or deleted.

**`./start.sh`** starts the service and the web app, and opens http://localhost:3000. Ctrl+C stops both. Sign in with username `demo` and password `demo`. Continue with [First steps](#6-first-steps).

**After an update**: stop FustatAI, `git pull`, then `./setup.sh`. If the database needs an update too, setup asks first. Coming from the first version? Read [what to look out for](#upgrading-from-the-first-version).

**PostgreSQL in Docker**: the container and the volume with its data are both named `fustatai-db`. It only answers on this computer, and starts again with Docker. It runs the official PostgreSQL 16 with pgvector. To remove it with all its data: `docker rm -f fustatai-db && docker volume rm fustatai-db`.

The next two parts do the same by hand. The code is in:

```
src/
├── orchestrator/   # Orchestration Service – API & agents runtime
└── web/            # Web app – Hub (src/hub) and Studio (src/studio)
```

### Updating a copy from before knowledge bases

Knowledge bases need [pgvector](https://github.com/pgvector/pgvector) in your PostgreSQL. `./setup.sh` tells you if it is missing, before it changes anything in the database.

| Your PostgreSQL | What to do |
|---|---|
| In Docker, started by setup | Nothing. Setup asks, then moves it to an image that has pgvector. Your data stays |
| On Ubuntu or WSL | `sudo apt install postgresql-16-pgvector`, with your version of PostgreSQL, then `./setup.sh` again |
| On a Mac, from Homebrew | `brew install pgvector`, restart PostgreSQL, then `./setup.sh` again. Homebrew has it for PostgreSQL 18 and 19 only |

Make a backup first. For PostgreSQL in Docker:

```bash
docker exec fustatai-db pg_dump -U postgres fustat > fustatai-backup.sql
```

For another one: `pg_dump -h localhost -U postgres fustat > fustatai-backup.sql`.

## 3. Orchestration Service, by hand

### 3.1 Create the database

```bash
sudo -u postgres psql -c "CREATE DATABASE fustat;"
```

It also needs pgvector: on Ubuntu, `sudo apt install postgresql-16-pgvector`. The next steps turn it on, which takes a user with superuser rights, such as `postgres`. For another user, run `CREATE EXTENSION vector;` in that database as a superuser first.

### 3.2 Configure

```bash
cd src/orchestrator
cp .env.example .env
```

Edit `.env`:

- `DB_*`: your PostgreSQL connection.
- `LOG_LEVEL`: how much the service writes to its terminal and to `src/orchestrator/logs/fustatai.log`. `INFO` by default, `DEBUG` for more. [What is in it](../developer/debugging.md#the-log).
- `AUTH_SECRET` (optional): signs the sign-in tokens, at least 32 characters, for example the output of `openssl rand -hex 32`. Left empty, the service makes a random one on its first start and keeps it in `~/.fustatai/auth_secret`, or in the file named by `AUTH_SECRET_FILE`. Set it yourself when the service runs on several machines or in a container that doesn't keep its files.
- `SECRETS_KEY` (optional): encrypts model keys and tool settings in the database. It works like `AUTH_SECRET`, with the file `~/.fustatai/secrets_key` or the one named by `SECRETS_KEY_FILE`. Keep a copy of it with your database backups: without it, those keys and settings have to be entered again.
- `ALLOW_SIGNUP`: lets people create their own account on the sign-in page. `true` by default.
- `ALLOW_LOCAL_TOOLS`: `false` by default. `true` allows tools that run beside the service, started with a command such as `npx` or `uvx`. Everyone who can sign in could then run programs on this machine, so turn it on only when you trust all of them. Tools at a web address work either way.

### 3.3 Install, migrate and seed

```bash
uv sync
uv run alembic upgrade head     # creates the tables
uv run scripts/seed.py          # creates the default user, with sample agents, skills and knowledge
```

The default user has username `demo`, password `demo` and the name FustatAI. It is an account like any other, so you can change its password in the menu.

Run `scripts/seed.py` again at any time to get the samples back. It first deletes everything the default user has, chats included. It keeps a password you chose, and never touches other users. Forgot that password? `uv run scripts/set_password.py demo` sets a new one.

The samples run on the practice model, a script that needs no key. For real answers, open **Practice model** under **Models**, pick a provider and enter your key: all the samples then use it. With `ALLOW_LOCAL_TOOLS=true`, the seed also adds a sample File System tool and an agent that uses it.

#### Upgrading from the first version

1. Back up your database. Keep that backup safe, or delete it later: the first version kept model keys in it as plain text.
2. Run `./setup.sh` in the root folder. Or by hand: `uv sync` and `uv run alembic upgrade head`, as the same user that runs the service. Either way it keeps your data, gives it to a private account named `v1-owner`, and encrypts the model keys and tool settings.
3. Set the password of that account, in `src/orchestrator`, then sign in with it:

   ```bash
   uv run scripts/set_password.py v1-owner
   ```

Tools that run beside the service stay saved, and stay off until you set `ALLOW_LOCAL_TOOLS=true`. `OPENAI_API_KEY` is no longer read from `.env`: enter your key under **Models**. Chats from the first version aren't kept.

### 3.4 Run

```bash
uv run run.py
```

API docs: http://127.0.0.1:8000/docs

### 3.5 Tests

`uv run pytest`. They use a database of their own on the same server. More in the [developer guide](../developer/testing.md).

## 4. Web app, by hand

```bash
cd src/web
cp .env.example .env.local      # ORCHESTRATOR_API_URL=http://127.0.0.1:8000/api/v1
npm install
npm run dev
```

Open http://localhost:3000. Sign in with username `demo` and password `demo`, or create an account.

Production build: `npm run build` then `npm start`.

### 4.1 Who can open it

FustatAI is made for your own computer. Both parts only answer on it (`127.0.0.1`), so other devices on your network can't open them.

To open the web app from another device, such as your phone, give the address yourself:

```bash
COOKIE_SECURE=false npm start -- -H 0.0.0.0
```

`COOKIE_SECURE=false` is needed because the address has no TLS. Anyone on that network can then reach the sign-in page, so do two things first:

1. Change the password of the default user: sign in as `demo` and choose **Change password** in the menu, or run `uv run scripts/set_password.py demo`. Everyone can read the first one in this guide.
2. Set `ALLOW_SIGNUP=false`, once you have your own account.

Also know that the service opens the web pages people add under **Knowledge** from this computer. Anyone who can sign in could add a page of your own network, such as your router's, and read its text.

Leave the orchestration service on `127.0.0.1`: only the web app calls it. Don't put FustatAI on the internet.

## 5. Debug both in VS Code

1. Run `./setup.sh` once, and stop FustatAI if `./start.sh` is running.
2. Install the [Python](https://marketplace.visualstudio.com/items?itemName=ms-python.python) extension, which brings the Python Debugger. Debugging the web app and Chrome is built into VS Code.
3. Open the root folder of the repo, not `src/web` or `src/orchestrator`.
4. Press F5. If VS Code asks what to run, or shows another name in **Run and Debug**, choose **FustatAI**.

This starts the service, the web app and a Chrome window, with breakpoints in all three: the Python code, the web app's server code and the code in the browser. Stopping one stops them all. **Service** and **Web app** in the same list start only that part.

The settings are in `.vscode/launch.json`. The ones in `src/orchestrator` and `src/web` are for when you open only that folder.

## 6. First steps

Just looking around? Sign in with username `demo` and password `demo`, open **Note Taker** and send "Use a tool". The samples run on a practice model that needs no key.

1. **Models → Connect a model**: for example OpenAI with your API key, Ollama on your own computer or in its cloud, or the practice model.
2. **New agent**: describe the agent and get a draft, or start from a blank one. Add skills, tools and knowledge under **What it can use**.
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

The service picks the id of a new thread, so leave `thread_id` out when you create one.

When a tool asks first, the run pauses with an interrupt that holds the request. Resume it with one decision for each request:

```python
state = await client.threads.get_state(thread["thread_id"])
waiting = [i for task in state["tasks"] for i in task["interrupts"]]
resume = {i["id"]: [{"type": "accept", "args": None}] for i in waiting}   # or "edit", "response", "ignore"
async for chunk in client.runs.stream(thread["thread_id"], "<agent id>", command={"resume": resume}):
    print(chunk.event, chunk.data)
```

## 8. Troubleshooting

- **Setup says that pgvector is missing**: [install it](#updating-a-copy-from-before-knowledge-bases), then run `./setup.sh` again.
- **A document failed with "Ollama doesn't have embeddinggemma yet"**: run `ollama pull embeddinggemma`, then **Try again**.
- **Database connection failures**: check `.env` and that PostgreSQL is running. If the login changed, `./setup.sh` asks for the new one.
- **Port 8000 or 3000 is in use**: something else, or another FustatAI, uses it. `lsof -i :3000` shows what.
- **You have to sign in again**: your session expired, or your password was changed on another device. If it happens after every restart, check that `AUTH_SECRET` didn't change, or that `~/.fustatai/auth_secret` was kept.
- **The web app can't reach the service**: check `ORCHESTRATOR_API_URL` in `src/web/.env.local`.
- **MCP server tools don't load**: open **Tools**, then the three dots on the tool and **See what it can do**, to see the error. A tool marked **Turned off** runs beside the service, which needs `ALLOW_LOCAL_TOOLS=true`.
- **The model "sent nothing for 4 minutes"**: the provider is overloaded, or something between you and it dropped the connection, such as a VPN or proxy. Send the message again, or try another model.
- **This model has no API key yet**: open **Models** and add the key.
- **Enter the API key again**, or **Enter its settings again**, on a card under **Models** or **Tools**: the key that encrypts them changed. Put the old `SECRETS_KEY` or `~/.fustatai/secrets_key` back and restart, or enter them again.
- **An agent "can't have two actions named ..."**: two of its tools have an action with the same name. Open the tool it names and fill in **Prefix**.
- **Certificate errors from a model provider**: some providers' libraries use the system's certificates, so a small container image needs its `ca-certificates` package.

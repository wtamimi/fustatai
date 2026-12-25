# FustatAI orchestration service

The backend of FustatAI: it stores agents, teams, skills, tools, models and chats, and runs the agents. FastAPI, LangChain, LangGraph and PostgreSQL.

`./setup.sh` in the root folder installs it, and `./start.sh` starts it together with the web app. By hand:

```bash
uv sync
cp .env.example .env              # then fill in the database login
uv run alembic upgrade head       # creates the tables
uv run scripts/seed.py            # the default user (demo / demo) and the samples
uv run run.py                     # http://127.0.0.1:8000/docs
```

| Command | What it does |
|---|---|
| `uv run pytest` | Runs the tests. They use a database of their own |
| `uv run alembic revision --autogenerate -m "..."` | Writes a migration for what changed in `src/models` |
| `uv run scripts/seed.py` | Creates the default user and the samples. Again: deletes that user's agents and chats, and brings the samples back |
| `uv run scripts/set_password.py <username>` | Sets someone's password |

`test.http` has requests to try with the REST Client extension of VS Code.

- **Install and settings**: the [setup guide](../../docs/install/SETUP.md)
- **How the code works**: the [developer guide](../../docs/developer/README.md), with a [code map](../../docs/developer/code-map.md) and [recipes](../../docs/developer/recipes.md)

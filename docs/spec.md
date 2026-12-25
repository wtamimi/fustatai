# FustatAI: how it got here

> This is the history: what v1 was, what was decided for v2 and what each branch changed. For the code as it is today, read the [developer guide](developer/README.md).

Repo: `wtamimi/fustatai` (default branch `main`, HEAD `020c398`, "langgraph v1.2.9 migration", Jul 24 2026)
Status: v1 design (sections 1 to 8), the agreed v2 refresh (section 9), Waleed's decisions (section 10) and what was built on `refresh/v2` (section 11).
Last updated: 2026-12-25

---

## 1. What FustatAI is

FustatAI is an open source, LLM-agnostic agent builder and runtime. Today it is three separate services:

| Service | Folder | Stack | Job |
|---|---|---|---|
| Orchestration Service | `src/orchestrator` | Python 3.13, FastAPI, SQLAlchemy (async), Alembic, PostgreSQL, LangChain 1.x, LangGraph 1.2.x | CRUD for config, builds agents at chat time, streams runs (LangGraph-API-compatible SSE) |
| Agent Studio | `src/studio` | Next.js 15.3, React 19, shadcn/ui, Tailwind 4, react-hook-form, zod | Builder: API keys (LLM connections), MCP servers, agents, orchestrators |
| Agent Hub | `src/hub` | Next.js 15.2, React 19, `@langchain/langgraph-sdk` 0.1 (agent-chat-ui fork) | Chat: pick a published app, chat, approve tool calls (human in the loop), thread history |

There is no login. Everything is global.

## 2. Backend layout (to be kept)

```
src/orchestrator/
  run.py, alembic.ini, migrations/versions/, scripts/seed.py, pyproject.toml, uv.lock
  src/
    main.py                 FastAPI app, CORS, routers under /api/v1, SQLite checkpointer lifespan
    api/                    routers: agent, api_key, apps, chat, mcp_server, orchestrator, version
    core/                   config.py, database.py (asyncpg engine from DB_* env vars)
    crud/                   one module per entity
    models/                 SQLAlchemy models (schemas: public, config, agents)
    schemas/                Pydantic request/response models
    orchestrator/           the agent runtime
      runtime_service.py    builds or fetches a compiled graph per agent id (in-memory cache)
      core/                 llm_provider.py, mcp_service.py, memory_service.py, lite_memory/ (SQLite saver)
      helpers/              hitl.py (tool approval wrapper), utils.py (message serialization)
      llm_agents/           main_agent.py (+prompt), sub_agent.py (+prompt), ai_agent_generator.py (+prompt)
      tests/
```

## 3. Data model (PostgreSQL)

All entity tables share `BaseModel`: `id` (UUIDv7), `created_at`, `created_by` (string, default `system`), `modified_at`, `modified_by`.

| Table | Key columns |
|---|---|
| `public.version` | version_number, release_date, release_description |
| `config.api_key` | name (unique), provider_name, model_name, base_url, secret_key |
| `config.mcp_server` | name, description, transport (default stdio), mode (`autonomous` or approval), config_json (JSONB) |
| `agents.agent` | name, description, role, task, instructions, publish_as_app, app_type, api_key_id |
| `agents.agent_mcp_server` | agent_id, mcp_server_id (link) |
| `agents.orchestrator` | name, description, instructions, publish_as_app, app_type, api_key_id |
| `agents.orchestrator_sub_agent` | orchestrator_id, agent_id (link) |

An "API key" row is really an LLM connection: provider + model + key (+ base URL).

## 4. API (prefix `/api/v1`)

| Area | Routes |
|---|---|
| Health and versions | `GET /`, `GET /versions`, `GET /versions/current` |
| API keys | `GET/POST /api-keys/`, `GET/PUT/DELETE /api-keys/{id}` |
| MCP servers | `GET/POST /mcp-servers/`, `GET/PUT/DELETE /mcp-servers/{id}`, `GET /mcp-servers/{id}/tools` |
| Agents | `GET/POST /agents/`, `GET/PUT/DELETE /agents/{id}`, `POST /agents/ai-generate` (stub, always 404) |
| Orchestrators | `GET/POST /orchestrators/`, `GET/PUT/DELETE /orchestrators/{id}` |
| Apps | `GET /apps/`, `GET /apps/agents` (agents and orchestrators with publish_as_app) |
| Chat (LangGraph API shape) | `GET /chat/info`, `POST /chat/threads`, `GET/DELETE /chat/threads/{id}`, `POST /chat/threads/{id}/history`, `POST /chat/threads/{id}/runs/stream` |

"Creating the APIs" in the product sense: every published agent or orchestrator is reachable through the LangGraph-compatible chat API by its id (as `assistant_id`), so any LangGraph SDK client can call it.

## 5. Runtime

- `runtime_service.get_agent(id)` looks the id up as an orchestrator first, then as an agent, builds the graph and caches it in a module-level dict.
- Agent: `langchain.agents.create_agent(model, tools=MCP tools, system_prompt)`; tools come from `langchain-mcp-adapters` `MultiServerMCPClient`.
- Orchestrator with sub-agents: `langgraph_supervisor.create_supervisor(sub_agents, model, output_mode="full_history")`. Without sub-agents it is a plain `create_agent`.
- LLM-agnostic: `core/llm_provider.get_llm(provider, api_key, model)` supports openai, anthropic, gemini/google, groq, ollama.
- Human in the loop: `helpers/hitl.add_human_in_the_loop` wraps a tool with `interrupt()`; Hub's agent inbox resumes with `Command(resume=...)`.
- Memory: `AsyncSqliteSaver` checkpointer opened in the FastAPI lifespan. Thread metadata lives in in-memory dicts (`threads_store`, `kv_store`).
- Tracing: optional LangSmith via env vars.

## 6. Frontends

- Studio routes: `/`, `/dashboard`, `/dashboard/settings/{api-keys-2, mcp-servers, tools, agents, agents/new, agents/[id], orchestrator, orchestrator/new, orchestrator/[id]}`. Forms only. Test chat components exist (`components/chat/*`) but call `/chat/stream` and `/chat/stream/test/{id}`, which the backend no longer has.
- Hub routes: `/` (app list) and `/c/[assistantId]` (chat). Uses the LangGraph SDK against the orchestrator's `/chat` routes; has thread history and an agent inbox for approvals.
- Both read `NEXT_PUBLIC_WEB_API_BASE_URL` (default `http://localhost:8000/api/v1`).

## 7. Running it today

Postgres with schemas `public`, `config`, `agents`; `alembic upgrade head`; `scripts/seed.py`; `uv run run.py` (port 8000); `npm run dev` in `studio` and `hub` (two ports). Env: `DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, DB_NAME, LANGSMITH_*`.

## 8. Known gaps in the current code

1. Graph cache is never cleared, so an edited agent only changes after a server restart.
2. Threads and the thread-to-agent map are in memory, so history can't be reopened after a restart.
3. `POST /threads/search` is missing, which Hub's history panel expects.
4. Studio test chat calls endpoints that don't exist.
5. `POST /agents/ai-generate` is a stub that always returns 404.
6. `base_url` is stored but ignored by `get_llm`, so self-hosted or OpenAI-compatible endpoints can't be used.
7. API key responses return `secret_key` in plain text.
8. CORS allows `*` together with credentials.
9. `get_mcp_server_tools_info` hardcodes `stdio` and is missing an `HTTPException` import.
10. `llm_provider.create_agent` is dead code that calls itself.
11. `seed.py` has a hardcoded `/home/wtamimi/...` path.
12. Conversation state is in SQLite while everything else is in Postgres.
13. No authentication or ownership: anyone who can reach the API can read and change everything.

---

## 9. Upcoming changes: v2 refresh

Source: Waleed's request of 2026-12-23. Ground rules from that request:

- `main` stays unchanged until Waleed finalizes v2. Nothing is merged into `main`.
- Branch `archive/v1` is cut from `main` first and left as it is (the frozen legacy code).
- Branch `refresh/v2` is cut from `main` next; all v2 work is committed and pushed there for review.
- Keep every legacy feature: LLM-agnostic providers, MCP tools, agents, orchestrators, publish as app, the LangGraph-compatible chat API, human approval of tool calls, LangSmith tracing.
- Keep the backend folder structure.
- Questions are answered before any code is written (section 10).

Versions checked on PyPI and npm on 2026-12-23:

| Package | Repo today | Latest |
|---|---|---|
| langchain | >=1.3.14 | 1.7.1 |
| langchain-core | >=1.5.0 | 1.9.6 |
| langgraph | >=1.2.9 | 1.3.6 |
| deepagents | not used | 0.7.56 |
| langgraph-supervisor | >=0.0.31 | 0.0.31 (Nov 2025, no longer actively maintained) |
| langchain-mcp-adapters | >=0.3.0 | 0.3.2 |
| langgraph-checkpoint-sqlite / -postgres | sqlite >=3.1.0 | 3.2.0 / 3.3.0 |
| langchain-anthropic / openai / google-genai / groq / ollama | 1.5 / 1.4 / 4.3 / 1.1 / 1.1 | 1.9.3 / 1.8.11 / 4.6.1 / 1.2.1 / 1.2.0 |
| fastapi | >=0.139.2 | 0.168.4 |
| next | 15.2 / 15.3 | 16.5.3 |
| @langchain/langgraph-sdk | ^0.1.0 | 1.18.3 |
| @langchain/core | ^0.3.44 | 1.5.7 |
| @xyflow/react (React Flow, for the designer) | not used | 13.1.0 |

Pin exact versions in `uv.lock` and `package-lock.json` at the time the work starts, since these move weekly.

### 9.1 Archive the legacy code

Agreed with Waleed: the archive is a branch, not a folder.
1. Create branch `archive/v1` from `main`, push it, and leave it untouched.
2. Create branch `refresh/v2` from `main`. v2 evolves in `src/` from the legacy code (not a rewrite), so history stays readable.
3. `main` gets no commits until Waleed decides v2 is final.

### 9.2 Library refresh (LangChain, LangGraph)

Plan:
1. Bump all Python packages in the table above; regenerate `uv.lock`.
2. Replace `langgraph-supervisor` (unmaintained, built on the deprecated `create_react_agent`) with the LangChain "subagents as tools" pattern: the orchestrator is a `create_agent` whose tools are the sub-agents, each wrapped with `@tool` and invoked with the delegated task. This is the migration LangChain's own docs recommend.
3. Replace the custom `helpers/hitl.py` wrapper with `HumanInTheLoopMiddleware(interrupt_on={...})` from `langchain.agents.middleware`, driven by each MCP server's `mode`. Keep the interrupt payload shape Hub's inbox understands, or update the inbox in the same change.
4. Use `init_chat_model` in `llm_provider.get_llm` where it fits, keep explicit classes where a provider needs special handling (ollama), and pass `base_url` through (fixes gap 6).
5. Move the checkpointer from SQLite to `langgraph-checkpoint-postgres` (`AsyncPostgresSaver`) so all state is in one database, and persist threads in a `thread` table (fixes gaps 2, 3, 12).
6. Invalidate the graph cache on agent, orchestrator, skill, MCP server or API key update and delete (fixes gap 1).
7. Frontend: `@langchain/langgraph-sdk` 1.x and `@langchain/core` 1.x in the merged app; Next.js 16.

### 9.3 One app: Agent Hub + Agent Studio

Plan: a single Next.js 16 app at `src/web` replaces `src/hub` and `src/studio`.

```
src/web/src/
  app/
    (auth)/login, (auth)/signup        public pages
    hub/                               chat, app gallery, thread history  (landing page after login)
    studio/                            builders, test chat, designer
    api/[...path]/route.ts             proxy to the Orchestration Service, adds the auth token
  hub/        components, hooks, lib for Hub (moved from src/hub)
  studio/     components, hooks, lib for Studio (moved from src/studio)
  shared/     ui (shadcn), auth, API client, types, layout with top navigation
```

- Top navigation bar on every page: Hub, Studio, the signed-in user, sign out.
- Flow: login, then Hub. Studio is one click away. Studio "Test" opens the agent in a Hub-style chat inside Studio. "Run" means open it in Hub.
- Studio's look and layout (sidebar, dashboard, settings pages) stays as the reference.
- Fix Studio's test chat by reusing Hub's thread components against the real `/chat` API (fixes gap 4).

### 9.4 Users and login

Plan:
- Backend: new `models/user.py` (`auth.user`: id, username unique, password_hash, display_name, is_demo, created_at), `api/auth.py` (`POST /auth/signup`, `POST /auth/login`, `POST /auth/demo`, `POST /auth/logout`, `GET /auth/me`), `crud/user.py`, `schemas/user.py`, `core/security.py`.
- Passwords hashed with Argon2 (`pwdlib[argon2]`); sessions as short-lived JWT access tokens (`PyJWT`), secret from env `AUTH_SECRET`.
- Frontend keeps the token in an httpOnly cookie and sends it through the `/api/[...path]` proxy, so the browser never calls the backend directly and CORS can be locked to one origin (fixes gap 8).
- Login page: username and password, a "Continue as demo user" link, and a "Create account" link. Sign-up is open (self-service).
- Demo user: seeded by `scripts/seed.py` with sample agents.
- Roles: none. Every signed-in user has the full single app (Hub and Studio).
- Ownership: add `owner_id` (FK to user) to `api_key`, `mcp_server`, `agent`, `orchestrator`, `skill`, `thread`. Every query filters by the signed-in user; `created_by`/`modified_by` are filled from the user. Chat runs check that the agent belongs to the user. Alembic migration assigns existing rows to the demo user.
- `secret_key` is never returned after create; responses show a masked value (fixes gap 7).

### 9.5 Skills (front and back end)

A skill follows the Agent Skills format that deep agents use: a folder with `SKILL.md` (YAML frontmatter `name`, `description`, then markdown instructions) plus optional supporting files.

Plan:
- Backend: `models/skill.py` (`agents.skill`: owner_id, name, description, content (SKILL.md body), files JSONB), link tables `agent_skill` and `orchestrator_skill`, `api/skill.py` (CRUD, `POST /skills/import` for an uploaded folder or zip, `POST /skills/{id}/test`), `crud/skill.py`, `schemas/skill.py`.
- Runtime: a read-only skills backend over the `skill` table (implements deepagents' `BackendProtocol`), mounted at `/skills/` with `CompositeBackend`. Deep agents get `skills=["/skills/"]`. Standard agents get `deepagents.middleware.SkillsMiddleware` plus a read-only file tool so they can load a skill on demand (progressive disclosure).
- Test: `POST /skills/{id}/test` runs a throwaway agent with only that skill, on the user's chosen LLM connection, with a sample prompt, and streams the result.
- Studio: Skills page (list, create with a SKILL.md editor and preview, import, test chat), and a skills picker on the agent, orchestrator and deep agent forms.

### 9.6 Deep agent type

Plan:
- New agent type built with `deepagents.create_deep_agent(model, tools, system_prompt, subagents, skills, backend, interrupt_on, checkpointer, name)`. It brings planning (todo list), a virtual file system, sub-agents through the `task` tool, and summarization.
- Data: `agents.agent` gets `agent_type` (`standard` or `deep`, default `standard`) plus `settings` JSONB for deep-agent options. Sub-agents for a deep agent are existing agents, mapped to `SubAgent` specs (name, description, system_prompt, tools, model).
- Backend: state backend by default (files live in the thread), so no shell or disk access. `execute` stays off.
- New `llm_agents/deep_agent.py` (+ prompt); `runtime_service` picks the builder by `agent_type`.
- Studio: "Deep agent" option on the create page; Hub shows its todo list and files beside the chat.

### 9.7 Orchestration designer (optional)

Plan:
- Studio canvas built with React Flow (`@xyflow/react`): the orchestrator (or deep agent) is the root node; drag agents, skills and MCP servers from a side panel; draw edges to attach them; click a node to edit it in a side sheet.
- Saves to the same tables as the forms (`orchestrator_sub_agent`, `agent_mcp_server`, skill links); node positions go in a `layout` JSONB column on the orchestrator. The forms stay as the fallback.
- Scope v1 of the designer to the supervisor shape (one root, many workers). No arbitrary graphs or conditional edges.

### 9.8 Kept from legacy, with fixes

- All five LLM providers, now with `base_url`.
- MCP servers with stdio and HTTP transports (fix the hardcoded stdio, gap 9).
- Publish as app, app types, Hub gallery.
- LangGraph-compatible chat API per assistant id.
- Human approval of tool calls.
- Remove dead code (gap 10), fix the seed path (gap 11).
- `ai-generate`: keep the button and implement it: `POST /agents/ai-generate` takes the user's description and an LLM connection, runs `llm_agents/ai_agent_generator.py` with structured output to fill name, description, role, task, instructions and suggested MCP servers and skills, and returns a draft the user reviews in the form before saving (fixes gap 5).

### 9.9 Suggested order of work (one branch, separate commits)

1. Create `archive/v1` and `refresh/v2` from `main` (9.1).
2. Library bump and runtime migration, legacy behaviour unchanged (9.2), with tests.
3. Users, auth, ownership, migration (9.4).
4. Merged web app with Hub and Studio moved in, login pages, top navigation (9.3).
5. Skills (9.5).
6. Deep agent type (9.6).
7. AI generate agent (9.8).
8. Designer (9.7), last.
9. Docs: README, install guide, `.env.example`, one-command dev start.

---

## 10. Decisions (Waleed, 2026-12-23)

1. Branches: `main` untouched; `archive/v1` cut from `main` and left as is; all work on `refresh/v2`, pushed for review, not merged. (Pull request not requested: push the branch only.)
2. Archive: a branch, not an `archive/v1/` folder.
3. One app at `src/web` with `hub/` and `studio/` inside: yes.
4. Demo user: one shared, editable account.
5. Sign-up: open, username and password, no roles. Every user gets the whole app.
6. API keys and MCP servers: private per user (suggested default; Waleed said the rest looks good).
7. Skills: SKILL.md folder format, no running scripts.
8. Deep agents: no shell access. Chat history moves from SQLite to Postgres.
9. AI generate agent: keep the button and implement it.
10. Designer: yes, built last.


---

## 11. Built on `refresh/v2` (2026-12-23)

All of section 9 is implemented on `refresh/v2`; `main` is unchanged and `archive/v1` equals `main`.

Where the build differs from the plan, and why:

- **Human approval**: kept the tool wrapper in `helpers/hitl.py` (Agent Inbox payload) instead of `HumanInTheLoopMiddleware`. The Hub inbox understands it unchanged, and it also works inside an orchestrator's sub-agents (tested).
- **Skills backend**: skills are copied into an in-memory store mounted read-only at `/skills/` (deepagents `StoreBackend` + `CompositeBackend`, writes denied by a filesystem permission) when a graph is built, instead of a custom `BackendProtocol`. The graph cache is cleared on every change, so edits still apply on the next message.
- **Planning**: deepagents 0.7.56 no longer adds the todo list by default, so deep agents get `TodoListMiddleware` explicitly.
- **Skill test**: `POST /skills/{id}/test` returns the result as JSON (answer, whether the skill was read, every step) rather than a stream.
- **Streaming**: only the top-level agent's tokens stream into the chat; a sub-agent's answer appears as its tool result.
- **UI kits**: the Hub keeps its own shadcn components (`src/web/src/hub/ui`) and the Studio uses `src/web/src/shared/ui`, to avoid restyling the chat.
- **Model suggestions**: the LLM connection form no longer suggests model ids, since they change often.

Verified: 23 backend integration tests against PostgreSQL (scripted model, stdio MCP server); the legacy-to-v2 migration on sample v1 data, including downgrade; `next build` and `tsc`; sign-in, the proxy and a streamed chat end to end with a real `ChatOpenAI` against an OpenAI-compatible test server, and the LangGraph JS SDK against the proxy.

Not verified: clicking through the UI in a browser, and real hosted LLM providers.

---

## 12. New front end on `refresh/v2-glazed-tiles` (2026-12-24)

Cut from `refresh/v2`, not merged. It replaces the front end described in 9.3, 9.7 and section 11's note on UI kits: there is one kit now, and the chat is rebuilt on it.

### What Waleed chose

1. The glazed tiles look, with a light and dark toggle and the star logo.
2. Colours spread, so that agents look different.
3. The chat built with shadcn/ui, with documents beside it.
4. People stay in the loop: every approval choice stays, and is easier to read.
5. Icons picked from ready-made ones, not generated at random.
6. The full front end built without further questions. The points below were settled during the build.

### Flow

- One menu: **Home**, **Hub** (Chats) and **Studio** (Agents, Teams, Skills, Tools, Models). On phones it is a bar at the bottom.
- The screens say Team, Tool and Model. The code, the API and the database keep orchestrator, MCP server and API key.
- An agent starts from a sentence. Its settings and **Try it** sit side by side, and it is published from the same page.
- The team canvas is the team's page. It replaces both the orchestrator form and the separate designer. Links follow from who is in the team, so nobody draws them. Changes to member agents are saved together with the team, and the page says how many agents changed.
- Addresses from `refresh/v2` still open the right page.

### Approvals

- Request: `[{"action_request": {"action", "args"}, "config": {allow_*}, "description", "agent"}]`. `agent` is new and names the agent that asks, which differs from the lead inside a team.
- Resume: a list with one decision as before, or `{interrupt id: [decision]}` when several requests wait at once.
- The decision is kept in the tool message's artifact (`decision`, and `args` for an edit), so the chat shows what a person decided and what really ran.
- Thread lists report what paused threads wait for. Home and the menu use it.

### Documents

- Standard agents get a `write_document` tool when `settings.documents` is on. It is on for new agents in the web app, and off for agents that existed before.
- Deep agents need no tool: the files they write are their documents.
- A team passes its agents' documents up to the chat.
- A document travels in the tool message's artifact, so it is saved with the conversation and isn't sent to the model again. Writing the same name again makes a version.
- Web pages run in a sandboxed frame with an origin of its own and no network. The page's own policy (`frame-src 'self'`) stops the frame from going to another site.
- Pictures in answers and documents show as links, because loading one could carry chat text to another site.

### Icons

- 40 presets in eight colours: 16 patterns and 24 symbols, listed in `icon_presets.json`.
- Agents have one from the start: the service picks the least used colour, and people can change it. The migration gives existing agents one. A team shows its members' tiles, or a preset if someone picks one.

### Removed

- The old chat, inbox, tables, dialogs, forms and second UI kit, and the packages only they used.
- Loading interface code from the service into the chat, and drawn links in the designer.

### Verified

- Service tests against PostgreSQL, including the four approval choices for an agent alone and for an agent inside an orchestrator, several requests at once, documents and icons.
- Browser checks of every page on a computer and a phone, in light and dark: click-throughs, contrast, names for controls, long and Arabic text, and the sealed frame.
- Both walkthroughs in the user guide, start to finish.

All of this ran in Chromium with a stand-in model.

### Not verified

- Real hosted models.
- Firefox and Safari.

---

## 13. Review fixes on `refresh/v2-review-fixes` (2026-12-25)

Cut from `refresh/v2-glazed-tiles`, not merged.

### What Waleed chose

1. Local tools: one setting, `ALLOW_LOCAL_TOOLS`, off by default and checked in code before any MCP server runs. No list of allowed commands.
2. No model key in the seed or the settings. A connection asks for its key again when its address or provider changes.
3. A sign-in secret is always there. If none is configured, the service makes its own.
4. A skill zip can be up to 5 MB.
5. The latest stable libraries in both parts.
6. The chat store and approvals as recommended by the review.
7. Rules for internal addresses and hardening of the environment are out of scope for now.

### How it works

- **Local tools**: the check is in `mcp_service.server_connection()`, which every use goes through. Saving one is refused too. `GET /mcp-servers/options` tells the web app what is allowed.
- **Sign-in secret**: `AUTH_SECRET` if set (at least 32 characters), else a random one made on the first start and kept in `~/.fustatai/auth_secret`, readable only by the service's user.
- **Skill imports**: 5 MB as a file, 10 MB of text unpacked, 200 KB for each file.
- **Chat store**: a pool of up to 10 connections, which reconnects by itself after the database restarts. A streaming answer holds none of the service's other connections.
- **One run at a time**: a run claims its conversation (`run_id`, `busy_until` on `runtime.thread`) and renews the claim while it works. Another request gets 409. An answer to an approval therefore counts once.
- **Edits reach running agents**: every edit raises `library_version` on the user in the same transaction, and built agents are kept per version. An agent never runs with settings from before the last edit, also with several workers.
- **Errors in a chat** arrive in the stream with their reason, and the conversation stays usable.
- **Upgrading from v1**: the data goes to a private account, `v1-owner`, not to the shared demo.

### Libraries held back

| Library | Used | Why |
|---|---|---|
| `mcp` | 1.x | `langchain-mcp-adapters` doesn't support 2.x yet |
| TypeScript | 6.0 | Next.js and typescript-eslint don't support 7 yet |
| ESLint | 9 | the plugins that Next.js uses don't support 10 yet |
| `@types/node` | 22 | matches Node.js 22 |

---

## 14. Remaining fixes on `refresh/v2-remaining-fixes` (2026-12-25)

Cut from `refresh/v2-review-fixes`, not merged.

### What Waleed chose

1. An agent that a team uses can't be deleted.
2. Agents in teams can have any name, Arabic included.
3. Two tools with the same name show an error that asks to change the name.
4. Model keys and tool secrets are encrypted in the database, and the browser never gets them.
5. Deleting or resetting demo chats deletes their messages too.
6. Signing out and changing a password end sessions.
7. FustatAI runs on a person's own computer and isn't meant for the internet, so fixes stay simple. The web app only answers on that computer. Rules for internal addresses stay out of scope.

### How it works

- **Deleting an agent**: refused with 409 and the names of the teams and deep agents that use it. The database refuses it too.
- **Names in teams**: model providers accept only English letters, digits, dashes and underscores in a tool's name. So an agent goes by the end of its id there (`ask_agent_9f2c41d07a3b`), and the lead's prompt lists the real name beside it. The web app shows the real name. Chats from before still show theirs.
- **Tools with the same name**: `tool_names.py` compares an agent's tools with each other and with the ones it has by itself. `tool_check.py` runs that when an agent is saved. It asks the tool servers for their names, waits up to 10 seconds, and skips one that doesn't answer. The same check runs when a chat starts. `tool_prefix` on a tool renames its actions.
- **Encryption**: `SECRETS_KEY`, or a random key made on the first start and kept in `~/.fustatai/secrets_key`. Model keys and the whole of a tool's settings are encrypted with it (Fernet, from the `cryptography` library), because a key can also sit in an address or an argument. With another key the app still starts, and marks what has to be entered again.
- **What the browser sees**: `key_state` for a model (`saved`, `none` or `lost`), and dots in place of a tool's secrets (`tool_secrets.py`). Dots sent back keep the saved value, but only while the address, the command and its arguments stay the same. Error messages cover addresses the same way.
- **Chats**: only the service picks a thread's id. Deleting a chat deletes its messages in the same transaction, also when an answer was still running. Leftovers are deleted at each start and after the seed.
- **Sessions**: a sign-in is a row in `auth.session`, and a token works while its row exists. Signing out deletes the row, a new password deletes the user's other rows, and `DEMO_ENABLED=false` ends the demo's sessions.
- **Local only**: `npm run dev` and `npm start` listen on `127.0.0.1`, as the service already did.

### Changed for API clients

- `secret_key_hint` is gone from `/api-keys`; use `key_state`.
- `config_json` in `/mcp-servers` shows dots in place of secrets.
- `POST /chat/threads` with an id that doesn't exist yet gets 400, and `if_not_exists` on a run is ignored.
- Tokens from before the upgrade stop working.

### Not verified

- Real hosted models.
- Firefox and Safari.

---

## 15. Setup scripts and debugging on `refresh/v2-setup-scripts` (2026-12-25)

Cut from `refresh/v2-remaining-fixes`, not merged.

### What Waleed chose

1. Two scripts in the root folder: one for a one-time setup, one that runs both parts. Mac and Linux only.
2. One debug setting in the root folder that starts the service, the web app and the browser together.

### How it works

- **`setup.sh`**: checks programs, installs from the two lock files, prepares the database, migrates, seeds. It stops at the first problem and can be run again.
- **`src/orchestrator/scripts/setup_database.py`**: asks for the PostgreSQL login or starts `postgres:16` in Docker, and creates the database. It writes `.env` only once a login works, and changes only its `DB_` lines. With `--check`, for `start.sh`, it asks nothing.
- **Samples**: `seed.py --first-time` does nothing when the seed ran before, or when the demo user owns anything.
- **`start.sh`** replaces `scripts/dev.sh`. Each part runs in its own process group, so Ctrl+C also stops the programs that uv and npm started. If one part stops by itself, the other is stopped too.
- **Database passwords** can hold any character: the addresses in `config.py` are built from their parts.
- **`.vscode/launch.json`**: the service runs in a child process because of its reload, so the debugger follows child processes. Chrome opens when the web app is ready.

### Not verified

- A real Mac, and PostgreSQL in a real Docker (tried with a stand-in).
- Pressing F5 in VS Code itself. A breakpoint in the service was reached through the same Python debugger.

---

## 16. Easier for developers, on `refresh/v2-developer-docs` (2026-12-25)

Cut from `refresh/v2-setup-scripts`, not merged.

### What Waleed chose

1. Developer documentation in `docs/developer`, with short recipes.
2. A practice model, so that FustatAI runs without a key.
3. The browser tests in the repo, with Playwright.
4. Automatic checks on GitHub for every pull request.
5. Files for contributors, and `AGENTS.md` for coding assistants.

### How it works

- **Practice model**: a provider of its own, `practice`. A few words in the message decide what it does, and every answer says that it isn't a real model.
- **Practice tool**: a small MCP server inside the service, at `/practice/mcp`. It sends and stores nothing.
- **Samples**: they run on the practice model, and the Note Taker has the practice tool, which asks first. The sample OpenAI connection is gone: giving the practice connection a real provider moves all the samples.
- **Browser tests**: 64 of them, in `src/web/tests`. They start their own service and web app, on other ports and with their own database.
- **Checks on GitHub**: on pull requests, on `main` and on `refresh/` branches.
- **Migrations**: `alembic revision --autogenerate` now compares the right schemas. Before, it wanted to make every table again and drop the chat tables. A test checks that no migration is missing.
- **Test database**: the service tests take the login from `.env`.

- **Reloading**: `run.py` watches only `src`. It watched every installed library too, which kept a processor busy.

### Not verified

- The checks on GitHub themselves: they hadn't started when this was written. Their commands were run by hand.
- Real hosted models.
- Firefox and Safari.

---

## 17. Logging in the service, on `refresh/v2-logging` (2026-12-25)

Cut from `refresh/v2-developer-docs`, not merged.

### What Waleed chose

1. Python's own `logging` module, so no new library.
2. Log files in `src/orchestrator/logs`, which Git ignores, except its `.gitkeep`.

### How it works

- **One setup file**, `core/logs.py`: the terminal and `logs/fustatai.log` get the same lines. 5 MB a file, and three old ones.
- **`LOG_LEVEL`** is for our own code. Libraries stay at warnings, because at `DEBUG` some write whole requests, chat text included.
- **One id for each request**, in every line it causes.
- **Tools and models** are logged by a LangChain callback, `helpers/run_log.py`, so teams and helpers are covered too.
- **Nothing private**: of an error the log has its type, status and place, not its message. Queries of `DB_ECHO` come without their values, also in error messages.

### Not verified

- Errors of real hosted models.
- The browser tests: no browser was at hand.
- A Mac.

---

## 18. A default user, on `refresh/v2-default-user` (2026-12-25)

Cut from `refresh/v2-logging`, not merged. It replaces the demo user of section 9 and point 4 of section 10.

### What Waleed chose

1. No **Continue as demo user** on the sign-in page.
2. The seed creates a default user: username `demo`, password `demo`, shown as FustatAI.

### How it works

- **A normal account**: `/auth/demo`, `DEMO_ENABLED` and `is_demo` are gone, with every exception they needed.
- **The seed** gives the user its password only while it has none. That covers a new copy and an older demo account, which keeps what it owns. A password that someone chose stays, also when the samples are reset.
- **Four characters**: sign-up and **Change password** still ask for eight. The seed is the only exception.

# Architecture

```mermaid
flowchart LR
  browser[Browser] --> web["Web app (Next.js)<br/>port 3000"]
  web -- "adds the session token" --> service["Service (FastAPI)<br/>port 8000"]
  sdk[LangGraph SDK client] --> service
  service --> db[(PostgreSQL)]
  service --> models[Model providers]
  service --> tools[MCP servers]
  service --> pages[Web pages for knowledge]
```

- The **browser** only talks to the web app. The session token sits in an httpOnly cookie, and `/api/proxy/*` adds it to each call to the service.
- The **service** is the only part that reads the database, calls models or runs tools.
- Other programs can call the service too: its chat API has the shape of the LangGraph API, with an agent's or team's id as the assistant id. [An example](../install/SETUP.md#7-calling-agents-from-code).
- Both parts answer only on your own computer. FustatAI isn't made for the internet.

## Three kinds of agents

All three are LangGraph graphs, built from database rows when a chat needs them.

| Kind | Built in `src/orchestrator/src/orchestrator/llm_agents/` | How it works |
|---|---|---|
| Agent | `sub_agent.py` | LangChain `create_agent`: a model that calls tools in a loop |
| Deep agent | `deep_agent.py` | `create_deep_agent`: also plans, keeps files and hands tasks to helpers. No shell and no disk |
| Team | `main_agent.py` | A lead whose tools are its agents, called `ask_agent_<end of the id>` |

`runtime_service.py` picks the builder and keeps the finished graph for the next message.

## Data

PostgreSQL holds everything. The models are in `src/orchestrator/src/models/`.

| Schema | Tables |
|---|---|
| `auth` | `user`, `session` (one row for each sign-in) |
| `config` | `api_key`, `mcp_server` |
| `agents` | `agent`, `orchestrator`, `skill`, `knowledge_base`, `knowledge_document`, `knowledge_chunk` (passages with their vectors), and the tables that link them |
| `runtime` | `thread`: a chat's owner, title and status |
| `public` | `version`, and LangGraph's `checkpoint*` tables, which hold the messages |

## Decisions that shape the code

**Everything belongs to one user.** Each table has an `owner_id`, and every query filters by it. Someone else's id gets a 404. There are no roles.

**An edit works from the next message on.** Each change raises `library_version` on the user, in the same transaction. A kept graph is only used while its version is still the current one, also when several copies of the service run. That's why a change to an agent, team, skill, tool, model or knowledge base has to call `library_changed()`. Documents don't: agents look them up at each search.

**Knowledge is searched in one place.** `find()` in `core/knowledge.py` is the only search, and it always stays inside one owner, one knowledge base and the current reading of each document. That matters twice: it keeps people apart, and it keeps vectors apart, because one column holds those of every embedding model and they have different sizes. LangChain's `PGVectorStore` does the work, on a table that Alembic makes, and only this file knows it.

**A document switches in one step.** Each time it is read, its passages get a new `reading_id`, and only the one named on the document counts. So a half-read file is never found, and a refresh that fails changes nothing. Reading runs in the background, one document at a time (`core/knowledge_reader.py`). A document that waits is a row, so a restart goes on where it stopped.

**Sources come from the search.** The passages travel in the tool message's `artifact`, which the model never sees. A team hands them up to the lead's message. A deep agent's helper can't, because the library keeps only its answer.

**People decide.** A tool in `supervised` mode is wrapped in `helpers/hitl.py`, which pauses the graph with `interrupt()` before the tool runs. The decision is kept in the tool message's `artifact`, so the chat can still show it later.

**One run at a time.** A run claims its chat (`run_id`, `busy_until` on `thread`) and renews the claim while it works. A second request gets a 409, so an approval counts once.

**Secrets stay in the service.** Model keys and tool settings are encrypted in the database (`core/encryption.py`). The API answers with "saved" or dots. A saved key only goes to the endpoint it was entered for: a new one needs the key again. Models saved without an endpoint use the provider's own, from `ENDPOINTS` in `llm_provider.py`, and never an address from the server's environment.

**Local tools are off.** A stdio MCP server runs a command on the computer, so `mcp_service.server_connection()` refuses it unless `ALLOW_LOCAL_TOOLS=true`. Every connection is made there.

**Skills are text.** They are copied into a read-only folder in memory when a graph is built. Nothing in a skill runs.

**An agent's web page is sealed off.** It opens in a frame with `sandbox="allow-scripts"` and no network, in `src/web/src/hub/chat/document-view.tsx`. Keep both.

**Agents go by an id inside a graph.** Providers accept only English letters, digits, dashes and underscores in a tool's name, and people name agents in any language. The web app shows the real name.

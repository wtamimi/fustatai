# Code map

## The service, `src/orchestrator`

```
run.py                  starts it on port 8000
scripts/                make the default user and the samples, prepare the database, set a password
migrations/versions/    database changes (Alembic)
tests/                  see testing.md
logs/                   what the service did, see debugging.md. Not in Git
src/
  main.py               the app: routers and what happens at start
  api/                  one router for each kind of thing: checks the request, answers with errors people can read
  schemas/              what requests and answers look like (Pydantic)
  crud/                 database reads and writes
  models/               tables (SQLAlchemy)
  core/                 settings, database, sign-in, encryption, the log, icons
  orchestrator/         running agents
    runtime_service.py  finds or builds the graph for an id
    llm_agents/         builders and prompts: agent, deep agent, team, draft writer, skill tester
    core/               models, MCP tools, skills, knowledge, documents, the chat store
    helpers/            approvals, what a run writes to the log, and turning messages into JSON
```

A request goes `api` → `crud` → `models`. `schemas` guard the way in and out.

## The web app, `src/web`

```
playwright.config.ts, tests/    browser tests
src/
  proxy.ts              sends signed-out visitors to /login
  app/                  pages and routes (Next.js App Router)
    (auth)/             login, signup
    (app)/              home, hub, studio: everything behind the sign-in
    api/session/        sign in and out: keeps the token in a cookie
    api/proxy/          passes calls on to the service, with the token
  hub/chat/             the chat: messages, steps, approvals, documents
  studio/               builders, the team canvas, and calls to the service in lib/api/
  shared/               what both use: ui/ (shadcn/ui), layout, brand, theme, data, the API client
```

`hub` and `studio` may use `shared`. The Studio also uses the Hub's chat, to try an agent beside its settings.

## I want to change…

| What | Start in |
|---|---|
| What an agent is told | `src/orchestrator/src/orchestrator/llm_agents/*_prompt.py` |
| How an agent, deep agent or team is built | `sub_agent.py`, `deep_agent.py`, `main_agent.py` in the same folder |
| Model providers | `src/orchestrator/src/orchestrator/core/llm_provider.py` |
| How long a silent model is waited for | `src/orchestrator/src/orchestrator/core/silence.py` |
| Approvals | service: `src/orchestrator/src/orchestrator/helpers/hitl.py`, web: `src/web/src/hub/chat/approval.tsx` |
| The chat API and streaming | `src/orchestrator/src/api/chat.py` |
| What the chat shows for a tool call | `describeStep` in `src/web/src/hub/chat/transcript.ts` |
| Documents beside the chat | service: `src/orchestrator/src/orchestrator/core/documents.py`, web: `src/web/src/hub/chat/document-view.tsx` |
| Skills | `src/orchestrator/src/orchestrator/core/skills_service.py`, `src/web/src/studio/skills/` |
| Knowledge: storing and searching | `src/orchestrator/src/orchestrator/core/knowledge.py` |
| Knowledge: reading files and web pages | `knowledge_files.py`, `knowledge_pages.py` and `knowledge_reader.py` in the same folder |
| Knowledge on screen | `src/web/src/studio/knowledge/`, and the sources in `src/web/src/hub/chat/sources.tsx` |
| Tool servers | `src/orchestrator/src/orchestrator/core/mcp_service.py`, `src/web/src/studio/tools/` |
| The team canvas | `src/web/src/studio/teams/` |
| The menu | `src/web/src/shared/layout/navigation.ts` |
| The top bar and its back button | `src/web/src/shared/layout/app-header.tsx` |
| The question before unsaved changes are lost | `src/web/src/shared/lib/use-leave-guard.ts` |
| Colors, light and dark | `src/web/src/app/globals.css` |
| Icons for agents | `src/web/src/shared/brand/icon-presets.json` and its copy, `src/orchestrator/src/core/icon_presets.json`. Keep the two the same |
| The default user and the samples | `src/orchestrator/scripts/seed.py` |
| The log | `src/orchestrator/src/core/logs.py`, and [how to write to it](debugging.md#the-log) |
| Settings | `src/orchestrator/src/core/config.py` and `src/orchestrator/.env.example` |
| `setup.sh` and the database login | `src/orchestrator/scripts/setup_database.py` |

`api-keys-2` in a file name is a leftover from the first version. It is about models.

# Recipes

Commands for the service run in `src/orchestrator`, those for the web app in `src/web`.

## Add a model provider

1. `uv add langchain-<provider>` in the service.
2. In `src/orchestrator/core/llm_provider.py`, add the name to `PROVIDER_ALIASES` its own address to `ENDPOINTS`, and a branch to `get_llm` that returns its chat model. If the library adds a version path such as `/v1` to the address itself, leave it out there and add it to `VERSION_PATHS`. Import the library inside the branch and wrap its class in `ends_when_silent`, as the others do.
3. Add the name to `SUPPORTED_PROVIDERS` in `src/schemas/api_key.py`. If it needs no key, also add it to `KEYLESS` in `llm_provider.py` and to `needs_key` in `src/schemas/api_key.py`.
4. In the web app, add it to `PROVIDERS` in `src/studio/lib/validations/models.ts`, with the same address and a few of its latest models as suggestions. If it needs no key, also to `needsNoKey`.
5. Add it to the list in `test_the_servers_own_keys_are_never_used` in `tests/test_model_keys.py`, and the path it calls to `tests/test_model_endpoints.py`.

If it has embedding models too, add it to `EMBEDDERS` and a branch to `get_embeddings` in the same file, and `embeddings` to its entry in `models.ts`.

Models change often: refresh the suggestions in `PROVIDERS` from each provider's own list now and then.

A server that speaks OpenAI's API needs no code: choose **OpenAI** and change the endpoint.

## Add a page

1. Make `src/app/(app)/<address>/page.tsx` in the web app. Everything in `(app)` has the menu and needs a sign-in.
2. Start with `<Page>` and `<PageIntro>` from `src/shared/ui/page.tsx`. `src/app/(app)/studio/skills/page.tsx` is a short example with a list, an empty state and a delete question.
3. Add it to `NAVIGATION` in `src/shared/layout/navigation.ts`.
4. Use the color tokens (`bg-card`, `text-muted-foreground`), never fixed colors, so light and dark both work.
5. Add a `visit()` for it in `tests/look.spec.ts`. That checks contrast, names of controls and width, in light and dark, on a computer and a phone.

## Add a table with its API

Skills are the example to copy: they have each of these files.

1. **Model**: `src/models/<thing>.py`. Extend `OwnedModel`, which brings the id, the owner and the dates. Name a schema in `__table_args__`. Import the model in `src/models/orm_import.py`.
2. **Migration**: `uv run alembic revision --autogenerate -m "what changes"`. Read the new file in `migrations/versions/`, then `uv run alembic upgrade head`.
3. **Schemas**: `src/schemas/<thing>.py`, for what comes in and what goes out.
4. **Database calls**: `src/crud/<thing>.py`. Filter every query by `owner_id`. If agents use the thing, call `library_changed()` before each commit that changes or deletes one.
5. **Routes**: `src/api/<thing>.py`, with `CurrentUser` on each. Add the router in `src/main.py`.
6. **Tests**: add your thing to `tests/test_ownership.py`, so that nobody can read someone else's.
7. **Web app**: a type in `src/studio/lib/types/` and the calls in `src/studio/lib/api/`.

To go back one migration: `uv run alembic downgrade -1`.

## Add a tool server

Any [MCP](https://modelcontextprotocol.io) server at a web address works: connect it under **Tools**. To write one, copy `src/api/practice_tool.py`. It is a whole server in about 30 lines.

A server that a command starts (stdio) needs `ALLOW_LOCAL_TOOLS=true` in `src/orchestrator/.env`. Then everyone who can sign in could run programs on your computer, so read the [setup guide](../install/SETUP.md#32-configure) first.

## Give every agent a new built-in tool

`write_document` in `src/orchestrator/core/documents.py` is the example.

1. Write it with LangChain's `@tool`. The description is what the model goes by, so say when to use it.
2. Add it in `src/orchestrator/llm_agents/sub_agent.py`.
3. Add its name to `built_in_tools` in `src/orchestrator/core/tool_names.py`, so that a tool server can't have an action with the same name.
4. Say how the chat shows it, in `describeStep` in the web app's `src/hub/chat/transcript.ts`.

## Read another kind of file into knowledge bases

1. In `src/orchestrator/core/knowledge_files.py`, add the ending to `KINDS` and a function that returns the text as `(page, text)` pairs. Raise `CantRead` with a sentence for people when it can't.
2. Add the kind to `Kind` in `src/schemas/knowledge.py`.
3. In the web app, add the ending to `FILE_TYPES` in `src/studio/knowledge/add-documents.tsx`, and the kind to `src/studio/lib/types/knowledge.ts` and `Source` in `src/hub/chat/transcript.ts`.
4. Add a file to `tests/test_knowledge.py`, and a damaged one.

## Add a setting

1. A field in `Settings`, in `src/core/config.py`.
2. A line in `.env.example` that says what it does.
3. A line in the [setup guide](../install/SETUP.md#32-configure), if people should know it.

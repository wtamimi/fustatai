# How a message travels

What happens when someone writes "Invite Sara" to an agent whose tool asks first. Paths starting with `web/` are in `src/web/src/`, the others in `src/orchestrator/src/`.

## Out

1. `web/hub/chat/composer.tsx` hands the text to `chat.tsx`, which calls `stream.submit()`. The stream comes from the LangGraph SDK's `useStream`, set up in `web/hub/chat/stream.tsx`.
2. The SDK makes a thread if there is none (`POST /chat/threads`), then starts a run: `POST /chat/threads/{id}/runs/stream`. Both go to `/api/proxy`.
3. `web/app/api/proxy/[...path]/route.ts` adds the token and passes the call on.
4. `stream_run` in `api/chat.py` checks that the chat and the agent belong to the user, then claims the chat for this run.
5. `get_agent` in `orchestrator/runtime_service.py` returns the graph. If there is none for the current library version, it builds one: `get_llm_for` makes the model, `get_mcp_servers_tools` connects to the tools, and skills and documents are added.

## Back

6. `graph.astream()` runs, and each step goes to the browser as a server-sent event. `values` is the whole state after a step. `messages` is the answer, piece by piece. Only the agent you chat with streams its words; a team member's answer arrives as a tool result.
7. LangGraph saves the state in PostgreSQL after each step, through `orchestrator/core/checkpointer.py`.
8. `buildBlocks` in `web/hub/chat/transcript.ts` turns the messages into what the chat shows: your messages, answers and steps. It has no React in it, so it's a good place to start reading.

## The approval

9. The model calls the tool. `helpers/hitl.py` has wrapped it, so instead of running it calls `interrupt()` with the request. The run ends, and the thread's status becomes `interrupted`.
10. `web/hub/chat/approval.tsx` shows the request. Home and the menu find it too, by searching for threads with that status.
11. The answer starts a new run with a command instead of a message: `{"resume": [{"type": "accept", "args": null}]}`. The other types are `edit`, `response` and `ignore`. When several requests wait, `resume` holds one entry for each interrupt id.
12. The graph goes on inside `hitl.py`, right after `interrupt()`. The tool runs or doesn't, and the decision is kept with the result.

In a team, steps 9 to 12 happen inside the member agent's graph. The request carries the name of the agent that asks.

## Good to know

- Closing the page stops the run. What was saved after the last finished step stays.
- Opening an old chat builds the graph without connecting to its tools (`for_reading`), so it works while a tool server is down.
- An error during a run arrives as an `error` event with its reason, and the chat can go on.

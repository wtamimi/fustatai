# FustatAI web app

Hub and Studio in one Next.js 16 app.

```
src/
  app/
    (auth)/login, (auth)/signup     public pages
    (app)/home                      ask an agent, requests that wait, recent chats
    (app)/hub, (app)/hub/c/[id]     every chat, and one chat
    (app)/studio/...                agents, teams, skills, tools and models
    api/session/[action]            sign in, sign up, demo, sign out (keeps the token in an httpOnly cookie)
    api/proxy/[...path]             forwards API calls to the orchestration service with the token
  proxy.ts                          sends signed-out visitors to /login
  hub/chat/                         the chat: messages, steps, approvals, plan and documents
  studio/                           builders, the team canvas, and the data they read and save
  shared/
    ui/                             the shadcn/ui kit, including its chat pieces
    brand/                          logo, tiles and the preset icons
    layout/, theme/, auth/, api/    menu, light and dark, session, API client
```

- **Colours** are tokens in `app/globals.css`, with one set for light and one for dark.
- **Preset icons** live in `shared/brand/icon-presets.json`. The service checks against its own copy, `src/orchestrator/src/core/icon_presets.json`: keep the two the same.
- **Pages that agents write** run in a frame with `sandbox="allow-scripts"` and a policy that blocks the network, so they can't read the app or the session. Keep both when you change `hub/chat/document-view.tsx`.

## Run

```bash
cp .env.example .env.local   # ORCHESTRATOR_API_URL=http://127.0.0.1:8000/api/v1
npm install
npm run dev                  # http://localhost:3000
```

It only answers on this computer. `npm run dev -- -H 0.0.0.0` opens it to your network, see [who can open it](../../docs/install/SETUP.md#41-who-can-open-it).

`npm run build`, `npm run typecheck` and `npm run lint` check the app, and `npm run test:browser` [tests it in a browser](../../docs/developer/testing.md#browser-tests).

See the [setup guide](../../docs/install/SETUP.md) for the whole stack, and the [developer guide](../../docs/developer/README.md) for how the code works.

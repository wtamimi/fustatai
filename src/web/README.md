# FustatAI web app

Agent Hub and Agent Studio in one Next.js 16 app.

```
src/
  app/
    (auth)/login, (auth)/signup     public pages
    (app)/hub/...                   Agent Hub: app gallery and chat
    (app)/studio/...                Agent Studio: builders, test chat, skills, designer
    api/session/[action]            sign in, sign up, demo, sign out (sets an httpOnly cookie)
    api/proxy/[...path]             forwards API calls to the orchestration service with the token
  proxy.ts                          sends signed-out visitors to /login
  hub/                              chat, threads, agent inbox (from the original Agent Hub)
  studio/                           Studio components, hooks and API helpers
  shared/                           UI kit, API client, session, brand tiles, theme toggle and the app menu
```

## Run

```bash
cp .env.example .env.local   # ORCHESTRATOR_API_URL=http://127.0.0.1:8000/api/v1
npm install
npm run dev                  # http://localhost:3000
```

`npm run build`, `npm run typecheck` and `npm run lint` check the app. See [the setup guide](../../docs/install/SETUP.md) for the whole stack.

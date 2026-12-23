# Getting started

## Sign in

Open FustatAI in your browser (for a local install, http://localhost:3000). You have three ways in:

1. **Sign in** with your username and password.
2. **Continue as demo user** to look around without an account.
3. **Create one** to make your own account.

![The sign-in page](images/01-sign-in.png)

### The demo account

The demo account is shared: anyone who continues as the demo user sees and can change the same agents. It comes with a few sample agents, such as an Office Manager orchestrator, a Note Taker agent and a Research Analyst deep agent. Use it to explore, and use your own account for real work.

![The Agent Hub in the demo account, with its sample agents](images/03b-hub-demo.png)

> [!TIP]
> The demo agents' sample OpenAI connection only works if whoever installed FustatAI added an OpenAI key for it. If the demo agents don't answer, add your own LLM connection in your own account.

### Create your own account

1. On the sign-in page, choose **Create one**.
2. Pick a username and a password.
3. Choose **Create account**. You land in the Agent Hub, signed in.

![Creating an account](images/02-sign-up.png)

Your new account starts empty, so the Hub has no agents yet.

![The Agent Hub in a new account](images/03-hub-empty.png)

## Hub and Studio

The top bar switches between the two areas of the app, and shows who you're signed in as and a **Sign out** button.

**Agent Hub** is for using agents:

- Pick a published agent or orchestrator to start a conversation.
- Reopen past conversations from the chat history.
- Approve or edit tool calls when an agent uses a supervised MCP server.
- Open a deep agent's workspace to follow its plan and read the files it wrote.

**Agent Studio** is for building them. Its home page lists the steps in the order you usually take them:

![Agent Studio home](images/04-studio-home.png)

1. **LLM connections**: the models agents run on.
2. **MCP servers**: tools agents can call.
3. **Skills**: reusable instructions agents read when they need them.
4. **Agents**: standard agents and deep agents.
5. **Orchestrators**: an orchestrator hands work to a team of agents.
6. **Hub**: published agents appear there.

Every agent and orchestrator is also an API: any LangGraph SDK client can call it with its id and your sign-in token. The [setup guide](../install/SETUP.md#7-calling-agents-from-code) shows how.

Next: [connect a model](02-llm-connections.md).

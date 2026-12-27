# Tools and approvals

Tools are what agents can reach outside the chat: web pages, search, a database, files and much more. FustatAI connects to any MCP (Model Context Protocol) server, and you give each agent the ones it should use.

## Connect a tool

1. Go to **Tools** and choose **Connect a tool**.
2. **Name** and **Description**: agents see the description, so say what the tool is for.
3. **Before it runs**: **Asks you first** pauses before every use and waits for your answer in the chat. **Runs on its own** lets agents use it freely.
4. **Where it runs**:
   - **At a web address**: the server already runs somewhere. Give its address, and headers such as `Authorization` if it needs them.
   - **Beside the service**: FustatAI starts it with a command on the machine where the orchestration service runs. Give the command, its arguments (one on each line) and any environment variables, such as an API key. This choice is turned off unless whoever installed FustatAI allows it.
5. **Prefix**: leave it empty, unless two of an agent's tools have an action with the same name. See [Two actions with the same name](#two-actions-with-the-same-name).
6. Choose **Connect**.

Header values and environment values are stored encrypted and never shown again. When you edit the tool, their fields say **Saved**: leave them empty to keep them. Keys inside an address or an argument show as dots. If you change the address, the command or its arguments, enter them again, because a saved key only goes where it was meant to go.

> [!NOTE]
> A tool that runs beside the service can run programs on that machine, so new installations have it turned off. Whoever runs FustatAI can allow it with `ALLOW_LOCAL_TOOLS=true` ([setup guide](../install/SETUP.md)). A saved tool that isn't allowed shows **Turned off** on its card, and agents that use it say so in the chat. Tools at a web address always work.

This example connects the [Fetch](https://github.com/modelcontextprotocol/servers/tree/main/src/fetch) reference server, which reads web pages. The command is `uvx`, with `mcp-server-fetch` as its only argument.

![Connecting the Fetch server so that it asks first](images/30-connect-tool.png)

A tool that runs beside the service needs its program (`uvx`, `npx` and so on) installed on that machine, and local tools allowed.

## See what it can do

Open the three dots on a tool's card and choose **See what it can do**. FustatAI connects to it and lists its actions. If it can't, the error shows here, so this is the quickest way to check a connection.

![What the Fetch server can do](images/31-tool-actions.png)

The card shows whether the tool asks first or runs on its own. A tool that an agent still uses can't be deleted.

![The Tools page](images/32-tools.png)

## Two actions with the same name

An agent calls each action by its name, so two of its tools can't both have, say, `read_file`. Deep agents and agents with skills already have some of their own, such as `read_file` and `write_file`. FustatAI checks this when you save an agent and says which tool to change.

![An agent whose tools have an action with the same name](images/34-same-name.png)

Open that tool and give it a **Prefix**, such as `archive`. Its actions are then called `archive_read_file` and so on, for every agent that uses it.

![Giving a tool a prefix](images/35-prefix.png)

## You decide

When an agent wants to use a tool that asks first, the chat pauses and shows exactly what it wants to send. **Nothing runs until you answer.**

![An agent asks before it reads a page](images/w1-08-approval.png)

- **Allow** runs it as it is.
- **Edit request** lets you change what is sent, for example another address, then **Run edited request**.
- **Reply instead** sends the agent a message and doesn't run the tool, for example "Use the official statistics site instead".
- **Skip** goes on without the tool and tells the agent you declined.

![Changing a request before it runs](images/33-edit-request.png)

A few things to know:

- **Several at once**: an agent can ask for more than one thing at a time. Each has its own card. The work goes on once you have answered all of them.
- **Teams and helpers**: when an agent inside a team asks, the card names it, as in "Can RFP Analyst use fetch?".
- **You can leave.** The request waits. It shows under **Waiting for you** on Home, and as a number beside **Chats**.
- **What you decided stays in the chat**, on the line of that step. After an edit, open the line to see both what the agent asked for and what ran.

Let tools ask first when they cost money, change data or reach outside sites, at least until you trust the agent with them.

# MCP servers and approvals

MCP (Model Context Protocol) servers give agents tools: reading web pages, searching, querying a database, working with files and much more. FustatAI connects to any MCP server; you attach servers to the agents that should use them.

## Add an MCP server

1. Go to **Studio → MCP Servers** and choose **New MCP Server**.
2. **Name** and **Description**: agents see the description, so say what the tools are for.
3. **Transport**:
   - **Stdio**: FustatAI starts the server as a program on the machine where the orchestration service runs. The configuration needs `command` and `args`, and can have `env` for environment variables such as an API key.
   - **Streamable HTTP** or **SSE**: the server already runs somewhere. The configuration needs `url`, and can have `headers`.
4. **Mode**: **Autonomous** lets agents call the tools freely. **Supervised** pauses before every tool call and asks you to approve it in the Hub.
5. **Configuration JSON**, for example the [Fetch](https://github.com/modelcontextprotocol/servers/tree/main/src/fetch) reference server, which reads web pages:

   ```json
   {
     "command": "uvx",
     "args": ["mcp-server-fetch"]
   }
   ```

   A remote server looks like this:

   ```json
   {
     "url": "https://mcp.example.com/mcp",
     "headers": { "Authorization": "Bearer <your token>" }
   }
   ```

6. Choose **Create**.

![Adding the Fetch server in supervised mode](images/md-01-mcp-form.png)

Stdio servers run on the server machine, so the program (`uvx`, `npx` and so on) must be installed there.

## Check the tools

Choose the tools button (the wrench) next to a server to start it and list its tools. If the server can't start, the error shows here. This is the quickest way to check a configuration.

![The tools of the Fetch server](images/md-02-mcp-tools.png)

## Approve tool calls

When an agent calls a tool on a supervised server, the conversation pauses and the Hub shows the call:

- **Accept** runs the call as it is.
- Change the arguments in the **Edit/Accept** box first to run it with your changes, for example a different URL.
- **Respond to assistant** sends the agent a message instead of running the tool, for example "Use the official statistics site instead".
- **Ignore** skips the call and tells the agent you declined it. **Terminate** stops here without running the call.

![Approving a fetch call](images/md-11-hub-approval.png)

Use supervised mode for tools that cost money, change data or reach outside sites, at least until you trust the agent with them.

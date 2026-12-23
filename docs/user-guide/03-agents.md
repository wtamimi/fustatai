# Agents

An agent is a model with a job description, and optionally tools (MCP servers), skills and, for deep agents, sub-agents. You build agents in **Studio → Agents**.

## Standard agent or deep agent

| | Standard agent | Deep agent |
|---|---|---|
| Good for | One focused job: answer, extract, draft, call a few tools | Long, multi-step work such as research or analysis |
| Plans its work | No | Yes, with a todo list you can follow in the Hub |
| Files | No | Yes, virtual files kept with the conversation (no disk) |
| Sub-agents | No | Yes: standard agents you pick, plus a built-in general-purpose helper |
| Tools and skills | Yes | Yes |
| Can run code or a shell | No | No |

Deep agents are built with LangChain's [deepagents](https://github.com/langchain-ai/deepagents) library. Their files live inside the conversation, so nothing is written to the server's disk.

## Create an agent

1. Go to **Studio → Agents** and choose **New Agent**.
2. Either describe the agent and choose **AI generate** (see below), or choose **Fill in the form myself**.

![The New Agent dialog](images/ag-01-new-agent-dialog.png)

3. Fill in the form:
   - **Name**: short and descriptive. The name is also how an orchestrator or a deep agent refers to it.
   - **LLM connection**: the model it runs on.
   - **Agent type**: Standard or Deep agent.
   - **Description**: one sentence on what it does. Orchestrators and deep agents read this to decide when to hand it work, so make it specific.
   - **Role**, **Task** and **Instructions**: the agent's prompt (see the next section).
   - **Publish AI Agent**: tick it to show the agent in the Hub. **App Type** picks the Hub group it appears under.
   - **MCP servers**, **Skills** and, for deep agents, **Sub-agents**: tick the ones it may use.
4. Choose **Create Agent**.

### How the form becomes the prompt

FustatAI writes the agent's system prompt from the form like this:

```text
You are <Name>. You act in a professional and concise manner.

Your role is <Role>.

Your task is <Task>

Always follow these Instructions:
<Instructions>
```

It then lists the MCP servers the agent can use, and for deep agents adds guidance on planning, files and sub-agents. So:

- Write **Role** as a description that follows "Your role is", for example `a bid analyst who reads RFPs and tender documents for a technology consulting firm`. Don't start it with "You are".
- Write **Task** so it follows "Your task is", for example `to turn the RFP text you are given into a structured requirements brief the proposal team can act on.`
- Put the real work in **Instructions**: numbered steps, when to use which tool or skill, what never to do, and the exact output format. A prompt such as "You are a helpful assistant" gives the model nothing to work with. The two walkthroughs have complete examples to copy.

Good instructions usually cover:

1. **The process**: the steps in order, including what to check before starting.
2. **Tools and skills**: which to use for what ("read the market-sizing skill before you estimate market size").
3. **Rules**: what never to do ("never invent figures", "don't guess at pricing").
4. **Output**: headings, tables and length.

## AI generate

Describe what you want in a sentence or two, pick an LLM connection and choose **AI generate**. FustatAI asks the model for a complete draft and opens it in the form. Nothing is saved until you review it and choose **Create Agent**.

![An AI-written draft, ready to review](images/ag-02-ai-draft.png)

## Test an agent

Open the agent and choose the **Test** tab. It's the same chat as the Hub, so you can try the agent before you publish it.

![Testing the RFP Analyst in the Test tab](images/mo-04-rfp-analyst-test.png)

## Publish to the Hub

Tick **Publish AI Agent** and save. The agent then appears in the Agent Hub, under its App Type. You can also open it from its page with **Run in Hub**.

![The agents list](images/mo-05-agents-list.png)

Walkthroughs: [a market research deep agent](walkthrough-1-market-research-deep-agent.md), [a proposal team with an orchestrator](walkthrough-2-proposal-team-orchestrator.md).

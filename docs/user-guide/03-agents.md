# Agents

An agent is a model with a job description, and optionally skills, tools, knowledge and, for deep agents, other agents to hand tasks to.

## Agent, deep agent or team

| | Agent | Deep agent | [Team](06-teams.md) |
|---|---|---|---|
| Good for | One focused job: answer, extract, draft, use a few tools | Long work with many steps, such as research | Work that splits into roles, each with its own expert |
| Plans its work | No | Yes, with a plan you can follow | The lead follows the order you give it |
| Writes documents | Yes, if you leave **Documents** on | Yes, as its own files | Yes, through its agents |
| Hands work to others | No | Yes, to agents you pick and a general helper | Yes, to its agents |
| Skills, tools and knowledge | Yes | Yes | Skills on the lead, all of them on its agents |
| Can run code or a shell | No | No | No |

Deep agents are built with LangChain's [deepagents](https://github.com/langchain-ai/deepagents) library. Their files live inside the conversation, so nothing is written to the server's disk.

## Describe one and get a draft

1. Choose **New agent** on Home or on the Agents page.
2. Say what the agent should do, what it may use and what you want back. The more specific you are, the better the draft. **Need an idea?** fills the box with an example.
3. Pick the model that writes the draft, and choose **Write a draft**.

![A description and the draft AI wrote from it](images/10-describe.png)

The draft appears beside your description, with a name, a role, a task, instructions and the skills, tools and knowledge it would use. It isn't saved yet:

- **Draft again** writes a new one, for example after you change the description.
- **Change something** opens it in the builder, still unsaved.
- **Open and try it** saves it and opens the builder, ready to chat.

To skip the draft, choose **Agent**, **Deep agent** or **Team** under **Or start from a blank one**.

## The builder

An agent's settings are on the left, and a chat with it is on the right.

![An agent's settings, with a chat beside them](images/12-builder.png)

- **Name** and **Description**: shown on its card. A team's lead or a deep agent also reads the description to decide what to hand over, so make it specific.
- **Your role is…** and **Your task is…**: who it is and what it has to do. Each completes a sentence.
- **How it works**: the steps, limits and style it follows every time. Markdown works.
- **What it can use**: skills, tools, [knowledge](08-knowledge.md) and, for a deep agent, other agents. **Add** opens the list to tick from.
- **Documents**: lets the agent write reports, tables and web pages that [open beside the chat](07-chats.md#documents). Turn it off if the model can't use tools.
- **Model** and **Kind of agent**: what it runs on, and whether it works in one go or plans long work.
- **Use it from code**: the id to call this agent through the API. The [setup guide](../install/SETUP.md#7-calling-agents-from-code) shows how.

![Skills, tools and helpers to tick](images/w1-04-add.png)

### Pick an icon

Every agent has a tile, so you can tell them apart at a glance. A new agent gets one in a color your other agents use least. To choose your own, select the tile beside its name and pick a **pattern** or a **symbol**, then save. The same tile shows on Home, in chats and in teams.

![The icons to choose from](images/11-icons.png)

### How the settings become the prompt

FustatAI writes the agent's system prompt like this:

```text
You are <Name>. You act in a professional and concise manner.

Your role is <role>.

Your task is <task>.

Always follow these Instructions:
<How it works>
```

It then lists the tools the agent can use, and for deep agents adds guidance on planning, files and helpers. So:

- Write the **role** as a description that follows "Your role is", for example `a bid analyst who reads RFPs and tender documents for a technology consulting firm`. Don't start it with "You are".
- Write the **task** so that it follows "Your task is", for example `to turn the RFP text you are given into a structured requirements brief the proposal team can act on`.
- Put the real work in **How it works**. A prompt such as "You are a helpful assistant" gives the model nothing to work with. The two walkthroughs have complete examples to copy.

Good instructions usually cover:

1. **The process**: the steps in order, including what to check before starting.
2. **Tools and skills**: which to use for what ("read the market-sizing skill before you estimate market size").
3. **Rules**: what never to do ("never invent figures", "don't guess at pricing").
4. **Output**: headings, tables, length, and whether it belongs in a document.

## Try it

The chat on the right runs the **saved** version, so save before you try a change. It works like any other chat: tools that ask first still ask, and documents open over the page. **Start over** begins a new conversation. On a phone, switch between **Settings** and **Try it** at the top.

Need more room? Drag the edge between the settings and the chat. A double-click on it goes back to the first width. The button at the top right of the chat hides it, and **Try it** at the right edge of the page brings it back, with your conversation still there. FustatAI remembers the width, and whether you hid it, in this browser. Skills work the same way.

## Publish it

Choose **Publish** and pick a category. The agent then shows up on Home and in Chats. Anything you changed is saved with it.

![Publishing an agent](images/13-publish.png)

Once it is published, the same button changes its category, opens it in the Hub or unpublishes it.

## Your agents

![The Agents page](images/14-agents.png)

Each card says whether the agent is **Published**. Select a card to open the agent. The three dots on it open a menu to edit, chat or delete. An agent that a team or a deep agent still uses can't be deleted. FustatAI names the ones that use it, so you can take it off there first.

Prefer a list? The two buttons beside **New agent** switch between tiles and a list. **Teams**, **Skills**, **Knowledge**, **Tools** and **Models** have them too, and each page remembers your choice in this browser.

![The same agents as a list](images/15-agents-list.png)

Walkthroughs: [a market research deep agent](walkthrough-1-market-research-deep-agent.md), [a proposal team](walkthrough-2-proposal-team.md).

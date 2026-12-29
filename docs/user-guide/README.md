# FustatAI user guide

This guide shows you how to use FustatAI to build AI agents, try them, and chat with them. It is written for people who use the app. If you are installing FustatAI, start with the [setup guide](../install/SETUP.md).

![Home, with a request that waits for an answer, recent chats and your agents](images/04-home.png)

## What FustatAI is

FustatAI is one web app with one menu:

- **Home**: ask an agent something, answer requests that wait for you, and go back to recent chats.
- **Hub**: **Chats** holds every conversation, and starts new ones.
- **Studio**: where you build things: **Agents**, **Teams**, **Skills**, **Knowledge**, **Tools** and **Models**.

Everything you create belongs to your account. Nobody else sees it.

### The words the app uses

| In the app | What it is |
|---|---|
| Agent | A model with a role, a task and instructions |
| Deep agent | An agent that plans long work, keeps files and hands tasks to other agents |
| Team | An orchestrator: a lead that hands work to its agents |
| Skill | Instructions an agent reads only when a task needs them |
| Knowledge base | Documents and web pages that agents can search |
| Tool | An MCP server: what agents can reach outside the chat |
| Model | One provider and one model, with your key |

## Guide pages

1. [Getting started](01-getting-started.md): sign in, the default user, finding your way around, light and dark, phones.
2. [Models](02-models.md): connect the model your agents run on.
3. [Agents](03-agents.md): describe one and get a draft, change its settings, pick its icon, try it and publish it.
4. [Skills](04-skills.md): reusable instructions in the Agent Skills format.
5. [Tools and approvals](05-tools.md): give agents tools, and decide on each use before it runs.
6. [Teams](06-teams.md): put agents together on a canvas.
7. [Chats and documents](07-chats.md): the chat, documents beside it, plans and earlier versions.
8. [Knowledge](08-knowledge.md): documents and web pages that agents search, with sources in the chat.

## Walkthroughs

Two step-by-step examples that build something useful from an empty account:

- [Walkthrough 1: a market research deep agent](walkthrough-1-market-research-deep-agent.md). It plans its work, reads web pages with your approval, uses a market-sizing skill, hands competitor research to another agent and writes a market brief.
- [Walkthrough 2: a proposal team](walkthrough-2-proposal-team.md). An RFP Analyst and a Proposal Writer, led by a Proposal Lead, put together on the team canvas.

Curious how it works inside? [Learn agents with FustatAI](../learn.md) goes from using an idea to reading its code.

## Before you start

- You need a running FustatAI, and an account on it. A new copy comes with [one](01-getting-started.md#the-default-user).
- You need a key for a model provider, such as OpenAI, Anthropic, Google Gemini or Groq, or a local Ollama server. To look around first, the [practice model](02-models.md#the-practice-model) needs neither.

> [!NOTE]
> **About the screenshots.** They were taken on a local copy of FustatAI connected to a stand-in model, not a real provider, so no paid API was called and no real key appears. Every model answer you see in them is sample text that shows the shape of a real answer, and figures appear as placeholders such as "SAR X". With a real provider key, your agents write real answers. Some were taken before **Change password** or **Knowledge** was added to the menu, or before the Studio got its list view and the button that hides the chat.

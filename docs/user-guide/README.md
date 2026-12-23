# FustatAI user guide

This guide shows you how to use FustatAI to build AI agents, test them, and chat with them. It is written for people who use the app. If you are installing FustatAI, start with the [setup guide](../install/SETUP.md).

## What FustatAI is

FustatAI is one web app with two areas, which you switch between in the top bar:

- **Agent Hub**: where you chat with published agents, approve tool calls, and read a deep agent's plan and files.
- **Agent Studio**: where you build things: LLM connections, MCP servers, skills, agents and orchestrators.

Everything you create belongs to your account. Nobody else sees it, except in the shared demo account.

## Guide pages

1. [Getting started](01-getting-started.md): sign in, the demo account, creating an account, finding your way around.
2. [LLM connections](02-llm-connections.md): connect the model your agents run on.
3. [Agents](03-agents.md): standard and deep agents, how each field becomes the agent's prompt, AI generate, testing and publishing.
4. [Skills](04-skills.md): reusable instructions in the Agent Skills format.
5. [MCP servers and approvals](05-mcp-servers.md): give agents tools, and approve tool calls before they run.
6. [Orchestrators and the designer](06-orchestrators.md): combine agents into a team.

## Walkthroughs

Two step-by-step examples that build something useful from an empty account:

- [Walkthrough 1: a market research deep agent](walkthrough-1-market-research-deep-agent.md). A deep agent that plans its work, reads web pages, uses a market-sizing skill, hands competitor research to a sub-agent and writes a market brief to a file.
- [Walkthrough 2: a proposal team with an orchestrator](walkthrough-2-proposal-team-orchestrator.md). Two agents, an RFP Analyst and a Proposal Writer, combined by a Proposal Lead orchestrator that you wire up in the drag-and-drop designer.

## Before you start

- You need an account on a running FustatAI, or the shared demo account.
- You need a key for a model provider, such as OpenAI, Anthropic, Google Gemini or Groq, or a local Ollama server. Agents can't answer without one.

> [!NOTE]
> **About the screenshots.** The screenshots were taken on a local copy of FustatAI connected to a stand-in model, not a real provider, so no paid API was called and no real key appears. Every model answer you see in them is sample text that shows the shape of a real answer (it is marked "Sample text from the stand-in model"). Figures appear as placeholders such as "SAR X". With a real provider key, your agents write real answers.

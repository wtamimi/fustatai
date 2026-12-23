# Orchestrators and the designer

An orchestrator is a coordinator agent with a team. It reads the user's request, hands parts of it to its agents and combines their answers into one reply. Each agent in the team is a tool for the orchestrator: it receives one complete task, does it and returns its answer. Agents don't see the conversation, so the orchestrator must put everything they need into the task.

Use an orchestrator when a job splits into roles that each need their own prompt, tools or model, such as an analyst and a writer.

## Create an orchestrator

1. Go to **Studio → Orchestrators** and choose **New Orchestrator**.
2. **Name**: the orchestrator's name, shown in the Hub.
3. **Description**: the orchestrator's goal. FustatAI writes it into the prompt as "Your goal is ...", so phrase it that way, for example `to turn an RFP into a first-draft proposal by coordinating the RFP Analyst and the Proposal Writer`.
4. **Instructions**: how to coordinate: which agent to call first, what to check between steps, what to put in each task and how to format the final reply.
5. **LLM connection**, **Publish to the Hub** and **App Type**.
6. Choose **Create Orchestrator**.

![The orchestrator form](images/mo-06-orch-form.png)

FustatAI adds the list of agents to the orchestrator's prompt, using each agent's name and description, and tells it to say which agents it used and not to invent anything an agent didn't return.

## Add agents

There are two ways, and they stay in step:

- The **Agents** tab on the orchestrator's page: add agents from the list on the right, remove them on the left.
- The **designer**: drag and connect.

![The Agents tab](images/mo-12-orch-agents-tab.png)

Both standard agents and deep agents can join an orchestrator.

## The designer

Choose **Open designer** on the orchestrator's page. The designer is a canvas with the orchestrator in the middle and a palette of your agents, skills and MCP servers on the left.

1. Drag agents, skills and MCP servers from the palette onto the canvas.
2. Connect them by dragging from the dot at the bottom of one card to the dot at the top of another:
   - orchestrator → agent: the agent joins the team.
   - orchestrator → skill: the orchestrator can use the skill.
   - agent → skill or agent → MCP server: the agent can use it.
3. Choose **Save**. "Unsaved changes" shows until you do.

![Agents and a skill connected in the designer](images/mo-10-designer-connected.png)

Saving updates the orchestrator and the agents you connected, so a skill connected to an agent here is ticked in that agent's form too. To remove a card or a link, select it and press Delete, then save. The designer won't let you make a link that doesn't mean anything, such as an agent linked to itself.

## Test and run

Use the orchestrator's **Test** tab, or publish it and open it in the Hub. With tool calls shown, you see each `ask_<agent>` call: the task the orchestrator wrote and the agent's answer.

[Walkthrough 2](walkthrough-2-proposal-team-orchestrator.md) builds a complete orchestrator step by step.

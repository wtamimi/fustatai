# Teams

A team is a lead with one or more agents. The lead reads your request, hands parts of it to its agents and puts their answers together. Each agent gets one complete task, does it and returns its answer. Agents don't see your chat, so the lead has to pass on everything they need.

Use a team when a job splits into roles that each need their own instructions, tools or model, such as an analyst and a writer. (In code and in the API, a team is called an orchestrator.)

## Build a team

1. Go to **Teams** and choose **New team**. The canvas shows the lead.

![A new team, with only its lead](images/w2-02-empty.png)

2. Drag agents from the left onto the canvas, or select one to add it. Agents and deep agents can both join.
3. On the right, fill in the lead's settings:
   - **Name** and **Description**: what the team is for. The description is also its goal, so make it specific.
   - **How it hands out the work**: who does what and in which order, what to check between steps, and what to put in the final answer.
   - **Model**: what the lead runs on. Each agent keeps its own model.
4. Choose **Save**.

![A finished team](images/w2-05-team.png)

FustatAI adds the list of agents to the lead's prompt, with each agent's description, and tells it to say which agents it used and not to invent anything an agent didn't return.

## Work on the canvas

- **Give a card a skill, a tool or knowledge**: drag it from the left onto the card, or select the card first and then the thing to add. The lead can have skills, but not tools or knowledge: it hands work over instead.
- **See one agent's settings**: select its card. The panel shows what it gets from the lead, its skills, tools, knowledge and model. **Edit this agent** opens its own page.
- **Remove an agent**: choose **Remove from team**, or select its card and press Delete. The agent itself stays.
- **Move cards** by dragging them. Their places are saved with the team.

![An agent selected on the canvas](images/w2-04-member.png)

> [!NOTE]
> Skills, tools and knowledge belong to the agent, wherever it is used. If you change them here, saving the team changes that agent everywhere, and FustatAI tells you when it did.

On a phone, use **Add** in the panel under the canvas instead of dragging.

Names can be in any language, and two agents of a team can share one: the lead tells them apart by an id you don't see. An agent that a team uses can't be deleted. Remove it from the team first.

## Its icon

Without a choice of your own, a team's tile is made of its agents' tiles. Select the tile to pick one of the ready-made icons, or **Use its agents' tiles** to go back.

## Try it and publish it

**Try the team** opens a chat with the saved version over the canvas. Drag its left edge to resize it. The button at its top right hides it, and **Try the team** shows it again, with the same conversation. **Publish** shows the team on Home and in Chats, like an agent.

In the chat, each hand-over has its own line. Open it to read the task the lead wrote and the agent's answer.

![A hand-over, with the task and the answer](images/w2-08-handover.png)

[Walkthrough 2](walkthrough-2-proposal-team.md) builds a complete team step by step.

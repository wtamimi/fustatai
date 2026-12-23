# Walkthrough 2: a proposal team with an orchestrator

In this walkthrough you build a small bid team for responding to RFPs (requests for proposals):

- **RFP Analyst**, a standard agent that reads an RFP and returns a requirements brief.
- **Proposal Writer**, a standard agent that drafts proposal sections from that brief, in your house style.
- **Proposal Lead**, an orchestrator that runs the two in order and hands you one answer.

You connect them in the drag-and-drop **designer**, then run the team from the Hub.

Splitting the work this way follows the supervisor pattern from LangGraph's multi-agent examples: each agent has one job and its own prompt, and a coordinator decides who works on what. Here it also keeps analysis and writing apart, so the writer never invents requirements and the analyst never drafts sales text.

**Time:** about 20 minutes.

## What you need

| | Why | Where |
|---|---|---|
| An LLM connection | All three run on it. You can give each its own model | [LLM connections](02-llm-connections.md) |
| The proposal-style skill | House style for the writer | Step 1 |
| An RFP to try | Paste the text, or an excerpt, into the chat | Step 6 |

> [!NOTE]
> The model answers in these screenshots come from a stand-in model and are sample text with placeholders such as "[Draft paragraph ...]". A real run with your provider writes real drafts.

## Step 1: write the house-style skill

1. Go to **Studio → Skills** and choose **New skill**.
2. **Name**: `proposal-style`
3. **Description**: `House style for proposal writing: tone, headings, formatting and words to avoid. Use when drafting or editing any proposal section.`
4. **Instructions**:

     ```markdown
     # Proposal house style

     ## Tone
     - Confident and specific. Every claim is backed by a method, a deliverable or a placeholder for evidence.
     - Client-first: write "the Ministry gains..." before "we will...".

     ## Structure of a section
     1. One-sentence outcome for the client.
     2. How we deliver it (method, steps, deliverables).
     3. Why it lowers the client's risk.

     ## Formatting
     - Headings in sentence case, numbered (1, 1.1).
     - Tables for requirements, timelines and teams. Bullets of at most 7 items.
     - Spell out an acronym the first time it appears.

     ## Avoid
     "world-class", "best-in-class", "cutting-edge", "seamless", "leverage" as a verb, and passive voice in the first sentence of a section.
     ```

5. Choose **Create skill**. You'll connect it to the writer in the designer.

![The skills list](images/mo-01-skills-list.png)

## Step 2: create the RFP Analyst

1. Go to **Studio → Agents**, choose **New Agent**, then **Fill in the form myself**.
2. Fill in:
   - **Name**: `RFP Analyst`
   - **LLM connection**: your connection
   - **Agent type**: Standard agent
   - **Description**: `Reads an RFP or tender and returns a structured requirements brief: dates, requirements, evaluation criteria, compliance items and clarification questions.`
   - **Role**: `a bid analyst who reads RFPs and tender documents for a technology consulting firm`
   - **Task**: `to turn the RFP text you are given into a structured requirements brief the proposal team can act on.`

![The RFP Analyst's form](images/mo-02-rfp-analyst-form.png)

   - **Instructions**:

     ```text
     1. Read the whole document before writing. Identify the issuing organisation, scope of work, deliverables, timeline, submission deadline and evaluation criteria with their weights.
     2. Extract every requirement as its own line and tag it Mandatory (shall, must) or Desirable (should, may). Quote the clause number where there is one.
     3. Flag compliance items explicitly (certifications, local content, data residency, security frameworks) and anything that would disqualify the bid if missed.
     4. List ambiguities as clarification questions the bidder could send to the issuer, at most 8.
     5. Don't draft proposal text and don't guess at pricing. That is the Proposal Writer's job.
     6. Reply in this format: ## Summary (3 sentences), ## Key dates (table), ## Requirements (table: ID, requirement, type, clause), ## Evaluation criteria, ## Compliance and risks, ## Clarification questions.
     ```

![The RFP Analyst's instructions](images/mo-03-rfp-analyst-instructions.png)

3. Leave **Publish AI Agent** unticked: people reach this agent through the orchestrator. Choose **Create Agent**.
4. Open the **Test** tab and paste an RFP excerpt to check the brief's format before you build the team.

![Testing the RFP Analyst (sample answer)](images/mo-04-rfp-analyst-test.png)

The orchestrator reads the agent's **Description** to decide when to call it, so the description says exactly what goes in and what comes out.

## Step 3: create the Proposal Writer

Create another standard agent the same way:

- **Name**: `Proposal Writer`
- **Agent type**: Standard agent
- **Description**: `Drafts proposal sections from a requirements brief, written to score well against the evaluation criteria, with a compliance matrix.`
- **Role**: `a senior proposal writer for a technology consulting firm`
- **Task**: `to draft the proposal sections you are asked for from a requirements brief, written to score well against the stated evaluation criteria.`
- **Instructions**:

  ```text
  1. Start from the requirements brief in your task. If there is none, ask for it instead of inventing requirements.
  2. Draft only the sections requested. By default: Executive summary, Understanding of requirements, Proposed approach, Work plan and timeline, Team and governance.
  3. Answer every mandatory requirement and end with a compliance matrix (Requirement ID, where addressed, Full / Partial / Exception).
  4. Write client-first and in the active voice: open each section with the client's outcome, then how we deliver it. Keep sentences under 25 words and avoid empty claims such as "world-class".
  5. Never state prices, staff names, certifications or past projects you weren't given. Leave a marked placeholder such as [ADD: reference project] instead.
  6. Follow the proposal-style skill for tone, headings and formatting.
  ```

Leave **Skills** empty for now; you'll connect proposal-style in the designer. Choose **Create Agent**.

![Both agents in the agents list](images/mo-05-agents-list.png)

Instruction 5 matters most for proposals: the writer may only use facts it was given, and marks every gap with a placeholder you can search for, such as `[ADD: reference project]`.

## Step 4: create the Proposal Lead orchestrator

1. Go to **Studio → Orchestrators** and choose **New Orchestrator**.
2. Fill in:
   - **Name**: `Proposal Lead`
   - **Description**: `to turn an RFP into a first-draft proposal by coordinating the RFP Analyst and the Proposal Writer`. FustatAI writes this as "Your goal is ...", so it starts with "to".
   - **Instructions**:

     ```text
     1. When the user shares an RFP or asks for a proposal, send the full RFP text to the RFP Analyst and ask for a requirements brief.
     2. Review the brief. If it lists blocking gaps (no deadline, unclear scope), tell the user before drafting.
     3. Send the complete requirements brief and the sections the user asked for to the Proposal Writer. Agents don't see this conversation, so include everything they need in the task.
     4. Reply with a two-line status, the key dates and mandatory compliance items, then the draft sections. Say which agents you used.
     5. For a quick question about an RFP, use the RFP Analyst alone. Call the Proposal Writer only when drafting is needed.
     ```

   - **LLM connection**: your connection
   - **Publish to the Hub**: ticked

![The orchestrator form](images/mo-06-orch-form.png)

3. Choose **Create Orchestrator**. Its page opens, with **Open designer** at the top right.

![The new orchestrator](images/mo-07-orch-saved.png)

The instructions tell the orchestrator the order of work, when to stop and ask you, and that each agent's task must be complete, because agents only see the task they're given.

## Step 5: wire the team in the designer

1. Choose **Open designer**. The canvas shows the orchestrator. The palette on the left lists your agents, skills and MCP servers.

![The designer with just the orchestrator](images/mo-08-designer-start.png)

2. Drag **RFP Analyst** and **Proposal Writer** onto the canvas, then drag **proposal-style** under the Proposal Writer. Items on the canvas are greyed out in the palette.

![Agents and the skill dropped on the canvas](images/mo-09-designer-dropped.png)

3. Connect the cards by dragging from the dot at the bottom of one card to the dot at the top of another:
   - **Proposal Lead → RFP Analyst**
   - **Proposal Lead → Proposal Writer**
   - **Proposal Writer → proposal-style**

![The team connected](images/mo-10-designer-connected.png)

4. Choose **Save**. "Unsaved changes" disappears, and the designer tells you if it updated any agents too (here, the Proposal Writer now has the proposal-style skill).

![The saved design](images/mo-11-designer-saved.png)

5. Choose **Back to the form**, then the **Agents** tab. Both agents are listed, with their descriptions and roles.

![The orchestrator's Agents tab](images/mo-12-orch-agents-tab.png)

## Step 6: run the team in the Hub

1. Go to the **Hub** and choose **Proposal Lead**.
2. Ask for what you need and paste the RFP, for example:

   > Draft a first proposal for this RFP. Sections: executive summary, understanding of requirements and a compliance matrix.
   > 
   > RFP (excerpt): The Ministry invites proposals for a 12-month data platform modernisation. 4.2 The platform shall be hosted in-Kingdom. 4.5 The bidder shall design a data governance operating model. 6.1 The bidder should provide knowledge transfer to Ministry staff. Evaluation: technical 70%, financial 30%.

![The request with an RFP excerpt](images/mo-13-hub-prompt.png)

3. The orchestrator calls `ask_rfp_analyst` with the RFP, then `ask_proposal_writer` with the brief. Each call shows the task it wrote and the agent's answer, so you can check what each agent was told.

![The orchestrator handing work to its agents (sample answers)](images/mo-14-hub-delegation.png)

4. The final reply starts with the status and the mandatory items, then the draft sections and the compliance matrix, and says which agents it used.

![The combined answer (sample text from the stand-in model)](images/mo-15-hub-result.png)

Ask for changes in the same conversation, for example "Rewrite the executive summary for a non-technical audience". The orchestrator sends the writer a new task.

## Make it your own

- **Add a reviewer**: create a "Proposal Reviewer" agent that scores a draft against the evaluation criteria, connect it in the designer, and add a step to the orchestrator's instructions: "Send the draft and the criteria to the Proposal Reviewer and fix anything it scores below 3 of 5."
- **Give agents tools**: connect an MCP server to the RFP Analyst in the designer (agent → MCP server), for example one that reads your document store.
- **Mix models**: give the writer a stronger model and the analyst a cheaper one, each with its own LLM connection.
- **Use a deep agent in the team**: an orchestrator can call a deep agent too, such as the Market Research Analyst from [walkthrough 1](walkthrough-1-market-research-deep-agent.md), for a market section.

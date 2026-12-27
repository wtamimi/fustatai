# Walkthrough 2: a proposal team

In this walkthrough you build a small bid team for responding to RFPs (requests for proposals):

- **RFP Analyst**, an agent that reads an RFP and returns a requirements brief.
- **Proposal Writer**, an agent that drafts proposal sections from that brief, in your house style, as a document.
- **Proposal Lead**, the lead of the team, which runs the two in order and hands you one answer.

You put them together on the team canvas, then use the team from Chats.

Splitting the work this way follows the supervisor pattern from LangGraph's multi-agent examples: each agent has one job and its own prompt, and a lead decides who works on what. Here it also keeps analysis and writing apart, so the writer never invents requirements and the analyst never drafts sales text.

**Time:** about 20 minutes.

## What you need

| | Why | Where |
|---|---|---|
| A model | All three run on it. You can give each its own | [Models](02-models.md) |
| The proposal-style skill | House style for the writer | Step 1 |
| An RFP to try | Paste the text, or an excerpt, into the chat | Step 5 |

> [!NOTE]
> The model answers in these screenshots come from a stand-in model and are sample text with placeholders such as "[Draft paragraph ...]". A real run with your provider writes real drafts.

## Step 1: write the house-style skill

1. Go to **Skills** and choose **New skill**.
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

5. Choose **Save**. You'll give it to the writer on the team canvas.

## Step 2: create the RFP Analyst

1. Choose **New agent**, then **Agent** under **Or start from a blank one**.
2. Fill in:
   - **Name**: `RFP Analyst`
   - **Description**: `Reads an RFP or tender and returns a structured requirements brief: dates, requirements, evaluation criteria, compliance items and clarification questions.`
   - **Your role is…**: `a bid analyst who reads RFPs and tender documents for a technology consulting firm`
   - **Your task is…**: `to turn the RFP text you are given into a structured requirements brief the proposal team can act on.`
   - **How it works**:

     ```text
     1. Read the whole document before writing. Identify the issuing organisation, scope of work, deliverables, timeline, submission deadline and evaluation criteria with their weights.
     2. Extract every requirement as its own line and tag it Mandatory (shall, must) or Desirable (should, may). Quote the clause number where there is one.
     3. Flag compliance items explicitly (certifications, local content, data residency, security frameworks) and anything that would disqualify the bid if missed.
     4. List ambiguities as clarification questions the bidder could send to the issuer, at most 8.
     5. Don't draft proposal text and don't guess at pricing. That is the Proposal Writer's job.
     6. Reply in this format: ## Summary (3 sentences), ## Key dates (table), ## Requirements (table: ID, requirement, type, clause), ## Evaluation criteria, ## Compliance and risks, ## Clarification questions.
     ```

3. Pick your **Model** and choose **Save**. Leave it unpublished: people reach this agent through the team.
4. Under **Try it**, paste an RFP excerpt to check the brief's format before you build the team.

![The RFP Analyst, tried beside its settings (sample answer)](images/w2-01-analyst.png)

The lead reads the agent's **Description** to decide when to call it, so the description says exactly what goes in and what comes out.

## Step 3: create the Proposal Writer

Create another agent the same way:

- **Name**: `Proposal Writer`
- **Description**: `Drafts proposal sections from a requirements brief, written to score well against the evaluation criteria, with a compliance matrix.`
- **Your role is…**: `a senior proposal writer for a technology consulting firm`
- **Your task is…**: `to draft the proposal sections you are asked for from a requirements brief, written to score well against the stated evaluation criteria.`
- **How it works**:

  ```text
  1. Start from the requirements brief in your task. If there is none, ask for it instead of inventing requirements.
  2. Draft only the sections requested. By default: Executive summary, Understanding of requirements, Proposed approach, Work plan and timeline, Team and governance.
  3. Answer every mandatory requirement and end with a compliance matrix (Requirement ID, where addressed, Full / Partial / Exception).
  4. Write client-first and in the active voice: open each section with the client's outcome, then how we deliver it. Keep sentences under 25 words and avoid empty claims such as "world-class".
  5. Never state prices, staff names, certifications or past projects you weren't given. Leave a marked placeholder such as [ADD: reference project] instead.
  6. Follow the proposal-style skill for tone, headings and formatting.
  7. Put the draft in a document named proposal-draft.md, and answer with one line on what is in it and which placeholders are left to fill.
  ```

Leave **Documents** on, so that it can write the draft as a document. Choose **Save**.

Instruction 5 matters most for proposals: the writer may only use facts it was given, and marks every gap with a placeholder you can search for, such as `[ADD: reference project]`.

## Step 4: build the team

1. Go to **Teams** and choose **New team**.

![A new team, with only its lead](images/w2-02-empty.png)

2. Drag **RFP Analyst** and **Proposal Writer** from the left onto the canvas, or select each to add it.
3. On the right, fill in the lead's settings:
   - **Name**: `Proposal Lead`
   - **Description**: `Turns an RFP into a first-draft proposal with the RFP Analyst and the Proposal Writer`
   - **How it hands out the work**:

     ```text
     1. When the user shares an RFP or asks for a proposal, send the full RFP text to the RFP Analyst and ask for a requirements brief.
     2. Review the brief. If it lists blocking gaps (no deadline, unclear scope), tell the user before drafting.
     3. Send the complete requirements brief and the sections the user asked for to the Proposal Writer. Agents don't see this conversation, so include everything they need in the task.
     4. Reply with a two-line status, the key dates and mandatory compliance items, then name the document with the draft. Say which agents you used.
     5. For a quick question about an RFP, use the RFP Analyst alone. Call the Proposal Writer only when drafting is needed.
     ```

   - **Model**: your model
4. Drag **proposal-style** from the left onto the Proposal Writer's card.

![Dropping the skill on the writer's card](images/w2-03-drop.png)

The writer's settings open on the right, with the skill in them.

![The Proposal Writer, with its new skill](images/w2-04-member.png)

5. Choose **Save**. FustatAI tells you that one agent was changed too: the skill now belongs to the Proposal Writer.
6. Choose **Publish** and pick the category **Sales**.

![The finished team](images/w2-05-team.png)

The instructions give the lead the order of work, tell it when to stop and ask you, and remind it that each task must be complete, because agents only see the task they're given.

## Step 5: use the team

1. Go to **Chats** and select **Proposal Lead**.
2. Ask for what you need and paste the RFP, for example:

   > Draft a first proposal for this RFP. Sections: executive summary, understanding of requirements and a compliance matrix.
   > 
   > RFP (excerpt): The Ministry invites proposals for a 12-month data platform modernisation. 4.2 The platform shall be hosted in-Kingdom. 4.5 The bidder shall design a data governance operating model. 6.1 The bidder should provide knowledge transfer to Ministry staff. Evaluation: technical 70%, financial 30%.

3. The lead asks the RFP Analyst for a brief, then gives that brief to the Proposal Writer. Open a line to check the task it wrote and what the agent answered.

![The task for the RFP Analyst, and its answer (sample)](images/w2-08-handover.png)

4. The draft opens beside the chat as soon as the writer has written it. The reply gives the status, the mandatory items and the agents it used.

![The draft beside the chat (sample text from the stand-in model)](images/w2-06-result.png)

Ask for changes in the same conversation, for example "Rewrite the executive summary for a non-technical audience". The lead sends the writer a new task, and the document gets a new version. **Download** gives you the file.

## Make it your own

- **Add a reviewer**: create a "Proposal Reviewer" agent that scores a draft against the evaluation criteria, add it to the team, and add a step to how the lead hands out the work: "Send the draft and the criteria to the Proposal Reviewer and fix anything it scores below 3 of 5."
- **Give agents tools**: drop a tool on the RFP Analyst's card, for example one that reads your document store.
- **Mix models**: give the writer a stronger model and the analyst a cheaper one, each with its own model.
- **Use a deep agent in the team**: a team can have deep agents too, such as the Market Research Analyst from [walkthrough 1](walkthrough-1-market-research-deep-agent.md), for a market section.

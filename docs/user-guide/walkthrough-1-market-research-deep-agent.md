# Walkthrough 1: a market research deep agent

In this walkthrough you build **Market Research Analyst**, a deep agent that researches a market end to end and writes a sourced market brief to a file. Along the way it:

- plans its work as a todo list you can watch,
- reads web pages through an MCP server, with your approval for each page,
- follows a **market-sizing** skill for TAM, SAM and SOM estimates,
- hands competitor research to a **Competitor Analyst** sub-agent,
- saves the brief as `/market-brief.md` in its workspace.

The prompts follow the pattern of LangChain's deep research examples: a clear role and goal, a planning step, rules for using each tool, rules against inventing facts and an exact output format.

**Time:** about 20 minutes.

## What you need

| | Why | Where |
|---|---|---|
| An LLM connection to a capable model | Deep agents plan and call tools many times, so a model that handles tool calls well matters | [LLM connections](02-llm-connections.md) |
| The Fetch MCP server | Lets the agent read web pages. Needs `uvx` ([uv](https://docs.astral.sh/uv/)) on the machine that runs the orchestration service | Step 1 |
| The market-sizing skill | A repeatable method for market size | Step 2 |
| The Competitor Analyst agent | A sub-agent for competitor profiles | Step 3 |

> [!TIP]
> Fetch reads a page when the agent already knows its address. For open-ended research, also add a web search MCP server, such as Tavily's or Brave Search's, following that server's own setup instructions, and tick it in step 4. The agent's instructions work unchanged.

> [!NOTE]
> The model answers in these screenshots come from a stand-in model and are sample text, with placeholder figures such as "SAR X". A real run with your provider writes real findings.

## Step 1: add the Fetch MCP server

1. Go to **Studio → MCP Servers** and choose **New MCP Server**.
2. Fill in:
   - **Name**: `Web Fetch`
   - **Transport**: Stdio transport
   - **Mode**: Supervised, so you approve each page the agent reads. Switch to Autonomous once you trust it.
   - **Description**: `Reads a web page by URL and returns its text as markdown, for citing sources`
   - **Configuration JSON**:

     ```json
     {
       "command": "uvx",
       "args": ["mcp-server-fetch"]
     }
     ```

3. Choose **Create**.

![Adding the Fetch server](images/md-01-mcp-form.png)

4. Choose the wrench next to **Web Fetch** to list its tools. You should see one tool, `fetch`. If you see an error instead, check that `uvx` is installed on the server.

![The fetch tool](images/md-02-mcp-tools.png)

## Step 2: write the market-sizing skill

1. Go to **Studio → Skills** and choose **New skill**.
2. **Name**: `market-sizing`
3. **Description**: `How to estimate TAM, SAM and SOM with top-down and bottom-up methods. Use whenever you size a market or check a market size claim.`
4. **Instructions** (Write tab):

     ```markdown
     # Market sizing

     Use this method whenever you estimate the size of a market.

     ## Definitions
     - **TAM** (total addressable market): total yearly spend on the product category in the chosen geography.
     - **SAM** (serviceable available market): the part of TAM your business model and channels can reach.
     - **SOM** (serviceable obtainable market): the share of SAM you can realistically win in 3 to 5 years.

     ## Method
     1. Define the market precisely: product, customer, geography, year and currency.
     2. Top-down: start from a published total (official statistics or an industry report) and narrow it with explicit percentages. Cite each number.
     3. Bottom-up: number of target customers x adoption rate x yearly spend per customer. State the source or assumption for each input.
     4. Compare the two. If they differ by more than 2x, explain why and give a range.
     5. Growth: give a CAGR with its period and source. Don't extrapolate more than 5 years.

     ## Sanity checks
     - A new entrant's SOM is usually 1% to 5% of SAM.
     - State the exchange rate and its date when you convert currencies.
     - Label every figure as Sourced, Derived or Assumption.

     ## Output
     Present the result with the table in reference/sizing-table.md.
     ```

5. Choose **Add file**. Path: `reference/sizing-table.md`. Content:

     ```markdown
     | Measure | Value | Method | Label | Source |
     |---|---|---|---|---|
     | TAM | | Top-down | Sourced / Derived | |
     | SAM | | Bottom-up | Derived | |
     | SOM (3-5 yrs) | | % of SAM | Assumption | |
     | CAGR | | | Sourced | |
     ```

![The skill with its supporting file](images/md-03-skill-write.png)

6. Check the **Preview** tab, then choose **Create skill**.

![The skill's preview](images/md-04-skill-preview.png)

7. Optional: on the **Test** tab, pick your LLM connection and ask something like "How should I size the market for home EV chargers in the UAE?". The result should say that the agent read the skill.

![Testing the skill](images/md-05-skill-test.png)

## Step 3: create the Competitor Analyst sub-agent

A deep agent can hand focused tasks to standard agents you pick. A competitor analyst with its own prompt keeps that work consistent and out of the main agent's context.

1. Go to **Studio → Agents**, choose **New Agent**, then **Fill in the form myself**.
2. Fill in:
   - **Name**: `Competitor Analyst`
   - **LLM connection**: your connection
   - **Agent type**: Standard agent
   - **Description**: `Profiles named competitors or the leading players in a market: offer, pricing, channels and positioning, with sources.`
   - **Role**: `a competitive intelligence analyst who builds factual competitor profiles`
   - **Task**: `to research the competitors you are asked about and return a comparison table the strategy team can rely on.`
   - **Instructions**:

     ```text
     1. Work only from sources you can read with the fetch tool: company websites, pricing pages, app store listings, filings and reputable press. Never fill a gap from memory.
     2. For each competitor capture: products or plans, price (with currency and billing period), sales channels, target customer and how they position themselves.
     3. Record the URL and the date you read it for every fact.
     4. If a price or fact isn't published, write "not published" instead of estimating.
     5. Reply with one markdown table (Competitor, Offer, Price, Channels, Positioning, Sources) followed by at most five bullets on notable gaps or patterns.
     ```

   - **MCP servers**: tick **Web Fetch**.
   - Leave **Publish AI Agent** unticked. It doesn't need to be in the Hub to work as a sub-agent.
3. Choose **Create Agent**.

## Step 4: create the Market Research Analyst deep agent

1. Choose **New Agent**, then **Fill in the form myself**.
2. Fill in:
   - **Name**: `Market Research Analyst`
   - **LLM connection**: your connection
   - **Agent type**: Deep agent
   - **Description**: `Researches a market end to end (size, segments, competitors, trends) and writes a sourced market brief to a file.`
   - **Role**: `a senior market research analyst who produces decision-ready market briefs for strategy and product teams`
   - **Task**: `to research the market the user names and deliver a concise, sourced market brief covering market definition, size and growth (TAM, SAM, SOM), customer segments, competitors, trends, risks and clear recommendations.`

![The deep agent's form](images/md-06-deep-form-top.png)

   - **Instructions**:

     ```text
     1. Restate the research question in one sentence and list your assumptions (geography, customer type, time frame). If the geography or segment is unclear, ask one clarifying question before you start.
     2. Plan with write_todos: break the work into 4 to 7 todos (scope, sizing, competitors, pricing or segments, trends, brief). Keep exactly one todo in progress and update the list as you finish each one.
     3. Before you estimate market size, read the market-sizing skill and follow its method. Show a top-down and a bottom-up estimate and explain the gap.
     4. Use the fetch tool to read primary sources: official statistics, company filings, investor presentations and reputable industry reports, preferring the last 24 months. Never invent figures. If you can't find a number, say so and give a range labelled as an estimate.
     5. Save raw notes as you go in /notes/<topic>.md, with the source URL beside every fact.
     6. Delegate competitor profiling to the competitor_analyst sub-agent. Give it a complete, self-contained task: the market, the geography and what to capture.
     7. Write the final brief to /market-brief.md with these sections: Executive summary (3 to 5 bullets), Market definition and scope, Size and growth (table), Customer segments, Competitive landscape (table), Trends and drivers, Risks and unknowns, Recommendations, Sources (numbered, cited inline as [1], [2]).
     8. End with a short chat reply: a three-line summary, the file name, and the biggest open question.
     ```

   - **Publish AI Agent**: ticked, App Type Productivity (or Research).

![The deep agent's instructions](images/md-07-deep-form-instructions.png)

3. Attach what it uses:
   - **MCP servers**: Web Fetch
   - **Skills**: market-sizing
   - **Sub-agents**: Competitor Analyst. The tool name the agent uses for it is the name in lowercase with underscores, `competitor_analyst`, which is why the instructions use that name.

![MCP server, skill and sub-agent attached](images/md-08-deep-form-tools.png)

4. Choose **Create Agent**.

### Why the instructions look like this

- **Step 1 (restate and assume)** stops the agent researching the wrong market.
- **Step 2 (plan)** makes the plan visible in the Hub and keeps long runs on track.
- **Steps 3 and 4 (skill and sources)** tell the agent which tool is for what, and forbid made-up numbers, the most common failure in research agents.
- **Steps 5 and 7 (files)** keep notes and the final brief out of the chat, so long research doesn't overflow the model's context.
- **Step 6 (delegate)** says exactly what a good sub-agent task contains, because sub-agents don't see the conversation.
- **Step 8 (reply)** keeps the chat answer short, since the brief is in the file.

## Step 5: run it in the Hub

1. Go to the **Hub** and choose **Market Research Analyst**.

![The agent in the Hub](images/md-09-hub-list.png)

2. Send a request with the market, the place and what you need to decide, for example:

   > Research the market for specialty coffee subscriptions in Saudi Arabia for a new direct-to-consumer brand. Focus on Riyadh, Jeddah and Dammam. I need the market size, the main competitors, and whether there's room for a premium plan at about SAR 150 a month.

![The research request](images/md-10-hub-prompt.png)

3. The agent writes its plan first. The **Plan** button at the top right shows progress, such as "Plan 1/5".
4. When it wants to read a page, the run pauses for your approval because Web Fetch is supervised. Check the URL, change it if you like, and choose **Accept**. You can also answer the agent instead, under **Respond to assistant**.

![Approving a page read](images/md-11-hub-approval.png)

5. You can follow every step: the skill it read, the pages it fetched and the task it gave the Competitor Analyst, with the sub-agent's answer.

![The task handed to the Competitor Analyst](images/md-12-hub-delegation.png)

6. At the end the agent replies with a short summary and the name of the file it wrote.

![The final reply (sample text from the stand-in model)](images/md-12-hub-result.png)

## Step 6: read the plan and the brief

Choose the **Plan** button (it shows the number of todos done and files written) to open the **Agent workspace**:

- **Plan**: the todo list, with finished items ticked.
- **Files**: every file the agent wrote in this conversation. Open one to read it.

![The plan](images/md-13-workspace-plan.png)

![The brief in the workspace (a sample file with placeholder figures)](images/md-14-workspace-file.png)

The files belong to the conversation. To keep the brief, copy its text from the workspace. To revise it, ask in the same conversation, for example "Add a section on delivery costs and update the brief".

Turn on **Hide Tool Calls** under the message box to read only the conversation.

## Make it your own

- **Another market**: nothing in the prompts is about coffee. Just send a different request.
- **More sub-agents**: for example a "Customer Insights" agent that reads reviews and forums, then mention it in instruction 6.
- **Your report format**: put your company's brief template in a skill and change instruction 7 to "use the structure in the market-brief skill".
- **Fewer approvals**: once you trust the agent, set Web Fetch to Autonomous.

Next: [Walkthrough 2: a proposal team with an orchestrator](walkthrough-2-proposal-team-orchestrator.md).

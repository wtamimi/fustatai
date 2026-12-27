# Walkthrough 1: a market research deep agent

In this walkthrough you build **Market Research Analyst**, a deep agent that researches a market end to end and writes a sourced market brief. Along the way it:

- plans its work as a todo list you can watch,
- reads web pages through a tool, with your approval for each page,
- follows a **market-sizing** skill for TAM, SAM and SOM estimates,
- hands competitor research to a **Competitor Analyst** agent,
- saves the brief as `market-brief.md`, which you read beside the chat.

The prompts follow the pattern of LangChain's deep research examples: a clear role and goal, a planning step, rules for using each tool, rules against inventing facts and an exact output format.

**Time:** about 20 minutes.

## What you need

| | Why | Where |
|---|---|---|
| A capable model | Deep agents plan and call tools many times, so a model that handles tool calls well matters | [Models](02-models.md) |
| The Fetch tool | Lets the agent read web pages. Needs `uvx` ([uv](https://docs.astral.sh/uv/)) on the machine that runs the orchestration service, with `ALLOW_LOCAL_TOOLS=true` in its settings ([setup guide](../install/SETUP.md)) | Step 1 |
| The market-sizing skill | A repeatable method for market size | Step 2 |
| The Competitor Analyst agent | Takes on competitor profiles | Step 3 |

> [!TIP]
> Fetch reads a page when the agent already knows its address. For open-ended research, also connect a web search MCP server, such as Tavily's or Brave Search's, following that server's own setup instructions, and give it to the agent in step 4. The agent's instructions work unchanged.

> [!NOTE]
> The model answers in these screenshots come from a stand-in model and are sample text, with placeholder figures such as "SAR X". A real run with your provider writes real findings.

## Step 1: connect the Fetch tool

1. Go to **Tools** and choose **Connect a tool**.
2. Fill in:
   - **Name**: `Web Fetch`
   - **Description**: `Reads a web page by URL and returns its text as markdown, for citing sources`
   - **Before it runs**: Asks you first, so you approve each page the agent reads. Change it to Runs on its own once you trust it.
   - **Where it runs**: Beside the service
   - **Command**: `uvx`
   - **Arguments**: `mcp-server-fetch`
3. Choose **Connect**.

![Connecting the Fetch server](images/30-connect-tool.png)

4. Open the three dots on **Web Fetch** and choose **See what it can do**. You should see one action, `fetch`. If you see an error instead, check that `uvx` is installed on the machine that runs the service. If **Beside the service** is turned off, set `ALLOW_LOCAL_TOOLS=true` there and restart it, or connect a Fetch server at a web address.

![The fetch action](images/31-tool-actions.png)

## Step 2: write the market-sizing skill

1. Go to **Skills** and choose **New skill**.
2. **Name**: `market-sizing`
3. **Description**: `How to estimate TAM, SAM and SOM with top-down and bottom-up methods. Use whenever you size a market or check a market size claim.`
4. **Instructions**:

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

5. Choose **Add a file**. Path: `reference/sizing-table.md`. Text:

     ```markdown
     | Measure | Value | Method | Label | Source |
     |---|---|---|---|---|
     | TAM | | Top-down | Sourced / Derived | |
     | SAM | | Bottom-up | Derived | |
     | SOM (3-5 yrs) | | % of SAM | Assumption | |
     | CAGR | | | Sourced | |
     ```

6. Choose **Save**.
7. Optional: under **Try it**, ask something like "How should I size the market for home EV chargers in the UAE?" and choose **Run it**. The result should say that the agent read the skill.

![The skill, and a test run beside it](images/20-skill.png)

## Step 3: create the Competitor Analyst

A deep agent can hand focused tasks to agents you pick. A competitor analyst with its own instructions keeps that work consistent and out of the main agent's way.

1. Choose **New agent**, then **Agent** under **Or start from a blank one**.
2. Fill in:
   - **Name**: `Competitor Analyst`
   - **Description**: `Profiles named competitors or the leading players in a market: offer, pricing, channels and positioning, with sources.`
   - **Your role is…**: `a competitive intelligence analyst who builds factual competitor profiles`
   - **Your task is…**: `to research the competitors you are asked about and return a comparison table the strategy team can rely on.`
   - **How it works**:

     ```text
     1. Work only from sources you can read with the fetch tool: company websites, pricing pages, app store listings, filings and reputable press. Never fill a gap from memory.
     2. For each competitor capture: products or plans, price (with currency and billing period), sales channels, target customer and how they position themselves.
     3. Record the URL and the date you read it for every fact.
     4. If a price or fact isn't published, write "not published" instead of estimating.
     5. Reply with one markdown table (Competitor, Offer, Price, Channels, Positioning, Sources) followed by at most five bullets on notable gaps or patterns.
     ```

3. Under **What it can use**, choose **Add a skill or tool** and tick **Web Fetch**.
4. Pick your **Model**, then choose **Save**. Don't publish it: it doesn't need to be in the Hub to help another agent.

## Step 4: create the Market Research Analyst

1. Choose **New agent**, then **Deep agent** under **Or start from a blank one**.
2. Fill in:
   - **Name**: `Market Research Analyst`
   - **Description**: `Researches a market end to end (size, segments, competitors, trends) and writes a sourced market brief to a file.`
   - **Your role is…**: `a senior market research analyst who produces decision-ready market briefs for strategy and product teams`
   - **Your task is…**: `to research the market the user names and deliver a concise, sourced market brief covering market definition, size and growth (TAM, SAM, SOM), customer segments, competitors, trends, risks and clear recommendations.`
   - **How it works**:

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

![The deep agent's settings](images/w1-05-builder.png)

3. Under **What it can use**, choose **Add a skill, tool or agent** and tick **market-sizing**, **Web Fetch** and **Competitor Analyst**. Inside the agent, a helper's name is written in lowercase with underscores, `competitor_analyst`, which is why the instructions use that name.

![What the deep agent can use](images/w1-06-uses.png)

4. Pick your **Model** and choose **Save**.
5. If you like, select the tile beside the name and pick an icon. Then choose **Publish**.

### Why the instructions look like this

- **Step 1 (restate and assume)** stops the agent researching the wrong market.
- **Step 2 (plan)** makes the plan visible beside the chat and keeps long runs on track.
- **Steps 3 and 4 (skill and sources)** tell the agent which tool is for what, and forbid made-up numbers, the most common failure in research agents.
- **Steps 5 and 7 (files)** keep notes and the final brief out of the chat, so long research doesn't overflow the model's context.
- **Step 6 (delegate)** says exactly what a good hand-over contains, because helpers don't see the conversation.
- **Step 8 (reply)** keeps the chat answer short, since the brief is in the document.

## Step 5: ask from Home

1. Go to **Home** and pick **Market Research Analyst** in the message box.
2. Send a request with the market, the place and what you need to decide, for example:

   > Research the market for specialty coffee subscriptions in Saudi Arabia for a new direct-to-consumer brand. Focus on Riyadh, Jeddah and Dammam. I need the market size, the main competitors, and whether there's room for a premium plan at about SAR 150 a month.

![The research request](images/w1-07-ask.png)

3. The agent writes its plan first. It shows on the right, and the button at the top counts what is done, such as "Plan 1/5".
4. When it wants to read a page, it stops and asks, because Web Fetch asks you first. Check the address, then choose **Allow**. You can also change the request, reply instead or skip it.

![The agent asks before it reads a page](images/w1-08-approval.png)

5. Every step has a line in the chat: the skill it read, the page it fetched and the task it gave the Competitor Analyst. Open a line to see the details.

![The task for the Competitor Analyst, and its answer](images/w1-11-handover.png)

6. At the end the agent replies with a short summary and the name of the brief.

![The final reply (sample text from the stand-in model)](images/w1-09-result.png)

## Step 6: read the brief

Choose **Open market-brief.md** in the chat, or select it under **Documents** on the right. It opens beside the chat, where you can read it, copy it or download it.

![The brief beside the chat (a sample with placeholder figures)](images/w1-10-brief.png)

To revise it, ask in the same conversation, for example "Add a section on delivery costs and update the brief".

## Make it your own

- **Another market**: nothing in the prompts is about coffee. Just send a different request.
- **More helpers**: for example a "Customer Insights" agent that reads reviews and forums, then mention it in instruction 6.
- **Your report format**: put your company's brief template in a skill and change instruction 7 to "use the structure in the market-brief skill".
- **Fewer approvals**: once you trust the agent, set Web Fetch to **Runs on its own**.

Next: [Walkthrough 2: a proposal team](walkthrough-2-proposal-team.md).

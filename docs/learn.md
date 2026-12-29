# Learn agents with FustatAI

Eight ideas behind AI agents. For each one you try it in the app, read the code that makes it work, and change something to see what happens.

You need a [running FustatAI](../README.md#getting-started) and no model key. Sign in as `demo`: its sample agents run on the [practice model](user-guide/02-models.md#the-practice-model), a script that behaves like a model. It says what it got back from each step, which makes it good to learn with. The service restarts by itself when you save a Python file.

Paths starting with `web/` are in `src/web/src/`, the others in `src/orchestrator/src/`.

## 1. An agent is a loop

A chat model only writes text. An agent gets a list of tools as well. It answers with "call this tool", the program calls it and gives back the result, and the model goes on until it has nothing left to call.

- **Try it**: open **Note Taker** and send "Use a tool". Choose **Allow**, and see the result come back.
- **Read it**: [`orchestrator/llm_agents/sub_agent.py`](../src/orchestrator/src/orchestrator/llm_agents/sub_agent.py). A model, a prompt and some tools go into `create_agent`, and that is the whole agent.
- **Change it**: the tool is in [`api/practice_tool.py`](../src/orchestrator/src/api/practice_tool.py). Change the sentence it returns, use it again, and find your sentence in the answer.

## 2. People decide

An agent can be wrong, and some mistakes can't be undone. So it should ask before it does something that matters. The hard part is waiting: the answer can come after a minute or after a week.

- **Try it**: send "Use a tool" again, and leave the page without answering. Home shows that something waits for you. Go back, and choose **Edit request** or **Reply instead**.
- **Read it**: [`orchestrator/helpers/hitl.py`](../src/orchestrator/src/orchestrator/helpers/hitl.py). `interrupt()` stops the run and saves it in the database. Your answer starts it again at the same place.
- **Change it**: in the same file, change what the agent is told when someone chooses **Skip**. Skip a request, and the practice model repeats your words.

## 3. Skills keep prompts short

Everything in a prompt is sent with each message. A skill is a page of instructions that stays out of the prompt: the agent sees only its name and one line about it, and reads the rest when a task needs it.

- **Try it**: send **Note Taker** "Read a skill".
- **Read it**: [`orchestrator/core/skills_service.py`](../src/orchestrator/src/orchestrator/core/skills_service.py). Skills become files that the agent can read, and nothing in them ever runs.
- **Change it**: open **meeting-notes** under **Skills**, change its description, save, and ask again. Your edit works from the next message on.

## 4. Long work needs a plan

On a job with many steps, a simple agent loses track. A deep agent writes a plan first, checks things off, keeps its notes in files and hands side jobs to helpers.

- **Try it**: send **Research Analyst** "Write a note", then "Write a note with your helper". Watch the plan on the right.
- **Read it**: [`orchestrator/llm_agents/deep_agent.py`](../src/orchestrator/src/orchestrator/llm_agents/deep_agent.py). The plan and the files are tools too. The files live inside the chat, not on your disk.
- **Change it**: the practice model's plan is the line `PLAN = [...]` in [`orchestrator/core/practice_model.py`](../src/orchestrator/src/orchestrator/core/practice_model.py). Give it other words.

## 5. A team is an agent whose tools are agents

There are many ways to make agents work together. This one is easy to follow: the lead is an ordinary agent, and each member is one of its tools. Members don't see the chat, so the lead has to tell them everything they need.

- **Try it**: send **Office Manager** "Write a report", then "Ask the Briefing Writer for a report". Open the line of a hand-over to read the task and the answer.
- **Read it**: [`orchestrator/llm_agents/main_agent.py`](../src/orchestrator/src/orchestrator/llm_agents/main_agent.py). `sub_agent_tool` turns an agent into a tool.
- **Change it**: under **Teams**, drag another agent onto the canvas, save, and ask for a report again. The practice model asks every member.

## 6. Don't trust what an agent writes

An agent that read a web page may repeat what that page told it to do, and a page it writes can hold a script. So treat its work like a file from a stranger.

- **Try it**: send **Note Taker** "Build a page". The page tries to reach the app, its cookies and the network, and lists what was blocked.
- **Read it**: [`web/hub/chat/document-view.tsx`](../src/web/src/hub/chat/document-view.tsx). The page runs in a frame with an origin of its own, and a policy keeps it off the network.
- **Change it**: add one more attempt to `PAGE` in [`orchestrator/core/practice_model.py`](../src/orchestrator/src/orchestrator/core/practice_model.py), under the others, and build the page again in a new chat:

  ```js
  attempt("window", () => { if (!window.open("about:blank")) throw 0; });
  ```

## 7. The model is a part you can swap

Agents, skills, tools and approvals stay the same, whichever model answers. That lets you compare models on your own work, and leave one that no longer fits.

- **Try it**: under **Models**, open **Practice model**, choose a provider and enter your key, or use [Ollama](https://ollama.com) without one. All the samples move over. Ask the same things again.
- **Read it**: [`orchestrator/core/llm_provider.py`](../src/orchestrator/src/orchestrator/core/llm_provider.py). One function returns the chat model for every provider.
- **Change it**: [add a provider](developer/recipes.md#add-a-model-provider) that is missing.

## 8. Search before you answer

A model knows what it was trained on, not what is in your documents, and they are often too long to send along. So the documents are split into passages, an embedding model turns each one into a list of numbers that stands for its meaning, and a question finds the passages with the closest numbers. Only those go to the chat model. This is called retrieval-augmented generation, or RAG.

- **Try it**: send **Fustat Guide** "Search for the pottery of Fustat", and open a document under **Sources**. Then open **History of Fustat** under **Knowledge** and try other questions beside its documents. The practice embeddings only match words: with [a real embedding model](user-guide/08-knowledge.md#which-embedding-model), a question in other words finds the same passage.
- **Read it**: [`orchestrator/core/knowledge.py`](../src/orchestrator/src/orchestrator/core/knowledge.py). `find` is the search, and `search_tool` gives it to an agent. The sources come from the search and not from the model.
- **Change it**: `PASSAGES_FOUND` in the same file is how many passages a search returns, and `PASSAGE_CHARS` in [`orchestrator/core/knowledge_files.py`](../src/orchestrator/src/orchestrator/core/knowledge_files.py) how long they are. Set it to 300, add a document of your own and compare what a search finds.

## Go on from here

- Build something useful: the user guide has [a market research deep agent](user-guide/walkthrough-1-market-research-deep-agent.md) and [a proposal team](user-guide/walkthrough-2-proposal-team.md), from an empty account to a result.
- See all of it at once: [how a message travels](developer/message.md) follows one message through the whole app.
- Read [the journey](journey.md) for what was tried, what was replaced and why.
- Build with an AI assistant, as FustatAI was: [AGENTS.md](../AGENTS.md) is what we tell ours.

Put your files back with `git restore src` when you're done, or keep the change and [send it](../CONTRIBUTING.md). Learned something, or got stuck? [Tell the others](https://github.com/wtamimi/fustatai/discussions), because the next person has the same question.

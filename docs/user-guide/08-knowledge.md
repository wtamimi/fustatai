# Knowledge

A knowledge base holds documents and web pages about one subject. An agent searches them when a question calls for it, and the chat shows which documents its answer came from.

Use one for things a model can't know, such as your company's policies, a product's manual or the papers of a project. For instructions on how to do a job, write a [skill](04-skills.md) instead.

New here? The default user has one to look at: open **History of Fustat** under **Knowledge**, or ask **Fustat Guide** "Search for the pottery of Fustat". Both run without a key.

## Make a knowledge base

1. Go to **Knowledge** and choose **New knowledge base**.
2. **Name** and **What it is about**: agents go by these when they decide whether to search it, so be specific. "Leave, travel and expenses, as the handbook has them" works better than "HR".
3. **Embedding model**: finds passages by their meaning, so a question about "days off" finds the text about "annual leave". If you have none yet, choose **Connect an embedding model**.
4. Choose **Create**.

### Which embedding model

| | What it needs | Where the text of your documents goes |
|---|---|---|
| **Ollama**, filled in for you | [Ollama](https://ollama.com) on your computer, and one download of about 620 MB: `ollama pull embeddinggemma` | Nowhere: it stays on your computer |
| **OpenAI** or **Google Gemini** | Your key | To that provider, all of it, and each question too |
| **Practice** | Nothing | Nowhere. It only matches words, so it is for looking around |

A server that speaks OpenAI's API works too: choose **OpenAI** and change the endpoint. Anthropic and Groq aren't in the list, because FustatAI can't get embeddings from them.

> [!IMPORTANT]
> The embedding model is fixed once there are documents, because the numbers that two models make can't be compared. For another model, make a new knowledge base and add the documents there.

## Add documents

Drop files on the page, or choose **Choose files**. You can add several at once: PDF, Word (.docx), Markdown and plain text, up to 20 MB each.

![A knowledge base with documents, and a search beside it](images/50-knowledge.png)

Each one goes from **Waiting** to **Reading** and then shows how many passages it has. Reading goes on when you leave the page. If the model can't be reached, the document says why and has a **Try again** button.

- **Only the text is kept**, not the file and not its pictures. A scan is a picture of a page, so it has no text to read, and FustatAI tells you.
- **A new version**: add a file with the same name, and choose **Replace**. Agents find the old text until the new one is read.
- **Delete** is under the three dots. Agents don't find the document any more, but passages in earlier chats stay there.

### Web pages

Choose **Add a web page** and paste its address. FustatAI reads the text of that one page, without its menus and ads, and not the rest of the site. A link to a PDF works too.

The page is read once. **Refresh**, under its three dots, reads it again. If that doesn't work, agents keep what was read before.

Some sites don't let programs read them, need a sign-in, or build their page with JavaScript. The list then says so. Save the page as a PDF in your browser, and add that.

## Try a search

Write a question beside the documents and choose **Search**. You see the passages an agent would get, best first. It uses no chat model, so it is the quickest way to find out whether a document was read well.

If the right passage doesn't come up, ask in the words of the document, or split a knowledge base that covers too many subjects.

## Give it to agents

Tick it under **What it can use** in an agent's settings, or drop it on the agent's card on a [team's canvas](06-teams.md). An agent can have several and picks which to search. A team's lead has none, because it hands work over instead.

An agent decides by itself when to search. If it answers without looking, say so in its instructions: "Search your documents before you answer. If they don't have the answer, say so."

## Sources in the chat

The step above an answer says what was searched. Under the answer, **Sources** lists the documents that the search found, with their pages. Select one to read the passages, or to open the web page.

![An answer with its sources](images/51-sources.png)

The list comes from the search itself, so the model can't make one up. It shows what the agent was given. That isn't proof that each sentence of the answer is right, so check what matters.

When a deep agent hands a task to a helper that searches, the helper names its documents in its answer, but they aren't listed under **Sources**.

> [!NOTE]
> The passages that a search finds go to the agent's chat model, like the rest of the chat. With a hosted model, that means to its provider.

## What it can't do yet

Excel and PowerPoint files, whole websites, scans, and sharing a knowledge base with someone else.

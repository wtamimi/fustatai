# Chats and documents

## Start and find chats

Ask from **Home**, or open **Chats** and select an agent or a team. Chats groups them by category, and lists your earlier conversations under them. You can search the list, show only the ones that wait for you, or delete one.

![The Chats page, in dark mode](images/41-chats-dark.png)

Inside a chat, the clock at the top right shows earlier chats with the same agent, and **New chat** starts over.

## Write a message

Enter sends, and Shift+Enter starts a new line. Add images and PDFs with the paper clip, by dropping them on the box or by pasting. While the agent is writing, the send button becomes **Stop**. A chat works on one request at a time, so if it is open twice, the second one asks you to wait.

Some models think for minutes before their first word. If a model sends nothing at all for 4 minutes, the chat stops waiting and says so. Send your message again, or try another model.

## Follow the work

Between your message and the answer, each thing the agent did has a line: a skill it read, a tool it used, documents it searched, a task it handed over, a file it wrote. Open a line for the details.

![The steps, the answer and the plan beside them](images/w1-09-result.png)

The panel on the right shows what belongs to this chat:

- **Plan**: a deep agent's plan, with what is done, what it is doing and what waits for you.
- **Documents**: everything written in this chat.
- **Working with**: the agents it can hand work to.

The button at the top, such as "Plan 5/5 · 1 document", hides and shows the panel. On a phone it opens it.

When an agent searched its [knowledge](08-knowledge.md), **Sources** under the answer lists the documents. Select one to read the passages it was given.

If an agent asks before it uses a tool, answer on its card. [Tools and approvals](05-tools.md#you-decide) explains the choices. The message box waits until you have answered.

## Documents

When you ask for something to keep, such as a report, a table or a page, an agent can write it as a document. It opens beside the chat as soon as it is written.

![A document beside the chat](images/w2-06-result.png)

- **Read** and **Source** switch between the finished look and the text behind it.
- Ask for changes in the chat, and the agent writes a new version. The arrows step between **versions**.
- **Copy** and **Download** give you the file.

Agents can write Markdown, web pages (HTML), tables (CSV), SVG drawings and plain text or code. A web page runs sealed off: it can't see your account, your other chats or the rest of the app, and it can't load anything from the internet.

Documents belong to their chat, so deleting the chat deletes them too.

## Change your mind

Point at a message to see its buttons (on a phone they are always there):

- **Edit** your message and send it again. The agent answers the new one.
- **Write it again** asks for another answer to the same message.
- When a message has more than one version, arrows such as "1 of 2" step between them. Nothing is lost.

# Models

A model connection is one provider and one model, with its key. Every agent and team runs on one, and you can connect as many as you like, for example a fast, cheap model for simple agents and a stronger one for a deep agent.

## Connect a model

1. Go to **Models** and choose **Connect a model**.
2. **Provider**: OpenAI, Anthropic, Google Gemini, Groq, Ollama, or the [practice model](#the-practice-model). Choose OpenAI for any server that speaks OpenAI's API, such as a company gateway or vLLM.
3. **Name**: how you'll recognize it when you build an agent, such as "OpenAI".
4. **Model**: the model's exact id from your provider's list, for example `gpt-5-mini`.
5. **Key**: your API key from the provider. Ollama doesn't need one.
6. **Address**: leave it empty for the provider's own service. Fill it in for a server that speaks OpenAI's API, a proxy or Ollama, for example `http://localhost:11434`.
7. Choose **Connect**.

![Connecting an OpenAI model](images/05-connect-model.png)

Your key is stored encrypted and never shown again. When you edit a connection, the key field only says **Saved**. Leave it empty to keep that key. If you change the provider or the address, enter the key again, because a saved key only goes to the service it was entered for.

Each card shows how many agents and teams use the model. A model that is still in use can't be deleted: give those agents another model first.

![The Models page](images/06-models.png)

> [!NOTE]
> In these screenshots the address points at a local stand-in model (`http://127.0.0.1:9999/v1`), so that no real key was needed. For OpenAI itself, leave it empty.

## The practice model

**Practice, not a real model** is a script that behaves like a model. It needs no key and costs nothing, so you can see how FustatAI works before you connect a real one. It understands nothing, and every answer says so.

Try one of these with an agent that runs on it:

- "Use a tool", to see an agent ask before it acts
- "Write a report", "Make a table" or "Build a page", to see documents beside the chat
- "Answer slowly", to see Stop

To move your agents to a real model, open the practice connection, pick another provider and enter your key. Every agent that used it then uses the new one.

## Tips

- **Tools need a model that can use them.** Documents, skills, tools and teams all work through tool calls. Most hosted models support them; some small local models don't.
- **Deep agents and teams** plan and call tools many times in one answer, so they work best on a capable model.
- **Costs** come from your provider. A deep agent run can make dozens of model calls.

Next: [build an agent](03-agents.md).

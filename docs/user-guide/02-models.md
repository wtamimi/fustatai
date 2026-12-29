# Models

A model connection is one provider and one model, with its API key. Every agent and team runs on one, and you can connect as many as you like, for example a fast, cheap model for simple agents and a stronger one for a deep agent.

## Connect a model

1. Go to **Models** and choose **Connect a model**.
2. **Provider**: OpenAI, Anthropic, Google Gemini, Groq, Ollama, or the [practice model](#the-practice-model). Choose OpenAI for any server that speaks OpenAI's API, such as a company gateway or vLLM.
3. **Name**: how you'll recognize it when you build an agent, such as "Production model" or "Test model".
4. **Model ID**: pick one of the provider's latest models under the field, or type any other ID from its list.
5. **Endpoint**: where the provider answers. It is filled in for you. Change it for a proxy, your own server or Ollama on another computer.
6. **API key**: your key from the provider. Every new model needs one, except Ollama and the practice model.
7. Choose **Connect**.

![Connecting an OpenAI model](images/05-connect-model.png)

Models for [knowledge bases](08-knowledge.md#which-embedding-model) are of another kind, which finds passages instead of writing answers. Choose **For knowledge** at the top to connect one. The two kinds stay apart: an agent's list shows only models that can chat.

Your key is stored encrypted and never shown again. When you edit a connection, the **API key** field only says **Saved**. Leave it empty to keep that key. If you change the provider or the endpoint, enter the key again, because a saved key only goes to the service it was entered for.

Each card shows how many agents, teams and knowledge bases use the model. A model that is still in use can't be deleted: give those agents another model first.

![The Models page](images/06-models.png)

> [!NOTE]
> **Ollama on your own computer** needs no key of yours: the **API key** field starts with `ollama`, and you can leave it. Pull the model first, for example with `ollama pull qwen4`. **Ollama's cloud** needs your own: change the endpoint to `https://ollama.com`, enter a key from your Ollama account, and type a model ID from its cloud.
>
> The suggested models are the latest ones from December 2026. Providers add new ones all the time, and you can type those.

## The practice model

**Practice, not a real model** is a script that behaves like a model. It needs no key and costs nothing, so you can see how FustatAI works before you connect a real one. It understands nothing, and every answer says so.

Try one of these with an agent that runs on it:

- "Use a tool", to see an agent ask before it acts
- "Search for …", with a word from its documents, to see an agent use its [knowledge](08-knowledge.md)
- "Write a report", "Make a table" or "Build a page", to see documents beside the chat
- "Answer slowly", to see Stop

To move your agents to a real model, open the practice connection, pick another provider and enter your key. Every agent that used it then uses the new one.

## Tips

- **Tools need a model that can use them.** Documents, skills, tools and teams all work through tool calls. Most hosted models support them; some small local models don't.
- **Deep agents and teams** plan and call tools many times in one answer, so they work best on a capable model.
- **Costs** come from your provider. A deep agent run can make dozens of model calls.

Next: [build an agent](03-agents.md).

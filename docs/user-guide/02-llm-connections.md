# LLM connections

An LLM connection is one provider and one model, with its key. Every agent and orchestrator runs on one connection, and you can create as many as you like, for example a fast, cheap model for simple agents and a stronger one for a deep agent.

## Add a connection

1. Go to **Studio → LLM Connections** and choose **New LLM connection**.
2. **Name**: a name you'll recognize when you pick it in an agent, such as "OpenAI".
3. **Provider**: OpenAI or OpenAI-compatible, Anthropic, Google Gemini, Groq or Ollama.
4. **Model name**: the provider's model id, for example `gpt-5-mini`.
5. **Base URL**: leave it empty for the provider's normal API. Fill it in for an OpenAI-compatible server (such as a company gateway or vLLM), or for Ollama, for example `http://localhost:11434`.
6. **Secret key**: your API key from the provider. Ollama doesn't need one.
7. Choose **Add connection**.

![Adding an OpenAI connection](images/05-llm-connection-form.png)

Your key is stored on the server and never shown again in full. When you edit a connection, the key field shows only its last characters. Leave it empty to keep the saved key.

![The list of LLM connections](images/06-llm-connections-list.png)

> [!NOTE]
> In these screenshots the connection's base URL points at a local stand-in model (`http://127.0.0.1:9999/v1`) so that no real key was needed. For OpenAI itself, leave the base URL empty.

## Tips

- **Deep agents and orchestrators** plan and call tools many times in one answer. They work best on a capable model that handles tool calls well.
- **Costs** come from your provider. A deep agent run can make dozens of model calls.

Next: [build an agent](03-agents.md).

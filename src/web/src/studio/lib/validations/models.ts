import { z } from "zod";

interface Provider {
  value: string;
  label: string;
  hint?: string;
  /** Where it answers, in the form its library expects. The service keeps the same list, in llm_provider.py. */
  endpoint: string;
  /** Suggestions only: any other id can be typed. From each provider's own list of models, December 2026. */
  models: string[];
  /** Embedding models, for knowledge bases. Left out where the provider has none. */
  embeddings?: string[];
}

export const PROVIDERS: Provider[] = [
  {
    value: "openai", label: "OpenAI", hint: "Also for servers that speak OpenAI's API: change the endpoint below.",
    endpoint: "https://api.openai.com/v1", models: ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"],
    embeddings: ["text-embedding-3-small", "text-embedding-3-large"],
  },
  {
    value: "anthropic", label: "Anthropic",
    endpoint: "https://api.anthropic.com", models: ["claude-fable-5-2", "claude-opus-5-6", "claude-sonnet-5-6", "claude-haiku-5-5"],
  },
  {
    value: "google", label: "Google Gemini",
    endpoint: "https://generativelanguage.googleapis.com", models: ["gemini-helium", "gemini-4-neon", "gemini-4-carbon", "gemini-3.5-flash-lite"],
    embeddings: ["gemini-embedding-2", "gemini-embedding-001"],
  },
  {
    value: "groq", label: "Groq",
    endpoint: "https://api.groq.com", models: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"],
  },
  {
    value: "ollama", label: "Ollama", hint: "On your own computer, pull the model first. For Ollama's cloud, change the endpoint to https://ollama.com and enter your own API key.",
    endpoint: "http://localhost:11434", models: ["qwen4", "qwen3.8", "mimo-v2.6", "lfm3"],
    embeddings: ["embeddinggemma", "qwen3-embedding", "bge-m3"],
  },
  { value: "practice", label: "Practice, not a real model", hint: "It follows a script, so you can try FustatAI without an API key. It costs nothing.", endpoint: "", models: [], embeddings: [] },
];

export const findProvider = (value: string) => PROVIDERS.find((provider) => provider.value === value);

/** Older connections were saved with display names such as "OpenAI". */
export function normalizeProvider(value: string) {
  const key = value.toLowerCase();
  if (key.startsWith("ollama")) return "ollama";
  return key === "gemini" ? "google" : key;
}

/** The practice model has no id, key or endpoint to fill in. */
export const PRACTICE = "practice";

/** Filled in for a new Ollama model. Ollama ignores it on people's own computers, and its cloud needs a real one. */
export const OLLAMA_KEY = "ollama";

/** Ollama may have a key, but works without one. */
export const needsNoKey = (provider: string) => provider === "ollama" || provider === PRACTICE;

export const modelSchema = z.object({
  name: z.string().trim().min(1, "Give the connection a name").max(100, "Use at most 100 characters"),
  provider_name: z.string().min(1, "Pick a provider"),
  model_name: z.string().trim().min(1, "Add the model's ID").max(100, "Use at most 100 characters"),
  base_url: z.string().trim().max(255, "Use at most 255 characters").regex(/^https?:\/\/\S+$/, "Add an endpoint that starts with http:// or https://"),
});

export const practiceSchema = modelSchema.omit({ base_url: true });

import { z } from "zod";

export const PROVIDERS = [
  { value: "openai", label: "OpenAI", hint: "Also for servers that speak OpenAI's API: add their address below.", baseUrl: "" },
  { value: "anthropic", label: "Anthropic", baseUrl: "" },
  { value: "google", label: "Google Gemini", baseUrl: "" },
  { value: "groq", label: "Groq", baseUrl: "" },
  { value: "ollama", label: "Ollama", hint: "Runs on your own computer. It needs no key.", baseUrl: "http://localhost:11434" },
  { value: "practice", label: "Practice, not a real model", hint: "It follows a script, so you can try FustatAI without a key. It costs nothing.", baseUrl: "" },
];

/** Older connections were saved with display names such as "OpenAI". */
export function normalizeProvider(value: string) {
  const key = value.toLowerCase();
  if (key.startsWith("ollama")) return "ollama";
  return key === "gemini" ? "google" : key;
}

/** The practice model has no id, key or address to fill in. */
export const PRACTICE = "practice";

export const needsNoKey = (provider: string) => provider === "ollama" || provider === PRACTICE;

export const modelSchema = z.object({
  name: z.string().trim().min(1, "Give the connection a name").max(100, "Use at most 100 characters"),
  provider_name: z.string().min(1, "Pick a provider"),
  model_name: z.string().trim().min(1, "Add the model's id").max(100, "Use at most 100 characters"),
  base_url: z.string().trim().max(255, "Use at most 255 characters").regex(/^(https?:\/\/\S+)?$/, "Add an address that starts with http:// or https://, or leave it empty"),
});

import { z } from 'zod';

export const PROVIDERS = [
  { value: 'openai', label: 'OpenAI (or OpenAI-compatible with a base URL)' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'google', label: 'Google Gemini' },
  { value: 'groq', label: 'Groq' },
  { value: 'ollama', label: 'Ollama (local)' },
];

export const apiKeySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  provider_name: z.string().min(1, 'Provider is required'),
  model_name: z.string().min(1, 'Model name is required'),
  base_url: z.union([z.string().url('Please enter a valid URL'), z.literal('')]).optional(),
  secret_key: z.string().optional(),
});

export type ApiKeyFormData = z.infer<typeof apiKeySchema>;

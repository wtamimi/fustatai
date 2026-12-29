import { z } from "zod";

export const knowledgeSchema = z.object({
  name: z.string().trim().min(1, "Give it a name").max(100, "Use at most 100 characters"),
  description: z.string().trim().max(1024, "Use at most 1024 characters"),
  api_key_id: z.string().min(1, "Pick an embedding model"),
});

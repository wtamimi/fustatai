import { z } from "zod";

export const agentSchema = z.object({
  name: z.string().trim().min(1, "Give the agent a name").max(150, "Use at most 150 characters"),
  description: z.string().trim().min(1, "Say in a line what it does").max(1000, "Use at most 1000 characters"),
  role: z.string().trim().min(1, "Say who the agent is").max(500, "Use at most 500 characters"),
  task: z.string().trim().min(1, "Say what the agent has to do").max(2000, "Use at most 2000 characters"),
  instructions: z.string().trim().min(1, "Say how it should work").max(8000, "Use at most 8000 characters"),
  api_key_id: z.string().min(1, "Pick a model"),
});

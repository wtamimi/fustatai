import { z } from "zod";

export const teamSchema = z.object({
  name: z.string().trim().min(1, "Give the team a name").max(100, "Use at most 100 characters"),
  description: z.string().trim().min(1, "Say in a line what the team does").max(1000, "Use at most 1000 characters"),
  instructions: z.string().trim().min(1, "Say how the lead should hand out the work"),
  api_key_id: z.string().min(1, "Pick a model"),
});

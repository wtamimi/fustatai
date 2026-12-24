import { z } from "zod";

export const skillSchema = z.object({
  name: z.string().min(1, "Give the skill a name").max(64, "Use at most 64 characters")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and single hyphens, like meeting-notes"),
  description: z.string().trim().min(1, "Say what the skill does and when to use it").max(1024, "Use at most 1024 characters"),
});

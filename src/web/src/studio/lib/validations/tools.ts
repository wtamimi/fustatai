import { z } from "zod";

export const toolSchema = z.object({
  name: z.string().trim().min(1, "Give the tool a name").max(100, "Use at most 100 characters"),
  isLocal: z.boolean(),
  command: z.string(),
  url: z.string(),
}).superRefine((value, context) => {
  if (value.isLocal && !value.command.trim()) context.addIssue({ code: "custom", path: ["command"], message: "Add the command that starts it" });
  if (!value.isLocal && !/^https?:\/\/\S+$/.test(value.url.trim())) context.addIssue({ code: "custom", path: ["url"], message: "Add an address that starts with http:// or https://" });
});

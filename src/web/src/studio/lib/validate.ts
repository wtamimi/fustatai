import type { z } from "zod";

export type Errors = Record<string, string | undefined>;

/** The first message for each field, by field name; null when everything is fine. */
export function validate(schema: z.ZodTypeAny, value: unknown): Errors | null {
  const result = schema.safeParse(value);
  if (result.success) return null;
  const errors: Errors = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

import { z } from 'zod';

const stdioConfig = z.object({
  command: z.string().min(1, 'Command is required'),
  args: z.array(z.string()).optional(),
}).passthrough();

const httpConfig = z.object({
  url: z.string().url('url must be a valid URL'),
}).passthrough();

export const TRANSPORTS = ['stdio', 'streamable_http', 'sse'] as const;

export const mcpServerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional().nullable(),
  transport: z.enum(TRANSPORTS),
  mode: z.enum(['autonomous', 'supervised']),
  config_json: z.string(),
}).superRefine((value, ctx) => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value.config_json);
  } catch {
    ctx.addIssue({ code: 'custom', path: ['config_json'], message: 'Must be valid JSON' });
    return;
  }
  const schema = value.transport === 'stdio' ? stdioConfig : httpConfig;
  if (!schema.safeParse(parsed).success) {
    ctx.addIssue({
      code: 'custom',
      path: ['config_json'],
      message: value.transport === 'stdio'
        ? 'Needs "command" (string) and optionally "args" (array) and "env"'
        : 'Needs "url" and optionally "headers"',
    });
  }
});

export type McpServerFormValues = z.infer<typeof mcpServerSchema>;

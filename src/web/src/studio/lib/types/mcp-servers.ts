export type McpTransport = 'stdio' | 'streamable_http' | 'streamable-http' | 'http' | 'sse' | 'websocket';

/** stdio servers use command, args and env; HTTP servers use url and headers. */
export interface McpServerConfig {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  headers?: Record<string, string>;
}

export interface McpServer {
  id: string;
  name: string;
  description?: string | null;
  transport: McpTransport;
  mode: 'autonomous' | 'supervised';
  /** Put before the name of each of its actions. */
  tool_prefix: string;
  config_json: McpServerConfig;
  /** The service can't read the saved settings any more. */
  config_lost: boolean;
}

/** What the service sends instead of a secret. Sent back, it keeps what was saved. */
export const SAVED = '••••••••';

export type McpServerInput = Omit<McpServer, 'id' | 'config_lost'>;

export interface McpServerTool {
  tool_name: string;
  tool_description: string;
}

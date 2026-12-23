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
  config_json: McpServerConfig;
}

export interface McpServerFormValues {
  name: string;
  description?: string | null;
  transport: McpTransport;
  mode: 'autonomous' | 'supervised';
  config_json: string; // Will be stringified JSON
}

export interface McpServerTool {
  tool_name: string;
  tool_description: string;
}
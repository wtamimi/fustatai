import { apiClient } from './client';
import { McpServer, McpServerInput, McpServerTool } from '@/studio/lib/types/mcp-servers';

export const fetchMcpServers = async (): Promise<McpServer[]> => (await apiClient.get('/mcp-servers/')).data;

export const createMcpServer = async (data: McpServerInput): Promise<McpServer> => (await apiClient.post('/mcp-servers/', data)).data;

export const updateMcpServer = async (id: string, data: McpServerInput): Promise<McpServer> => (await apiClient.put(`/mcp-servers/${id}`, data)).data;

export const deleteMcpServer = async (id: string): Promise<void> => {
  await apiClient.delete(`/mcp-servers/${id}`);
};

export const fetchToolsByServerId = async (serverId: string): Promise<McpServerTool[]> => (await apiClient.get(`/mcp-servers/${serverId}/tools`)).data;

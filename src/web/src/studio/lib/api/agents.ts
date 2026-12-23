import { apiClient } from './client';
import { Agent, AgentDraft, CreateAgentRequest, UpdateAgentRequest } from '../types/agents';

export const agentsApi = {
  async getAll(): Promise<Agent[]> {
    const response = await apiClient.get<Agent[]>('/agents/');
    return response.data;
  },

  async getById(id: string): Promise<Agent> {
    const response = await apiClient.get<Agent>(`/agents/${id}`);
    return response.data;
  },

  async create(data: CreateAgentRequest): Promise<Agent> {
    const response = await apiClient.post<Agent>('/agents/', data);
    return response.data;
  },

  async update(id: string, data: UpdateAgentRequest): Promise<Agent> {
    const response = await apiClient.put<Agent>(`/agents/${id}`, data);
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/agents/${id}`);
  },

  /** Ask an LLM connection to draft an agent from a description. Nothing is saved. */
  async aiGenerate(user_prompt: string, api_key_id: string): Promise<AgentDraft> {
    const response = await apiClient.post<AgentDraft>('/agents/ai-generate', { user_prompt, api_key_id });
    return response.data;
  },
};

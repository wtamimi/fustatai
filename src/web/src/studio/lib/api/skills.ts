import { apiClient } from './client';
import { Skill, SkillInput, SkillTestResult } from '../types/skills';

export const skillsApi = {
  async getAll(): Promise<Skill[]> {
    return (await apiClient.get<Skill[]>('/skills/')).data;
  },
  async getById(id: string): Promise<Skill> {
    return (await apiClient.get<Skill>(`/skills/${id}`)).data;
  },
  async create(data: SkillInput): Promise<Skill> {
    return (await apiClient.post<Skill>('/skills/', data)).data;
  },
  async update(id: string, data: SkillInput): Promise<Skill> {
    return (await apiClient.put<Skill>(`/skills/${id}`, data)).data;
  },
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/skills/${id}`);
  },
  /** Import a SKILL.md file or a .zip of a skill folder. */
  async importFile(file: File): Promise<Skill> {
    const form = new FormData();
    form.append('file', file);
    return (await apiClient.post<Skill>('/skills/import', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
  },
  async test(id: string, apiKeyId: string, message: string): Promise<SkillTestResult> {
    return (await apiClient.post<SkillTestResult>(`/skills/${id}/test`, { api_key_id: apiKeyId, message })).data;
  },
  async skillMd(id: string): Promise<string> {
    return (await apiClient.get<string>(`/skills/${id}/skill-md`, { responseType: 'text' })).data;
  },
};

import { apiClient } from "./client";
import type { FoundPassage, KnowledgeBase, KnowledgeBaseInput, KnowledgeDocument } from "../types/knowledge";

const at = (id: string) => `/knowledge-bases/${id}`;

export const knowledgeApi = {
  getAll: async (): Promise<KnowledgeBase[]> => (await apiClient.get("/knowledge-bases/")).data,
  getById: async (id: string): Promise<KnowledgeBase> => (await apiClient.get(at(id))).data,
  create: async (data: KnowledgeBaseInput): Promise<KnowledgeBase> => (await apiClient.post("/knowledge-bases/", data)).data,
  update: async (id: string, data: KnowledgeBaseInput): Promise<KnowledgeBase> => (await apiClient.put(at(id), data)).data,
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(at(id));
  },
  /** What an agent would get for this question. */
  search: async (id: string, question: string): Promise<FoundPassage[]> => (await apiClient.post(`${at(id)}/search`, { question })).data,

  documents: async (id: string): Promise<KnowledgeDocument[]> => (await apiClient.get(`${at(id)}/documents`)).data,
  /** Refused for a name that is already there, unless replace is set. */
  upload: async (id: string, file: File, replace: boolean): Promise<KnowledgeDocument> => {
    const form = new FormData();
    form.append("file", file);
    return (await apiClient.post(`${at(id)}/documents`, form, { params: { replace }, headers: { "Content-Type": "multipart/form-data" } })).data;
  },
  addPage: async (id: string, url: string): Promise<KnowledgeDocument> => (await apiClient.post(`${at(id)}/pages`, { url })).data,
  /** Refreshes a web page, or tries again after a failure. */
  readAgain: async (id: string, documentId: string): Promise<KnowledgeDocument> => (await apiClient.post(`${at(id)}/documents/${documentId}/read`)).data,
  deleteDocument: async (id: string, documentId: string): Promise<void> => {
    await apiClient.delete(`${at(id)}/documents/${documentId}`);
  },
};

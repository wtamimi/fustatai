"use client";

import { useCallback, useEffect, useState } from "react";
import { apiErrorMessage } from "@/shared/api/client";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import { fetchMcpServers } from "@/studio/lib/api/mcp-servers";
import { skillsApi } from "@/studio/lib/api/skills";
import type { ApiKey } from "@/studio/lib/types/api-keys-2";
import type { KnowledgeBase } from "@/studio/lib/types/knowledge";
import type { McpServer } from "@/studio/lib/types/mcp-servers";
import type { Skill } from "@/studio/lib/types/skills";

export interface Library {
  /** Only those that can chat. */
  models: ApiKey[];
  skills: Skill[];
  tools: McpServer[];
  knowledge: KnowledgeBase[];
}

/** What agents and teams are built from. */
export function useLibrary() {
  const [library, setLibrary] = useState<Library | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [models, skills, tools, knowledge] = await Promise.all([apiKeysApi.getChatModels(), skillsApi.getAll(), fetchMcpServers(), knowledgeApi.getAll()]);
      setLibrary({ models, skills, tools, knowledge });
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load your skills, tools, knowledge and models"));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return { library, error };
}

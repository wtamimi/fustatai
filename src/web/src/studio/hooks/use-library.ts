"use client";

import { useCallback, useEffect, useState } from "react";
import { apiErrorMessage } from "@/shared/api/client";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { fetchMcpServers } from "@/studio/lib/api/mcp-servers";
import { skillsApi } from "@/studio/lib/api/skills";
import type { ApiKey } from "@/studio/lib/types/api-keys-2";
import type { McpServer } from "@/studio/lib/types/mcp-servers";
import type { Skill } from "@/studio/lib/types/skills";

export interface Library {
  models: ApiKey[];
  skills: Skill[];
  tools: McpServer[];
}

/** What agents and teams are built from. */
export function useLibrary() {
  const [library, setLibrary] = useState<Library | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [models, skills, tools] = await Promise.all([apiKeysApi.getApiKeys(), skillsApi.getAll(), fetchMcpServers()]);
      setLibrary({ models, skills, tools });
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load your skills, tools and models"));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return { library, error };
}

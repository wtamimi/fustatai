"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiErrorMessage } from "@/shared/api/client";
import { AgentTile, TeamTile } from "@/shared/brand/tiles";
import { agentsApi } from "@/studio/lib/api/agents";
import { getAllOrchestrators } from "@/studio/lib/api/orchestrators";
import type { Agent } from "@/studio/lib/types/agents";
import type { Orchestrator } from "@/studio/lib/types/orchestrator";

/** An agent or a team, as the pages that list or chat with them need it. */
export interface Assistant {
  id: string;
  name: string;
  description: string;
  kind: "standard" | "deep" | "team";
  /** A team without a picked tile shows its members' tiles. */
  icon: string | null;
  /** A team's agents or a deep agent's helpers. */
  members: { id: string; name: string; icon: string }[];
  published: boolean;
  category: string;
  href: string;
}

export const KIND_LABEL: Record<Assistant["kind"], string> = { standard: "Agent", deep: "Deep agent", team: "Team" };

export function kindLabel(assistant: Pick<Assistant, "kind" | "members">) {
  return assistant.kind === "team" ? `Team of ${assistant.members.length}` : KIND_LABEL[assistant.kind];
}

function fromAgent(agent: Agent): Assistant {
  return {
    id: agent.id, name: agent.name, description: agent.description, kind: agent.agent_type, icon: agent.icon,
    members: agent.sub_agents.map((s) => ({ id: s.sub_agent_id, name: s.sub_agent.name, icon: s.sub_agent.icon })),
    published: agent.publish_as_app, category: agent.app_type, href: `/studio/agents/${agent.id}`,
  };
}

export function fromTeam(team: Orchestrator): Assistant {
  return {
    id: team.id, name: team.name, description: team.description, kind: "team", icon: team.icon,
    members: team.agents.map((a) => ({ id: a.agent_id, name: a.agent.name, icon: a.agent.icon })).sort((a, b) => a.name.localeCompare(b.name)),
    published: team.publish_as_app, category: team.app_type, href: `/studio/teams/${team.id}`,
  };
}

interface AssistantsValue {
  /** null until they are loaded. */
  assistants: Assistant[] | null;
  agents: Agent[];
  teams: Orchestrator[];
  error: string | null;
  refresh: () => Promise<void>;
}

const AssistantsContext = createContext<AssistantsValue | null>(null);

/** The user's agents and teams, loaded once and shared by the pages. Call refresh() after a change. */
export function AssistantsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<{ agents: Agent[]; teams: Orchestrator[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [agents, teams] = await Promise.all([agentsApi.getAll(), getAllOrchestrators()]);
      setData({ agents, teams });
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not load your agents"));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo<AssistantsValue>(() => ({
    assistants: data && [...data.teams.map(fromTeam), ...data.agents.map(fromAgent)],
    agents: data?.agents ?? [], teams: data?.teams ?? [], error, refresh,
  }), [data, error, refresh]);

  return <AssistantsContext.Provider value={value}>{children}</AssistantsContext.Provider>;
}

export function useAssistants() {
  const context = useContext(AssistantsContext);
  if (!context) throw new Error("useAssistants must be used within an AssistantsProvider");
  return context;
}

export function AssistantTile({ assistant, className }: { assistant: Pick<Assistant, "kind" | "icon" | "members">; className?: string }) {
  return assistant.kind === "team"
    ? <TeamTile icon={assistant.icon} memberIcons={assistant.members.map((m) => m.icon)} className={className} />
    : <AgentTile icon={assistant.icon ?? "teal-star"} className={className} />;
}

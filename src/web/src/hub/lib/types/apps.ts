/** A published agent or orchestrator, reachable through the chat API by its id. */
export interface App {
  id: string;
  name: string;
  description: string;
  icon?: string;
  /** The Hub category, e.g. Productivity. */
  app_type: string;
  kind: "orchestrator" | "standard" | "deep";
  /** An orchestrator's agents, for its team tile. */
  agent_ids: string[];
}

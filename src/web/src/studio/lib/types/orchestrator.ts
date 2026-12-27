import { Agent, AgentSkill } from './agents';
import { ApiKey } from './api-keys-2';

export interface OrchestratorAgent {
  agent_id: string;
  agent: Agent;
}

/** Node positions saved by the designer. */
export interface OrchestratorLayout {
  nodes?: Record<string, { x: number; y: number }>;
}

export interface Orchestrator {
  id: string;
  name: string;
  description: string;
  instructions: string;
  publish_as_app: boolean;
  app_type: string;
  api_key_id: string;
  agents: OrchestratorAgent[];
  skills: AgentSkill[];
  layout: OrchestratorLayout;
  /** A preset tile; without one the team shows its agents' tiles. */
  icon: string | null;
  api_key: ApiKey;
}

export interface OrchestratorRequest {
  name: string;
  description: string;
  instructions: string;
  publish_as_app: boolean;
  app_type: string;
  api_key_id: string;
  agents: { agent_id: string }[];
  skills?: { skill_id: string }[];
  layout?: OrchestratorLayout;
  icon?: string | null;
}

export type CreateOrchestratorRequest = OrchestratorRequest;
export type UpdateOrchestratorRequest = OrchestratorRequest;

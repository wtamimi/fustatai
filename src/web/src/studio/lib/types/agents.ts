import { ApiKey } from './api-keys-2';
import { KnowledgeBaseSummary } from './knowledge';
import { McpServer } from './mcp-servers';
import { SkillSummary } from './skills';

export type AgentType = 'standard' | 'deep';

export interface AgentMcpServer {
  mcp_server_id: string;
  mcp_server: McpServer;
}

export interface AgentSkill {
  skill_id: string;
  skill: SkillSummary;
}

export interface AgentKnowledgeBase {
  knowledge_base_id: string;
  knowledge_base: KnowledgeBaseSummary;
}

export interface AgentSubAgent {
  sub_agent_id: string;
  sub_agent: { id: string; name: string; description?: string | null; agent_type: AgentType; icon: string };
}

export interface Agent {
  id: string;
  name: string;
  description: string;
  role: string;
  task: string;
  instructions: string;
  publish_as_app: boolean;
  app_type: string;
  agent_type: AgentType;
  settings: Record<string, unknown>;
  /** A preset tile, e.g. "teal-star". */
  icon: string;
  api_key_id: string;
  api_key: ApiKey;
  mcp_servers: AgentMcpServer[];
  skills: AgentSkill[];
  knowledge_bases: AgentKnowledgeBase[];
  sub_agents: AgentSubAgent[];
}

export interface AgentRequest {
  name: string;
  description: string;
  role: string;
  task: string;
  instructions: string;
  publish_as_app: boolean;
  app_type: string;
  agent_type: AgentType;
  settings?: Record<string, unknown>;
  icon?: string;
  api_key_id: string;
  mcp_servers: { mcp_server_id: string }[];
  skills: { skill_id: string }[];
  knowledge_bases: { knowledge_base_id: string }[];
  sub_agents: { sub_agent_id: string }[];
}

export type CreateAgentRequest = AgentRequest;
export type UpdateAgentRequest = AgentRequest;

/** What AI generate returns: a draft for the form, not a saved agent. */
export interface AgentDraft {
  name: string;
  description: string;
  role: string;
  task: string;
  instructions: string;
  agent_type: AgentType;
  mcp_server_ids: string[];
  skill_ids: string[];
  knowledge_base_ids: string[];
  sub_agent_ids: string[];
}

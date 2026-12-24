import type { Edge, Node } from "@xyflow/react";
import type { Agent } from "@/studio/lib/types/agents";
import type { McpServer } from "@/studio/lib/types/mcp-servers";
import type { Orchestrator } from "@/studio/lib/types/orchestrator";
import type { Skill } from "@/studio/lib/types/skills";

export type Kind = "root" | "agent" | "skill" | "mcp";

export interface DesignerNodeData extends Record<string, unknown> {
  kind: Kind;
  entityId: string;
  label: string;
  subtitle?: string;
  badge?: string;
  /** The orchestrator's agents, for its team tile. */
  memberIds?: string[];
}

export type DesignerNode = Node<DesignerNodeData, "entity">;

export const ROOT_ID = "root";
export const nodeId = (kind: Kind, id: string) => (kind === "root" ? ROOT_ID : `${kind}:${id}`);
export const edgeId = (source: string, target: string) => `${source}->${target}`;

/** Which connections make sense: the orchestrator uses agents and skills; agents use MCP servers and skills. */
export function canConnect(source?: Kind, target?: Kind): boolean {
  if (source === "root") return target === "agent" || target === "skill";
  if (source === "agent") return target === "mcp" || target === "skill";
  return false;
}

export interface Catalog {
  agents: Agent[];
  skills: Skill[];
  servers: McpServer[];
}

export function makeNode(kind: Kind, entityId: string, catalog: Catalog, orchestrator: Orchestrator, position: { x: number; y: number }): DesignerNode | null {
  let data: DesignerNodeData | null = null;
  if (kind === "root") {
    data = { kind, entityId, label: orchestrator.name, subtitle: "Orchestrator", badge: orchestrator.api_key?.model_name, memberIds: orchestrator.agents.map((a) => a.agent_id) };
  } else if (kind === "agent") {
    const agent = catalog.agents.find((a) => a.id === entityId);
    if (agent) data = { kind, entityId, label: agent.name, subtitle: agent.description, badge: agent.agent_type === "deep" ? "Deep agent" : "Agent" };
  } else if (kind === "skill") {
    const skill = catalog.skills.find((s) => s.id === entityId);
    if (skill) data = { kind, entityId, label: skill.name, subtitle: skill.description, badge: "Skill" };
  } else {
    const server = catalog.servers.find((s) => s.id === entityId);
    if (server) data = { kind, entityId, label: server.name, subtitle: server.description ?? undefined, badge: server.mode === "supervised" ? "MCP · needs approval" : "MCP" };
  }
  if (!data) return null;
  return { id: nodeId(kind, entityId), type: "entity", position, data, deletable: kind !== "root" };
}

/** Nodes and edges for an agent's own MCP servers and skills, placed under the agent. */
export function agentLinks(
  agent: Agent, agentNodeId: string, at: { x: number; y: number }, catalog: Catalog, orchestrator: Orchestrator,
  existing: Set<string>, saved: Record<string, { x: number; y: number }> = {},
): { nodes: DesignerNode[]; edges: Edge[] } {
  const nodes: DesignerNode[] = [];
  const edges: Edge[] = [];
  const link = (kind: Kind, entityId: string, fallback: { x: number; y: number }) => {
    const id = nodeId(kind, entityId);
    if (!existing.has(id)) {
      const node = makeNode(kind, entityId, catalog, orchestrator, saved[id] ?? fallback);
      if (!node) return;
      nodes.push(node);
      existing.add(id);
    }
    edges.push({ id: edgeId(agentNodeId, id), source: agentNodeId, target: id });
  };
  agent.mcp_servers.forEach((m, j) => link("mcp", m.mcp_server_id, { x: at.x - 60 + j * 170, y: at.y + 200 }));
  agent.skills.forEach((s, j) => link("skill", s.skill_id, { x: at.x - 60 + j * 170, y: at.y + 320 }));
  return { nodes, edges };
}

/** Build the canvas from what is saved: links from the database, positions from orchestrator.layout. */
export function buildGraph(orchestrator: Orchestrator, catalog: Catalog): { nodes: DesignerNode[]; edges: Edge[] } {
  const saved = orchestrator.layout?.nodes ?? {};
  const nodes: DesignerNode[] = [];
  const edges: Edge[] = [];
  const ids = new Set<string>();
  const add = (kind: Kind, entityId: string, fallback: { x: number; y: number }) => {
    const id = nodeId(kind, entityId);
    if (ids.has(id)) return id;
    const node = makeNode(kind, entityId, catalog, orchestrator, saved[id] ?? fallback);
    if (!node) return null;
    nodes.push(node);
    ids.add(id);
    return id;
  };

  add("root", orchestrator.id, { x: 400, y: 0 });
  const agentIds: string[] = [];
  (orchestrator.agents ?? []).forEach((link, i) => {
    const id = add("agent", link.agent_id, { x: 100 + i * 320, y: 200 });
    if (id) {
      edges.push({ id: edgeId(ROOT_ID, id), source: ROOT_ID, target: id });
      agentIds.push(link.agent_id);
    }
  });
  (orchestrator.skills ?? []).forEach((link, i) => {
    const id = add("skill", link.skill_id, { x: 100 + (agentIds.length + i) * 320, y: 200 });
    if (id) edges.push({ id: edgeId(ROOT_ID, id), source: ROOT_ID, target: id });
  });
  // Agents placed on the canvas but not connected to the orchestrator yet.
  for (const id of Object.keys(saved)) {
    if (id.startsWith("agent:")) {
      const entityId = id.slice("agent:".length);
      if (add("agent", entityId, saved[id]) && !agentIds.includes(entityId)) agentIds.push(entityId);
    }
  }
  for (const agentId of agentIds) {
    const agent = catalog.agents.find((a) => a.id === agentId);
    const agentNode = nodes.find((n) => n.id === nodeId("agent", agentId));
    if (!agent || !agentNode) continue;
    const extra = agentLinks(agent, agentNode.id, agentNode.position, catalog, orchestrator, ids, saved);
    nodes.push(...extra.nodes);
    edges.push(...extra.edges);
  }
  // Other placed nodes (skills, MCP servers) that aren't connected.
  for (const id of Object.keys(saved)) {
    const [kind, entityId] = id.split(":");
    if (kind === "skill" || kind === "mcp") add(kind, entityId, saved[id]);
  }
  return { nodes, edges };
}

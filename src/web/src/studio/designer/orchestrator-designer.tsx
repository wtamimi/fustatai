"use client";

import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { DragEvent, useCallback, useMemo, useState } from "react";
import {
  addEdge, Background, Connection, Controls, Edge, Handle, MiniMap, NodeProps, Panel, Position, ReactFlow,
  ReactFlowProvider, useEdgesState, useNodesState, useReactFlow,
} from "@xyflow/react";
import { BookOpenCheck, Bot, ExternalLink, Loader2, Network, Save, Server, X } from "lucide-react";
import { toast } from "sonner";
import { AgentTile, TeamTile } from "@/shared/brand/tiles";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/lib/utils";
import { apiErrorMessage } from "@/shared/api/client";
import { agentsApi } from "@/studio/lib/api/agents";
import { updateOrchestrator } from "@/studio/lib/api/orchestrators";
import type { Agent, AgentRequest } from "@/studio/lib/types/agents";
import type { Orchestrator } from "@/studio/lib/types/orchestrator";
import {
  agentLinks, buildGraph, canConnect, Catalog, DesignerNode, DesignerNodeData, edgeId, Kind, makeNode, nodeId, ROOT_ID,
} from "./graph";

const KIND_STYLE: Record<Kind, { icon: typeof Bot; className: string }> = {
  root: { icon: Network, className: "border-primary bg-card" },
  agent: { icon: Bot, className: "border-input bg-card" },
  skill: { icon: BookOpenCheck, className: "border-skill/40 bg-skill-soft" },
  mcp: { icon: Server, className: "border-primary/40 bg-accent" },
};

function EntityNode({ data, selected }: NodeProps<DesignerNode>) {
  const style = KIND_STYLE[data.kind];
  const Icon = style.icon;
  return (
    <div className={cn("w-56 rounded-lg border-2 px-3 py-2 shadow-sm", style.className, selected && "ring-2 ring-ring")}>
      {data.kind !== "root" && <Handle type="target" position={Position.Top} className="!h-3 !w-3" />}
      <div className="flex items-center gap-2.5">
        {data.kind === "root" ? (
          <TeamTile id={data.entityId} memberIds={data.memberIds ?? []} className="size-9" />
        ) : data.kind === "agent" ? (
          <AgentTile id={data.entityId} className="size-9" />
        ) : (
          <Icon className="h-4 w-4 shrink-0" />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{data.label}</p>
          {data.badge && <p className="truncate text-xs text-muted-foreground">{data.badge}</p>}
        </div>
      </div>
      {data.subtitle && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{data.subtitle}</p>}
      {(data.kind === "root" || data.kind === "agent") && <Handle type="source" position={Position.Bottom} className="!h-3 !w-3" />}
    </div>
  );
}

const nodeTypes = { entity: EntityNode };
const DRAG_TYPE = "application/x-fustat-node";

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

function agentBody(agent: Agent, mcpIds: string[], skillIds: string[]): AgentRequest {
  return {
    name: agent.name,
    description: agent.description ?? "",
    role: agent.role,
    task: agent.task,
    instructions: agent.instructions,
    publish_as_app: agent.publish_as_app,
    app_type: agent.app_type,
    agent_type: agent.agent_type,
    settings: agent.settings ?? {},
    api_key_id: agent.api_key_id,
    mcp_servers: mcpIds.map((id) => ({ mcp_server_id: id })),
    skills: skillIds.map((id) => ({ skill_id: id })),
    sub_agents: agent.sub_agents.map((s) => ({ sub_agent_id: s.sub_agent_id })),
  };
}

interface DesignerProps {
  orchestrator: Orchestrator;
  catalog: Catalog;
  onSaved: (orchestrator: Orchestrator, agents: Agent[]) => void;
}

function Designer({ orchestrator, catalog, onSaved }: DesignerProps) {
  const initial = useMemo(() => buildGraph(orchestrator, catalog), [orchestrator, catalog]);
  const [nodes, setNodes, onNodesChange] = useNodesState<DesignerNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initial.edges);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { screenToFlowPosition } = useReactFlow();

  const kindOf = useCallback((id: string | null | undefined) => nodes.find((n) => n.id === id)?.data.kind, [nodes]);

  const isValidConnection = useCallback(
    (c: Connection | Edge) => c.source !== c.target && canConnect(kindOf(c.source), kindOf(c.target)),
    [kindOf],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      if (!canConnect(kindOf(c.source), kindOf(c.target))) return;
      setEdges((eds) => addEdge({ ...c, id: edgeId(c.source, c.target) }, eds));
      setDirty(true);
    },
    [kindOf, setEdges],
  );

  const onDragOver = (event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const raw = event.dataTransfer.getData(DRAG_TYPE);
    if (!raw) return;
    const { kind, id } = JSON.parse(raw) as { kind: Kind; id: string };
    const newId = nodeId(kind, id);
    if (nodes.some((n) => n.id === newId)) {
      toast.info("That item is already on the canvas");
      return;
    }
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const node = makeNode(kind, id, catalog, orchestrator, position);
    if (!node) return;
    const added: DesignerNode[] = [node];
    const addedEdges: Edge[] = [];
    if (kind === "agent") {
      const agent = catalog.agents.find((a) => a.id === id);
      if (agent) {
        const extra = agentLinks(agent, newId, position, catalog, orchestrator, new Set(nodes.map((n) => n.id).concat(newId)));
        added.push(...extra.nodes);
        addedEdges.push(...extra.edges);
      }
    }
    setNodes((nds) => [...nds, ...added]);
    setEdges((eds) => [...eds, ...addedEdges]);
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const targetsOf = (source: string, kind: Kind) =>
        edges.filter((e) => e.source === source && kindOf(e.target) === kind).map((e) => (nodes.find((n) => n.id === e.target)!.data as DesignerNodeData).entityId);

      // Agents whose tools or skills changed on the canvas.
      const updatedAgents: Agent[] = [];
      for (const node of nodes.filter((n) => n.data.kind === "agent")) {
        const agent = catalog.agents.find((a) => a.id === node.data.entityId);
        if (!agent) continue;
        const mcpIds = targetsOf(node.id, "mcp");
        const skillIds = targetsOf(node.id, "skill");
        const unchanged = sameSet(mcpIds, agent.mcp_servers.map((m) => m.mcp_server_id)) && sameSet(skillIds, agent.skills.map((s) => s.skill_id));
        if (!unchanged) updatedAgents.push(await agentsApi.update(agent.id, agentBody(agent, mcpIds, skillIds)));
      }

      const layout = { nodes: Object.fromEntries(nodes.map((n) => [n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) }])) };
      const saved = await updateOrchestrator(orchestrator.id, {
        name: orchestrator.name,
        description: orchestrator.description ?? "",
        instructions: orchestrator.instructions,
        publish_as_app: orchestrator.publish_as_app,
        app_type: orchestrator.app_type,
        api_key_id: orchestrator.api_key_id,
        agents: targetsOf(ROOT_ID, "agent").map((id) => ({ agent_id: id })),
        skills: targetsOf(ROOT_ID, "skill").map((id) => ({ skill_id: id })),
        layout,
      });
      setDirty(false);
      toast.success(updatedAgents.length ? `Saved. ${updatedAgents.length} agent(s) updated too.` : "Saved");
      onSaved(saved, updatedAgents);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to save the design"));
    } finally {
      setSaving(false);
    }
  };

  const term = filter.toLowerCase();
  const palette: { title: string; kind: Kind; items: { id: string; name: string; hint?: string }[] }[] = [
    { title: "Agents", kind: "agent", items: catalog.agents.map((a) => ({ id: a.id, name: a.name, hint: a.agent_type === "deep" ? "deep" : undefined })) },
    { title: "Skills", kind: "skill", items: catalog.skills.map((s) => ({ id: s.id, name: s.name })) },
    { title: "MCP servers", kind: "mcp", items: catalog.servers.map((s) => ({ id: s.id, name: s.name })) },
  ];
  const selected = nodes.find((n) => n.id === selectedId);
  const editHref = (data: DesignerNodeData) =>
    data.kind === "agent" ? `/studio/agents/${data.entityId}` : data.kind === "skill" ? `/studio/skills/${data.entityId}` : data.kind === "mcp" ? "/studio/mcp-servers" : `/studio/orchestrators/${orchestrator.id}`;

  return (
    <div className="flex h-full min-h-0 overflow-hidden rounded-lg border">
      <aside className="flex w-64 shrink-0 flex-col border-r bg-muted/30">
        <div className="space-y-2 border-b p-3">
          <p className="text-xs text-muted-foreground">Drag items onto the canvas, then connect them: orchestrator → agents and skills, agent → MCP servers and skills.</p>
          <Input placeholder="Filter…" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8" />
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          {palette.map((group) => {
            const Icon = KIND_STYLE[group.kind].icon;
            const items = group.items.filter((i) => i.name.toLowerCase().includes(term));
            return (
              <div key={group.kind}>
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">{group.title}</h3>
                {items.length === 0 && <p className="text-xs text-muted-foreground">None</p>}
                <div className="space-y-1">
                  {items.map((item) => {
                    const onCanvas = nodes.some((n) => n.id === nodeId(group.kind, item.id));
                    return (
                      <div
                        key={item.id}
                        draggable={!onCanvas}
                        onDragStart={(e) => {
                          e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ kind: group.kind, id: item.id }));
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        className={cn(
                          "flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-sm",
                          onCanvas ? "opacity-50" : "cursor-grab active:cursor-grabbing",
                        )}
                        title={onCanvas ? "Already on the canvas" : "Drag onto the canvas"}
                      >
                        {group.kind === "agent" ? <AgentTile id={item.id} className="size-6" /> : <Icon className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate">{item.name}</span>
                        {item.hint && <Badge variant="outline" className="ml-auto text-[10px]">{item.hint}</Badge>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      <div className="relative min-w-0 flex-1" onDrop={onDrop} onDragOver={onDragOver}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={(changes) => {
            onNodesChange(changes);
            if ([...changes].some((c) => c.type === "position" || c.type === "remove")) setDirty(true);
          }}
          onEdgesChange={(changes) => {
            onEdgesChange(changes);
            if ([...changes].some((c) => c.type === "remove")) setDirty(true);
          }}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          onNodeClick={(_, node) => setSelectedId(node.id)}
          onPaneClick={() => setSelectedId(null)}
          deleteKeyCode={["Backspace", "Delete"]}
          defaultEdgeOptions={{ animated: true }}
          fitView
          fitViewOptions={{ maxZoom: 1, padding: "8%" }}
        >
          <Background />
          <Controls />
          <MiniMap pannable zoomable />
          <Panel position="top-right" className="flex items-center gap-2">
            {dirty && <span className="rounded bg-background/90 px-2 py-1 text-xs text-muted-foreground">Unsaved changes</span>}
            <Button size="sm" onClick={save} disabled={!dirty || saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save
            </Button>
          </Panel>
          {selected && (
            <Panel position="bottom-right" className="w-72 rounded-lg border bg-background p-3 shadow-md">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{selected.data.label}</p>
                  <p className="text-xs text-muted-foreground">{selected.data.badge ?? selected.data.subtitle}</p>
                </div>
                <button onClick={() => setSelectedId(null)} aria-label="Close"><X className="h-4 w-4" /></button>
              </div>
              {selected.data.subtitle && <p className="mb-3 text-xs text-muted-foreground">{selected.data.subtitle}</p>}
              {selected.data.kind === "agent" && (
                <p className="mb-3 text-xs text-muted-foreground">MCP servers and skills you connect to this agent change the agent itself, wherever it is used.</p>
              )}
              <Button asChild size="sm" variant="outline" className="w-full">
                <Link href={editHref(selected.data)}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open the form
                </Link>
              </Button>
              {selected.data.kind !== "root" && (
                <p className="mt-2 text-[11px] text-muted-foreground">Press Delete to take it off the canvas.</p>
              )}
            </Panel>
          )}
        </ReactFlow>
      </div>
    </div>
  );
}

export function OrchestratorDesigner(props: DesignerProps) {
  return (
    <ReactFlowProvider>
      <Designer {...props} />
    </ReactFlowProvider>
  );
}

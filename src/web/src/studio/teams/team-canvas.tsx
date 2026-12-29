"use client";

import "@xyflow/react/dist/style.css";
import { createContext, DragEvent, useContext, useEffect, useMemo, useState } from "react";
import {
  Background, BackgroundVariant, Controls, Edge, Handle, Node, NodeProps, Position, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow,
} from "@xyflow/react";
import { BookOpenCheck, LibraryBig, Plug } from "lucide-react";
import { AgentTile, TeamTile } from "@/shared/brand/tiles";
import { cn } from "@/shared/lib/utils";
import type { CapabilityKind } from "@/studio/builder/capabilities";

export const LEAD = "root";
export const agentNodeId = (id: string) => `agent:${id}`;
export type Positions = Record<string, { x: number; y: number }>;

/** What a card on the canvas shows. */
export interface CanvasCard {
  id: string;
  name: string;
  kind: string;
  description: string;
  icon: string | null;
  memberIcons?: string[];
  skills: string[];
  tools: string[];
  knowledge: string[];
}

export const DRAG_TYPE = "application/x-fustat-item";
export type DragItem = { kind: CapabilityKind; id: string };

const CanvasContext = createContext<{ cards: Map<string, CanvasCard>; selected: string; over: string | null }>({ cards: new Map(), selected: LEAD, over: null });

const HANDLE = "!size-3 !border-2 !border-primary !bg-card";

function CardNode({ id }: NodeProps) {
  const { cards, selected, over } = useContext(CanvasContext);
  const card = cards.get(id);
  if (!card) return null;
  const isLead = id === LEAD;
  return (
    <div className={cn("w-66 rounded-xl border-2 bg-card p-4 text-left shadow-sm", selected === id ? "border-primary" : "border-border", over === id && "ring-4 ring-ring/40")}>
      {!isLead && <Handle type="target" position={Position.Top} className={HANDLE} isConnectable={false} />}
      <div className="flex items-center gap-3">
        {card.memberIcons ? <TeamTile icon={card.icon} memberIcons={card.memberIcons} className="size-14" /> : <AgentTile icon={card.icon ?? "teal-star"} className="size-12" />}
        <div className="min-w-0">
          <p className="line-clamp-2 leading-snug font-medium">{card.name}</p>
          <p className={cn("text-sm", isLead ? "text-skill" : "text-muted-foreground")}>{card.kind}</p>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{card.description}</p>
      {card.skills.length + card.tools.length + card.knowledge.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-3">
          {card.skills.map((s) => <span key={s} className="inline-flex max-w-full items-center gap-1 rounded-full bg-skill-soft px-2 py-0.5 text-xs text-skill"><BookOpenCheck className="size-3 shrink-0" /><span className="truncate">{s}</span></span>)}
          {card.tools.map((t) => <span key={t} className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground"><Plug className="size-3 shrink-0" /><span className="truncate">{t}</span></span>)}
          {card.knowledge.map((k) => <span key={k} className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground"><LibraryBig className="size-3 shrink-0" /><span className="truncate">{k}</span></span>)}
        </div>
      )}
      {isLead && <Handle type="source" position={Position.Bottom} className={HANDLE} isConnectable={false} />}
    </div>
  );
}

const nodeTypes = { card: CardNode };
const GAP = 300;

/** Places the lead on top and its agents in rows of three below it. */
function defaultPosition(index: number, count: number) {
  const perRow = Math.min(3, count);
  const row = Math.floor(index / 3);
  const inRow = Math.min(perRow, count - row * 3);
  return { x: (index % 3 - (inRow - 1) / 2) * GAP, y: 270 + row * 260 };
}

interface TeamCanvasProps {
  cards: CanvasCard[];
  positions: Positions;
  /** Told where every card is, so that a save can store it. */
  onPlaces: (positions: Positions) => void;
  selected: string;
  dragging: DragItem | null;
  onSelect: (id: string) => void;
  onMove: (positions: Positions) => void;
  onRemove: (nodeId: string) => void;
  /** target is the card it was dropped on, if any. */
  onDropItem: (item: DragItem, target: string | null, position: { x: number; y: number }) => void;
}

function Canvas({ cards, positions, onPlaces, selected, dragging, onSelect, onMove, onRemove, onDropItem }: TeamCanvasProps) {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [over, setOver] = useState<string | null>(null);
  const ids = cards.map((c) => c.id).join();

  useEffect(() => {
    const members = ids.split(",").filter((id) => id !== LEAD);
    // Until someone moves a card, the whole team is laid out again when it changes.
    const untouched = ids.split(",").every((id) => !positions[id]);
    setNodes((before) => [LEAD, ...members].map((id) => {
      const existing = before.find((n) => n.id === id);
      // A card that joins others goes to the right of them.
      const others = before.filter((n) => n.id !== LEAD).map((n) => n.position);
      const beside = others.length ? { x: Math.max(...others.map((p) => p.x)) + GAP, y: Math.min(...others.map((p) => p.y)) } : defaultPosition(members.indexOf(id), members.length);
      const position = untouched
        ? (id === LEAD ? { x: 0, y: 0 } : defaultPosition(members.indexOf(id), members.length))
        : (existing?.position ?? positions[id] ?? (id === LEAD ? { x: 0, y: 0 } : beside));
      return { ...existing, id, type: "card", position, data: {}, deletable: id !== LEAD };
    }));
    // Show a card that was just added.
    const timer = setTimeout(() => fitView({ maxZoom: 1, padding: "4%", duration: 250 }), 60);
    return () => clearTimeout(timer);
    // positions only place cards that are new on the canvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, setNodes, fitView]);

  useEffect(() => {
    onPlaces(Object.fromEntries(nodes.map((n) => [n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) }])));
  }, [nodes, onPlaces]);

  const edges = useMemo<Edge[]>(() => cards.filter((c) => c.id !== LEAD).map((c) => ({ id: `${LEAD}->${c.id}`, source: LEAD, target: c.id, focusable: false, deletable: false })), [cards]);
  const context = useMemo(() => ({ cards: new Map(cards.map((c) => [c.id, c])), selected, over }), [cards, selected, over]);

  const cardUnder = (event: DragEvent) => (event.target as HTMLElement).closest<HTMLElement>(".react-flow__node")?.dataset.id ?? null;
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(null);
    const raw = event.dataTransfer.getData(DRAG_TYPE);
    if (raw) onDropItem(JSON.parse(raw), cardUnder(event), screenToFlowPosition({ x: event.clientX - 130, y: event.clientY - 40 }));
  };

  return (
    <CanvasContext.Provider value={context}>
      <div
        className="relative h-full bg-muted"
        onDrop={onDrop}
        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; if (dragging?.kind !== "agent") setOver(cardUnder(event)); }}
        onDragLeave={() => setOver(null)}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onNodeDragStop={(_, __, moved) => onMove(Object.fromEntries(moved.map((n) => [n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) }])))}
          onNodeClick={(_, node) => onSelect(node.id)}
          onPaneClick={() => onSelect(LEAD)}
          onNodesDelete={(gone) => gone.forEach((n) => onRemove(n.id))}
          nodesConnectable={false}
          deleteKeyCode={["Backspace", "Delete"]}
          minZoom={0.3}
          fitView
          fitViewOptions={{ maxZoom: 1, padding: "4%" }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.5} />
          <Controls showInteractive={false} orientation="horizontal" className="max-md:hidden!" />
        </ReactFlow>
        {(dragging || cards.length === 1) && (
          <div className="pointer-events-none absolute inset-x-6 bottom-16 mx-auto max-w-sm rounded-xl border-2 border-dashed border-primary/60 bg-accent/95 px-4 py-5 text-center font-medium text-accent-foreground">
            {!dragging ? "Add the agents this team needs" : dragging.kind === "agent" ? "Drop it anywhere to add it to the team" : dragging.kind === "skill" ? "Drop it on the lead or an agent" : "Drop it on the agent that should use it"}
          </div>
        )}
      </div>
    </CanvasContext.Provider>
  );
}

export function TeamCanvas(props: TeamCanvasProps) {
  return <ReactFlowProvider><Canvas {...props} /></ReactFlowProvider>;
}

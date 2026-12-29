"use client";

import Link from "next/link";
import { ReactNode, useState } from "react";
import { BookOpenCheck, FileText, Hand, LibraryBig, Plug, Plus, Search, X } from "lucide-react";
import { AgentTile } from "@/shared/brand/tiles";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/shared/ui/item";
import type { Agent } from "@/studio/lib/types/agents";
import type { KnowledgeBaseSummary } from "@/studio/lib/types/knowledge";
import type { McpServer } from "@/studio/lib/types/mcp-servers";
import type { Skill } from "@/studio/lib/types/skills";

export type CapabilityKind = "skill" | "tool" | "knowledge" | "agent" | "documents";

export interface Capability {
  kind: CapabilityKind;
  id: string;
  name: string;
  description?: string | null;
  /** One line on how the agent uses it. */
  note: string;
  icon?: string;
  asksFirst?: boolean;
}

export const fromSkill = (skill: Pick<Skill, "id" | "name" | "description">): Capability =>
  ({ kind: "skill", id: skill.id, name: skill.name, description: skill.description, note: "Skill, read when needed" });
export const fromTool = (tool: McpServer): Capability => ({
  kind: "tool", id: tool.id, name: tool.name, description: tool.description, asksFirst: tool.mode === "supervised",
  note: tool.mode === "supervised" ? "Tool, asks you first" : "Tool, runs on its own",
});
export const fromKnowledge = (knowledge: KnowledgeBaseSummary): Capability =>
  ({ kind: "knowledge", id: knowledge.id, name: knowledge.name, description: knowledge.description, note: "Knowledge, searched when needed" });
export const fromHelper = (agent: Pick<Agent, "id" | "name" | "icon"> & { description?: string | null }): Capability =>
  ({ kind: "agent", id: agent.id, name: agent.name, description: agent.description, note: "Agent, gets handed tasks", icon: agent.icon });

const ICONS = { skill: BookOpenCheck, tool: Plug, knowledge: LibraryBig, documents: FileText };

export function CapabilityIcon({ item, small }: { item: Pick<Capability, "kind" | "icon">; small?: boolean }) {
  if (item.kind === "agent") return <AgentTile icon={item.icon ?? "teal-star"} className={small ? "size-7" : "size-9"} />;
  const Icon = ICONS[item.kind];
  return <ItemMedia variant={item.kind === "skill" ? "skill" : "icon"} className={small ? "size-7" : undefined}><Icon /></ItemMedia>;
}

export function AsksFirst({ className }: { className?: string }) {
  return <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning", className)}><Hand className="size-3" /> Asks you first</span>;
}

/** One thing an agent or team has, with a way to take it off. */
export function CapabilityCard({ item, onRemove, action }: { item: Capability; onRemove?: () => void; action?: ReactNode }) {
  return (
    <Item variant="outline" size="sm" className="flex-nowrap">
      <CapabilityIcon item={item} />
      <ItemContent>
        <ItemTitle className="block truncate">{item.name}</ItemTitle>
        <ItemDescription className="line-clamp-1">{item.note}</ItemDescription>
      </ItemContent>
      <ItemActions>
        {action}
        {onRemove && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${item.name}`} title="Remove" onClick={onRemove}><X /></Button>}
      </ItemActions>
    </Item>
  );
}

const SECTION: Record<CapabilityKind, { title: string; empty: string; href: string; create: string }> = {
  skill: { title: "Skills", empty: "You have no skills yet.", href: "/studio/skills/new", create: "Write a skill" },
  tool: { title: "Tools", empty: "You have no tools yet.", href: "/studio/tools", create: "Connect a tool" },
  knowledge: { title: "Knowledge", empty: "You have no knowledge bases yet.", href: "/studio/knowledge", create: "New knowledge base" },
  agent: { title: "Agents", empty: "You have no other agents yet.", href: "/studio/agents/new", create: "New agent" },
  documents: { title: "", empty: "", href: "", create: "" },
};

interface AddDialogProps {
  title: string;
  description: string;
  groups: { kind: CapabilityKind; items: Capability[]; selected: string[] }[];
  onToggle: (kind: CapabilityKind, id: string, on: boolean) => void;
  trigger: ReactNode;
}

/** Ticks skills, tools, knowledge or agents on and off. Changes show at once behind it and are kept on Save. */
export function AddDialog({ title, description, groups, onToggle, trigger }: AddDialogProps) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const total = groups.reduce((sum, g) => sum + g.items.length, 0);
  return (
    <Dialog onOpenChange={() => setSearch("")}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="flex max-h-[85svh] flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {total > 6 && (
          <div className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
        )}
        <div className="-mx-2 min-h-0 flex-1 space-y-5 overflow-y-auto px-2">
          {groups.map(({ kind, items, selected }) => {
            const found = items.filter((i) => `${i.name} ${i.description ?? ""}`.toLowerCase().includes(term));
            if (term && !found.length) return null;
            const section = SECTION[kind];
            return (
              <section key={kind} aria-label={section.title}>
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-muted-foreground">{section.title}</h3>
                  <Link href={section.href} className="text-sm text-primary hover:underline">{section.create}</Link>
                </div>
                {!items.length && <p className="text-sm">{section.empty}</p>}
                <div className="space-y-1.5">
                  {found.map((item) => (
                    <Item key={item.id} asChild variant="outline" size="sm" className="cursor-pointer flex-nowrap hover:border-ring">
                      <label>
                        <Checkbox checked={selected.includes(item.id)} onCheckedChange={(on) => onToggle(kind, item.id, on === true)} aria-label={item.name} />
                        <CapabilityIcon item={item} small />
                        <ItemContent>
                          <ItemTitle className="block truncate">{item.name}</ItemTitle>
                          {item.description && <ItemDescription className="line-clamp-1">{item.description}</ItemDescription>}
                        </ItemContent>
                        {item.asksFirst && <AsksFirst className="max-sm:hidden" />}
                      </label>
                    </Item>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        <DialogFooter><DialogClose asChild><Button>Done</Button></DialogClose></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AddButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  return <Button type="button" variant="ghost" size="sm" className="text-primary" {...props}><Plus /> {children}</Button>;
}

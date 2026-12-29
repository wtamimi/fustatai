"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReactNode, useCallback, useMemo, useRef, useState } from "react";
import { GripVertical, Play } from "lucide-react";
import { toast } from "sonner";
import { HubChat } from "@/hub/chat/hub-chat";
import { apiErrorMessage } from "@/shared/api/client";
import { IconPicker } from "@/shared/brand/icon-picker";
import { AgentTile, TeamTile } from "@/shared/brand/tiles";
import { fromTeam, KIND_LABEL, useAssistants } from "@/shared/data/assistants";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { agentRequest } from "@/studio/agents/agent-builder";
import { BuilderHeader } from "@/studio/builder/builder-header";
import { AddButton, AddDialog, Capability, CapabilityCard, CapabilityIcon, CapabilityKind, fromHelper, fromKnowledge, fromSkill, fromTool } from "@/studio/builder/capabilities";
import { ModelSelect } from "@/studio/builder/model-select";
import { TryPanel } from "@/studio/builder/try-panel";
import { UseFromCode } from "@/studio/builder/use-from-code";
import type { Library } from "@/studio/hooks/use-library";
import { agentsApi } from "@/studio/lib/api/agents";
import { createOrchestrator, updateOrchestrator } from "@/studio/lib/api/orchestrators";
import type { Agent } from "@/studio/lib/types/agents";
import type { Orchestrator } from "@/studio/lib/types/orchestrator";
import { type Errors, validate } from "@/studio/lib/validate";
import { teamSchema } from "@/studio/lib/validations/teams";
import { agentNodeId, CanvasCard, DRAG_TYPE, DragItem, LEAD, Positions, TeamCanvas } from "./team-canvas";

export interface TeamDraft {
  name: string;
  description: string;
  instructions: string;
  icon: string | null;
  api_key_id: string;
  publish_as_app: boolean;
  app_type: string;
  agents: string[];
  skills: string[];
  /** Skills, tools and knowledge of agents that were changed here; they are saved on the agent itself. */
  changed: Record<string, { skills: string[]; tools: string[]; knowledge: string[] }>;
  positions: Positions;
}

export function teamDraft(team: Orchestrator): TeamDraft {
  return {
    name: team.name, description: team.description, instructions: team.instructions, icon: team.icon, api_key_id: team.api_key_id,
    publish_as_app: team.publish_as_app, app_type: team.app_type,
    agents: fromTeam(team).members.map((m) => m.id), skills: team.skills.map((s) => s.skill_id),
    changed: {}, positions: team.layout?.nodes ?? {},
  };
}

export function blankTeam(modelId: string): TeamDraft {
  return {
    name: "", description: "", instructions: "", icon: null, api_key_id: modelId, publish_as_app: false, app_type: "Productivity",
    agents: [], skills: [], changed: {}, positions: {},
  };
}

const flip = (ids: string[], id: string, on: boolean) => (on ? [...ids.filter((x) => x !== id), id] : ids.filter((x) => x !== id));

interface TeamBuilderProps {
  team?: Orchestrator;
  initial: TeamDraft;
  library: Library;
}

/** A team on a canvas: what to add on the left, the lead and its agents in the middle, the selected one on the right. */
export function TeamBuilder({ team, initial, library }: TeamBuilderProps) {
  const router = useRouter();
  const { agents, assistants, refresh } = useAssistants();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(LEAD);
  const [dragging, setDragging] = useState<DragItem | null>(null);
  const [search, setSearch] = useState("");
  /** The chat is loaded when it is first opened. */
  const [trying, setTrying] = useState<boolean | null>(null);
  const tryButton = useRef<HTMLButtonElement>(null);
  const places = useRef<Positions>({});
  const keepPlaces = useCallback((positions: Positions) => { places.current = positions; }, []);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  const set = (change: Partial<TeamDraft>) => {
    setDraft((before) => ({ ...before, ...change }));
    setErrors((before) => ({ ...before, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) }));
  };
  const linksOf = (agent: Agent) => draft.changed[agent.id] ?? { skills: agent.skills.map((s) => s.skill_id), tools: agent.mcp_servers.map((m) => m.mcp_server_id), knowledge: agent.knowledge_bases.map((k) => k.knowledge_base_id) };
  const members = draft.agents.map((id) => agents.find((a) => a.id === id)).filter((a) => a !== undefined);
  const current = members.find((a) => agentNodeId(a.id) === selected);
  const name = draft.name || "New team";
  const memberIcons = members.map((m) => m.icon);

  /** Gives a skill, tool, knowledge base or agent to the lead or to one of its agents, or takes it back. */
  const assign = (target: string, kind: CapabilityKind, id: string, on: boolean) => {
    if (kind === "agent") {
      set({ agents: flip(draft.agents, id, on) });
      if (!on && selected === agentNodeId(id)) setSelected(LEAD);
      return;
    }
    const agent = members.find((a) => agentNodeId(a.id) === target);
    if (!agent) {
      if (kind === "tool") toast.info("Tools go on an agent", { description: "The lead hands work over instead of calling tools." });
      else if (kind === "knowledge") toast.info("Knowledge goes on an agent", { description: "The lead hands work over instead of searching." });
      else set({ skills: flip(draft.skills, id, on) });
      return;
    }
    const links = linksOf(agent);
    const part = kind === "skill" ? "skills" : kind === "tool" ? "tools" : "knowledge";
    const next = { ...links, [part]: flip(links[part], id, on) };
    set({ changed: { ...draft.changed, [agent.id]: next } });
  };

  const drop = (item: DragItem, target: string | null, position: { x: number; y: number }) => {
    setDragging(null);
    if (item.kind === "agent") {
      if (draft.agents.includes(item.id)) return;
      set({ agents: [...draft.agents, item.id], positions: { ...draft.positions, [agentNodeId(item.id)]: { x: Math.round(position.x), y: Math.round(position.y) } } });
      setSelected(agentNodeId(item.id));
    } else if (target) {
      assign(target, item.kind, item.id, true);
      if (item.kind === "skill" || target !== LEAD) setSelected(target);
    } else {
      toast.info(item.kind === "skill" ? "Drop it on the lead or an agent" : "Drop it on the agent that should use it");
    }
  };

  const save = async (change: Partial<TeamDraft> = {}, done?: string) => {
    const next = { ...draft, ...change };
    const problems = validate(teamSchema, next);
    if (problems) {
      setErrors(problems);
      setSelected(LEAD);
      toast.error("Some fields still need an answer", { description: Object.values(problems)[0] });
      return false;
    }
    setSaving(true);
    try {
      for (const agent of members) {
        const links = next.changed[agent.id];
        if (!links) continue;
        await agentsApi.update(agent.id, {
          ...agentRequest(agent),
          skills: links.skills.map((skill_id) => ({ skill_id })),
          mcp_servers: links.tools.map((mcp_server_id) => ({ mcp_server_id })),
          knowledge_bases: links.knowledge.map((knowledge_base_id) => ({ knowledge_base_id })),
        });
      }
      const { agents: agentIds, skills, positions, changed, ...fields } = next;
      const onCanvas = [LEAD, ...agentIds.map(agentNodeId)];
      const body = {
        ...fields,
        agents: agentIds.map((agent_id) => ({ agent_id })),
        skills: skills.map((skill_id) => ({ skill_id })),
        layout: { nodes: Object.fromEntries(Object.entries({ ...places.current, ...positions }).filter(([id]) => onCanvas.includes(id))) },
      };
      const result = team ? await updateOrchestrator(team.id, body) : await createOrchestrator(body);
      const also = agentIds.filter((id) => changed[id]).length;
      toast.success(done ?? "Saved", also ? { description: `${also} ${also === 1 ? "agent was" : "agents were"} changed too.` } : undefined);
      const clean = { ...next, changed: {} };
      setDraft(clean);
      setSaved(clean);
      await refresh();
      if (!team) router.replace(`/studio/teams/${result.id}`);
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the team"), { duration: 12_000 });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const nameOf = (list: { id: string; name: string }[], ids: string[]) => list.filter((x) => ids.includes(x.id)).map((x) => x.name);
  const cards: CanvasCard[] = [
    {
      id: LEAD, name, kind: "Lead", icon: draft.icon, memberIcons, tools: [], knowledge: [], skills: nameOf(library.skills, draft.skills),
      description: draft.description || "Reads the request, hands out the work and puts the answers together",
    },
    ...members.map((a) => ({
      id: agentNodeId(a.id), name: a.name, kind: KIND_LABEL[a.agent_type], icon: a.icon, description: a.description,
      skills: nameOf(library.skills, linksOf(a).skills), tools: nameOf(library.tools, linksOf(a).tools), knowledge: nameOf(library.knowledge, linksOf(a).knowledge),
    })),
  ];

  const term = search.trim().toLowerCase();
  const palette: { title: string; items: Capability[] }[] = [
    { title: "Agents", items: agents.map(fromHelper) },
    { title: "Skills", items: library.skills.map(fromSkill) },
    { title: "Tools", items: library.tools.map(fromTool) },
    { title: "Knowledge", items: library.knowledge.map(fromKnowledge) },
  ].map((g) => ({ ...g, items: g.items.filter((i) => i.name.toLowerCase().includes(term)) }));

  const list = (title: string, kind: CapabilityKind, all: Capability[], ids: string[], target: string, empty: string, add: string): ReactNode => (
    <section aria-label={title}>
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="font-medium">{title}</h3>
        <AddDialog title={add} description={target === LEAD ? "Changes are kept when you save the team." : "This changes the agent itself, wherever it is used."} onToggle={(k, id, on) => assign(target, k, id, on)} groups={[{ kind, items: all, selected: ids }]} trigger={<AddButton aria-label={add}>Add</AddButton>} />
      </div>
      {ids.length === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
      <div className="space-y-2">{all.filter((i) => ids.includes(i.id)).map((i) => <CapabilityCard key={i.id} item={i} onRemove={() => assign(target, kind, i.id, false)} action={kind === "agent" ? <Button variant="ghost" size="sm" onClick={() => setSelected(agentNodeId(i.id))}>Open</Button> : undefined} />)}</div>
    </section>
  );

  const lead = (
    <>
      <div className="flex items-center gap-4">
        <IconPicker value={draft.icon} onChange={(icon) => set({ icon })} memberIcons={memberIcons} className="size-14" />
        <div className="min-w-0"><h2 className="truncate font-medium">{name}</h2><p className="text-sm text-skill">Lead of the team</p></div>
      </div>
      <Field label="Name" error={errors.name}>
        {(control) => <Input {...control} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Proposal Lead" />}
      </Field>
      <Field label="Description" error={errors.description} hint="Shown on its card.">
        {(control) => <Textarea {...control} value={draft.description} onChange={(e) => set({ description: e.target.value })} placeholder="Takes a tender from requirements to a first draft" className="min-h-16 field-sizing-content" />}
      </Field>
      {list("Agents", "agent", agents.map((a) => ({ ...fromHelper(a), note: KIND_LABEL[a.agent_type] })), draft.agents, LEAD, "None yet. Drag one onto the canvas, or add it here.", "Add agents")}
      <Field label="How it hands out the work" error={errors.instructions} hint="Who does what, in which order, and what to put in the final answer.">
        {(control) => (
          <Textarea {...control} value={draft.instructions} onChange={(e) => set({ instructions: e.target.value })} className="max-h-96 min-h-36 field-sizing-content"
            placeholder={"1. Send the tender to the RFP Analyst first.\n2. Pass its requirements to the Proposal Writer.\n3. Check that every mandatory requirement is answered."} />
        )}
      </Field>
      {list("Skills", "skill", library.skills.map(fromSkill), draft.skills, LEAD, "None. The lead can work without any.", "Add skills")}
      <Field label="Model" error={errors.api_key_id}>
        {(control) => <ModelSelect {...control} models={library.models} value={draft.api_key_id} onChange={(api_key_id) => set({ api_key_id })} className="w-full" />}
      </Field>
      {team && <UseFromCode id={team.id} />}
    </>
  );

  const member = current && (
    <>
      <div className="flex items-center gap-4">
        <AgentTile icon={current.icon} className="size-14" />
        <div className="min-w-0"><h2 className="font-medium">{current.name}</h2><p className="text-sm text-muted-foreground">{KIND_LABEL[current.agent_type]}</p></div>
      </div>
      <p className="text-sm text-muted-foreground">{current.description}</p>
      <div>
        <h3 className="mb-1 font-medium">What it gets from the lead</h3>
        <p className="text-sm text-muted-foreground">A task the lead writes for it. It doesn&apos;t see your chat, so the lead has to pass on what it needs.</p>
      </div>
      {list("Skills", "skill", library.skills.map(fromSkill), linksOf(current).skills, selected, "None yet. Drop one on the card, or add it here.", "Add skills")}
      {list("Tools", "tool", library.tools.map(fromTool), linksOf(current).tools, selected, "None yet. Drop one on the card, or add it here.", "Add tools")}
      {list("Knowledge", "knowledge", library.knowledge.map(fromKnowledge), linksOf(current).knowledge, selected, "None yet. Drop one on the card, or add it here.", "Add knowledge")}
      <div>
        <h3 className="mb-1 font-medium">Model</h3>
        <p className="text-sm text-muted-foreground">{current.api_key?.name}, {current.api_key?.model_name}</p>
      </div>
      <div className="space-y-2">
        <Button asChild variant="outline" className="w-full"><Link href={`/studio/agents/${current.id}`}>Edit this agent</Link></Button>
        <Button variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={() => assign(LEAD, "agent", current.id, false)}>Remove from team</Button>
      </div>
    </>
  );

  return (
    <div className="relative flex h-full min-h-0">
      <BuilderHeader
        tile={<TeamTile icon={draft.icon} memberIcons={memberIcons} className="size-9" />}
        name={name}
        id={team?.id ?? null}
        published={saved.publish_as_app}
        category={draft.app_type}
        dirty={dirty || !team}
        atRisk={dirty}
        saving={saving}
        onSave={() => save()}
        onPublish={(publish_as_app, app_type) => save({ publish_as_app, app_type }, publish_as_app ? `${name} is published` : `${name} is no longer published`)}
        actions={team && (
          <Button ref={tryButton} variant="outline" aria-label="Try the team" aria-expanded={!!trying} onClick={() => setTrying(!trying)}><Play /> <span className="max-md:hidden">Try the team</span></Button>
        )}
      />

      <aside aria-label="Things to add" className="flex w-60 shrink-0 flex-col border-r max-lg:hidden">
        <div className="space-y-3 border-b p-4">
          <h2 className="font-medium">Drag onto the canvas</h2>
          <Input aria-label="Find an agent, skill, tool or knowledge" placeholder="Find" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          {palette.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h3 className="mb-2 text-sm text-muted-foreground">{group.title}</h3>
              {!group.items.length && <p className="text-sm text-muted-foreground">None</p>}
              <div className="space-y-1.5">
                {group.items.map((item) => {
                  const used = item.kind === "agent" && draft.agents.includes(item.id);
                  const where = current?.name ?? "the lead";
                  return (
                    // Not a real button: Firefox doesn't let people drag those.
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={used ? -1 : 0}
                      aria-disabled={used}
                      draggable={!used}
                      title={used ? "Already in the team" : item.kind === "agent" ? "Drag it onto the canvas, or click to add it" : `Drag it onto a card, or click to give it to ${where}`}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ kind: item.kind, id: item.id }));
                        e.dataTransfer.effectAllowed = "move";
                        setDragging({ kind: item.kind, id: item.id });
                      }}
                      onDragEnd={() => setDragging(null)}
                      onClick={() => !used && assign(selected, item.kind, item.id, true)}
                      onKeyDown={(e) => {
                        if (used || (e.key !== "Enter" && e.key !== " ")) return;
                        e.preventDefault();
                        assign(selected, item.kind, item.id, true);
                      }}
                      className={cn("group flex w-full items-center gap-2.5 rounded-lg border bg-card p-2 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", used ? "opacity-50" : "cursor-grab hover:border-ring active:cursor-grabbing")}
                    >
                      <CapabilityIcon item={item} small />
                      <span className="line-clamp-2 min-w-0 flex-1 leading-snug">{item.name}</span>
                      {!used && <GripVertical className="size-4 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:flex-row">
        <div className="h-[38svh] shrink-0 md:h-auto md:min-w-0 md:flex-1">
          <TeamCanvas
            cards={cards}
            positions={draft.positions}
            onPlaces={keepPlaces}
            selected={current ? selected : LEAD}
            dragging={dragging}
            onSelect={setSelected}
            onMove={(moved) => set({ positions: { ...draft.positions, ...moved } })}
            onRemove={(nodeId) => assign(LEAD, "agent", nodeId.replace("agent:", ""), false)}
            onDropItem={drop}
          />
        </div>
        <aside aria-label="Settings" className="min-h-0 flex-1 space-y-6 overflow-y-auto border-t p-5 md:w-80 md:flex-none md:border-t-0 md:border-l xl:w-88">
          {member ?? lead}
        </aside>
      </div>

      {team && trying !== null && (
        <TryPanel
          overlay
          title={`Try ${saved.name}`}
          note={dirty ? "Runs the saved version. Save to try your changes." : "Runs the saved version"}
          open={trying}
          onHide={() => { setTrying(false); tryButton.current?.focus(); }}
        >
          <HubChat assistantId={team.id} assistant={assistants?.find((a) => a.id === team.id)} compact />
        </TryPanel>
      )}
    </div>
  );
}

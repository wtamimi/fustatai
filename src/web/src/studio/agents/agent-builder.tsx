"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { HubChat } from "@/hub/chat/hub-chat";
import { apiErrorMessage } from "@/shared/api/client";
import { IconPicker } from "@/shared/brand/icon-picker";
import { AgentTile } from "@/shared/brand/tiles";
import { useAssistants } from "@/shared/data/assistants";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Switch } from "@/shared/ui/switch";
import { Textarea } from "@/shared/ui/textarea";
import { BuilderHeader } from "@/studio/builder/builder-header";
import { AddButton, AddDialog, CapabilityCard, CapabilityKind, fromHelper, fromKnowledge, fromSkill, fromTool } from "@/studio/builder/capabilities";
import { ModelSelect } from "@/studio/builder/model-select";
import { SplitView } from "@/studio/builder/split-view";
import { UseFromCode } from "@/studio/builder/use-from-code";
import type { Library } from "@/studio/hooks/use-library";
import { agentsApi } from "@/studio/lib/api/agents";
import type { Agent, AgentRequest, AgentType } from "@/studio/lib/types/agents";
import { type Errors, validate } from "@/studio/lib/validate";
import { agentSchema } from "@/studio/lib/validations/agents";

export function agentRequest(agent: Agent): AgentRequest {
  return {
    name: agent.name, description: agent.description ?? "", role: agent.role, task: agent.task, instructions: agent.instructions,
    publish_as_app: agent.publish_as_app, app_type: agent.app_type, agent_type: agent.agent_type, settings: agent.settings ?? {},
    icon: agent.icon, api_key_id: agent.api_key_id,
    mcp_servers: agent.mcp_servers.map((m) => ({ mcp_server_id: m.mcp_server_id })),
    skills: agent.skills.map((s) => ({ skill_id: s.skill_id })),
    knowledge_bases: agent.knowledge_bases.map((k) => ({ knowledge_base_id: k.knowledge_base_id })),
    sub_agents: agent.sub_agents.map((s) => ({ sub_agent_id: s.sub_agent_id })),
  };
}

/** A new agent before anything is filled in. Documents are on: most models can use tools. */
export function blankAgent(type: AgentType, icon: string, modelId: string): AgentRequest {
  return {
    name: "", description: "", role: "", task: "", instructions: "", publish_as_app: false, app_type: "Productivity", agent_type: type,
    settings: { documents: true }, icon, api_key_id: modelId, mcp_servers: [], skills: [], knowledge_bases: [], sub_agents: [],
  };
}

const PROSE_FIELD = "min-h-0 field-sizing-content resize-none border-0 border-b border-primary/60 rounded-b-none bg-accent/60 text-base leading-relaxed shadow-none md:text-lg dark:bg-accent/40";

interface AgentBuilderProps {
  /** The saved agent, or nothing when this one is new. */
  agent?: Agent;
  initial: AgentRequest;
  library: Library;
}

/** An agent's settings on the left and a chat with its saved version on the right. */
export function AgentBuilder({ agent, initial, library }: AgentBuilderProps) {
  const router = useRouter();
  const { agents, assistants, refresh } = useAssistants();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  const set = (change: Partial<AgentRequest>) => {
    setDraft((before) => ({ ...before, ...change }));
    setErrors((before) => ({ ...before, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) }));
  };

  const isDeep = draft.agent_type === "deep";
  const skillIds = draft.skills.map((s) => s.skill_id);
  const toolIds = draft.mcp_servers.map((m) => m.mcp_server_id);
  const knowledgeIds = draft.knowledge_bases.map((k) => k.knowledge_base_id);
  const helperIds = draft.sub_agents.map((s) => s.sub_agent_id);
  const helpers = agents.filter((a) => a.agent_type !== "deep" && a.id !== agent?.id);

  const toggle = (kind: CapabilityKind, id: string, on: boolean) => {
    const next = (ids: string[]) => (on ? [...ids.filter((x) => x !== id), id] : ids.filter((x) => x !== id));
    if (kind === "skill") set({ skills: next(skillIds).map((skill_id) => ({ skill_id })) });
    else if (kind === "tool") set({ mcp_servers: next(toolIds).map((mcp_server_id) => ({ mcp_server_id })) });
    else if (kind === "knowledge") set({ knowledge_bases: next(knowledgeIds).map((knowledge_base_id) => ({ knowledge_base_id })) });
    else set({ sub_agents: next(helperIds).map((sub_agent_id) => ({ sub_agent_id })) });
  };

  const using = [
    ...library.skills.filter((s) => skillIds.includes(s.id)).map(fromSkill),
    ...library.tools.filter((t) => toolIds.includes(t.id)).map(fromTool),
    ...library.knowledge.filter((k) => knowledgeIds.includes(k.id)).map(fromKnowledge),
    ...(isDeep ? helpers.filter((h) => helperIds.includes(h.id)).map(fromHelper) : []),
  ];

  const save = async (change: Partial<AgentRequest> = {}, done?: string) => {
    const body = { ...draft, ...change };
    if (body.agent_type !== "deep") body.sub_agents = [];
    const problems = validate(agentSchema, body);
    if (problems) {
      setErrors(problems);
      toast.error("Some fields still need an answer", { description: Object.values(problems)[0] });
      return false;
    }
    setSaving(true);
    try {
      const result = agent ? await agentsApi.update(agent.id, body) : await agentsApi.create(body);
      toast.success(done ?? "Saved");
      setDraft(body);
      setSaved(body);
      await refresh();
      if (!agent) router.replace(`/studio/agents/${result.id}`);
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the agent"), { duration: 12_000 });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const name = draft.name || "New agent";
  const settings = (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-6 md:px-8">
      {!agent && initial.name && <Alert><AlertDescription>This is a draft. Change what you like, then save it to try it.</AlertDescription></Alert>}

      <section aria-label="Name" className="flex items-start gap-5">
        <IconPicker value={draft.icon ?? null} onChange={(icon) => icon && set({ icon })} className="size-18" />
        <div className="min-w-0 flex-1 space-y-4">
          <Field label="Name" error={errors.name}>
            {(control) => <Input {...control} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Market Research Analyst" />}
          </Field>
          <Field label="Description" error={errors.description} hint="Shown on its card. A team lead or deep agent also reads it to decide what to hand over.">
            {(control) => <Textarea {...control} value={draft.description} onChange={(e) => set({ description: e.target.value })} placeholder="Sizes a market and profiles the main players, with sources" className="min-h-16 field-sizing-content" />}
          </Field>
        </div>
      </section>

      <section aria-labelledby="who" className="space-y-4">
        <h2 id="who" className="text-lg font-medium">Who it is</h2>
        <Field label="Your role is…" error={errors.role}>
          {(control) => <Textarea {...control} rows={1} value={draft.role} onChange={(e) => set({ role: e.target.value })} placeholder="a senior market research analyst who advises founders" className={PROSE_FIELD} />}
        </Field>
        <Field label="Your task is…" error={errors.task} hint={<>It reads both as one sentence each, like &ldquo;Your role is a data analyst who works with sales figures.&rdquo;</>}>
          {(control) => <Textarea {...control} rows={1} value={draft.task} onChange={(e) => set({ task: e.target.value })} placeholder="to size a market and show where a newcomer could win" className={PROSE_FIELD} />}
        </Field>
      </section>

      <section aria-label="How it works">
        <Field label={<span className="text-lg">How it works</span>} error={errors.instructions} hint="The steps, limits and style it follows every time. Markdown works.">
          {(control) => (
            <Textarea
              {...control}
              value={draft.instructions}
              onChange={(e) => set({ instructions: e.target.value })}
              placeholder={"1. Read the whole request before you start.\n2. List what you found, with a source for every fact.\n3. Say what you could not find. Never fill a gap with a guess."}
              className="max-h-[28rem] min-h-48 field-sizing-content leading-relaxed"
            />
          )}
        </Field>
      </section>

      <section aria-labelledby="uses">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="uses" className="text-lg font-medium">What it can use</h2>
          <AddDialog
            title="What it can use"
            description={isDeep ? "Skills, tools, knowledge to search, and other agents it can hand tasks to." : "Skills it reads when needed, tools it can call and knowledge it can search."}
            onToggle={toggle}
            groups={[
              { kind: "skill", items: library.skills.map(fromSkill), selected: skillIds },
              { kind: "tool", items: library.tools.map(fromTool), selected: toolIds },
              { kind: "knowledge", items: library.knowledge.map(fromKnowledge), selected: knowledgeIds },
              ...(isDeep ? [{ kind: "agent" as const, items: helpers.map(fromHelper), selected: helperIds }] : []),
            ]}
            trigger={<AddButton aria-label={isDeep ? "Add a skill, tool, knowledge or agent" : "Add a skill, tool or knowledge"}>Add</AddButton>}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {using.map((item) => <CapabilityCard key={`${item.kind}:${item.id}`} item={item} onRemove={() => toggle(item.kind, item.id, false)} />)}
          {!isDeep && (
            <label className="flex cursor-pointer items-center gap-3 rounded-md border bg-card px-3 py-2.5 text-sm">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground"><FileText className="size-4.5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Documents</span>
                <span className="block text-muted-foreground">Reports, tables and pages that open beside the chat</span>
              </span>
              <Switch aria-label="Documents" checked={draft.settings?.documents === true} onCheckedChange={(documents) => set({ settings: { ...draft.settings, documents } })} />
            </label>
          )}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {isDeep ? "A deep agent also keeps a plan and its own files, and has a general helper." : "Turn documents off if the model you picked can't use tools."}
        </p>
      </section>

      <section aria-label="Model and kind" className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Model" error={errors.api_key_id}>
          {(control) => <ModelSelect {...control} models={library.models} value={draft.api_key_id} onChange={(api_key_id) => set({ api_key_id })} className="w-full" />}
        </Field>
        <Field label="Kind of agent">
          {(control) => (
            <Select value={draft.agent_type} onValueChange={(value) => set({ agent_type: value as AgentType })}>
              <SelectTrigger className="w-full" {...control}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="standard">Agent, one job in one go</SelectItem>
                <SelectItem value="deep">Deep agent, plans long work</SelectItem>
              </SelectContent>
            </Select>
          )}
        </Field>
      </section>

      {agent && <UseFromCode id={agent.id} />}
    </div>
  );

  return (
    <>
      <BuilderHeader
        tile={<AgentTile icon={draft.icon ?? "teal-star"} className="size-9" />}
        name={name}
        id={agent?.id ?? null}
        published={saved.publish_as_app}
        category={draft.app_type}
        dirty={dirty || !agent}
        atRisk={dirty || (!agent && !!initial.name)}
        saving={saving}
        onSave={() => save()}
        onPublish={(publish_as_app, app_type) => save({ publish_as_app, app_type }, publish_as_app ? `${name} is published` : `${name} is no longer published`)}
      />
      <SplitView
        main={settings}
        mainLabel="Settings"
        sideTitle="Try it"
        sideNote={!agent ? undefined : dirty ? "Runs the saved version. Save to try your changes." : "Runs the saved version"}
        side={
          <HubChat
            assistantId={agent?.id ?? "new"}
            assistant={agent ? assistants?.find((a) => a.id === agent.id) : { id: "new", name, description: draft.description, kind: draft.agent_type, icon: draft.icon ?? null, members: [], published: false, category: draft.app_type, href: "" }}
            compact
            disabledReason={agent ? undefined : "Save the agent, then chat with it here."}
          />
        }
      />
    </>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, Bot, Check, ListChecks, Loader2, Network, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Markdown } from "@/hub/chat/markdown";
import { apiErrorMessage } from "@/shared/api/client";
import { IconPicker } from "@/shared/brand/icon-picker";
import { suggestIcon } from "@/shared/brand/tiles";
import { useAssistants } from "@/shared/data/assistants";
import { HeaderTitle, PageHeader } from "@/shared/layout/app-header";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { Textarea } from "@/shared/ui/textarea";
import { AsksFirst, CapabilityIcon, fromHelper, fromKnowledge, fromSkill, fromTool } from "@/studio/builder/capabilities";
import { ModelSelect } from "@/studio/builder/model-select";
import type { Library } from "@/studio/hooks/use-library";
import { agentsApi } from "@/studio/lib/api/agents";
import type { AgentRequest } from "@/studio/lib/types/agents";
import { validate } from "@/studio/lib/validate";
import { agentSchema } from "@/studio/lib/validations/agents";
import { blankAgent } from "./agent-builder";

const IDEAS = [
  { label: "Read a tender and list the requirements", text: "Read a tender document and list every requirement as mandatory or desirable, with its section number. Flag anything that would disqualify the bid if we missed it, and turn unclear points into questions for the issuer. Don't draft proposal text." },
  { label: "Turn meeting notes into actions", text: "Turn rough meeting notes into a short summary, the decisions made and a table of actions with an owner and a due date. Keep names exactly as written, and mark an owner or date as missing instead of guessing it." },
  { label: "Check a document against our style", text: "Check a document against our writing style: plain words, short sentences, one idea per paragraph and no jargon. List each problem with the sentence it is in and a better version. Don't change facts or figures." },
];

const BLANK = [
  { title: "Agent", text: "One job, done in one go", icon: Bot, href: "/studio/agents/new?blank=standard" },
  { title: "Deep agent", text: "Plans long work and keeps files", icon: ListChecks, href: "/studio/agents/new?blank=deep" },
  { title: "Team", text: "A lead that hands work to agents", icon: Network, href: "/studio/teams/new" },
];

function JourneySteps({ current }: { current: number }) {
  return (
    <ol aria-label="Steps" className="ml-6 flex items-center gap-2 text-sm max-xl:hidden">
      {["Model", "Describe", "Try", "Publish"].map((step, i) => (
        <li key={step} aria-current={i === current ? "step" : undefined} className={cn("flex items-center gap-2", i === current ? "font-medium" : "text-muted-foreground")}>
          {i > 0 && <span className="mx-1 h-px w-6 bg-border" />}
          <span className={cn("grid size-6 place-items-center rounded-full border text-xs", i < current && "border-transparent bg-accent text-primary", i === current && "border-transparent bg-primary text-primary-foreground")}>
            {i < current ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
          </span>
          {step}
        </li>
      ))}
    </ol>
  );
}

interface DescribeAgentProps {
  library: Library;
  /** Opens the draft in the builder, not saved yet. */
  onEdit: (draft: AgentRequest) => void;
}

/** Say what the agent should do; the model writes a first draft to look over. */
export function DescribeAgent({ library, onEdit }: DescribeAgentProps) {
  const router = useRouter();
  const { agents, assistants, refresh } = useAssistants();
  const [text, setText] = useState("");
  const [model, setModel] = useState(library.models[0]?.id ?? "");
  const [draft, setDraft] = useState<AgentRequest | null>(null);
  const [busy, setBusy] = useState<"draft" | "save" | null>(null);
  const card = useRef<HTMLDivElement>(null);

  const write = async () => {
    setBusy("draft");
    // On a phone the draft appears below the form.
    requestAnimationFrame(() => card.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    try {
      const { mcp_server_ids, skill_ids, knowledge_base_ids, sub_agent_ids, ...fields } = await agentsApi.aiGenerate(text.trim(), model);
      setDraft({
        ...blankAgent(fields.agent_type, draft?.icon ?? suggestIcon((assistants ?? []).flatMap((a) => a.icon ?? [])), model),
        ...fields,
        mcp_servers: mcp_server_ids.map((mcp_server_id) => ({ mcp_server_id })),
        skills: skill_ids.map((skill_id) => ({ skill_id })),
        knowledge_bases: knowledge_base_ids.map((knowledge_base_id) => ({ knowledge_base_id })),
        sub_agents: sub_agent_ids.map((sub_agent_id) => ({ sub_agent_id })),
      });
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not write a draft"));
    } finally {
      setBusy(null);
    }
  };

  const open = async () => {
    if (!draft) return;
    // The model can leave something out; the builder shows what is missing.
    if (validate(agentSchema, draft)) return onEdit(draft);
    setBusy("save");
    try {
      const agent = await agentsApi.create(draft);
      await refresh();
      router.replace(`/studio/agents/${agent.id}`); // Back goes to where they came from, not to an empty form
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the agent"));
      setBusy(null);
    }
  };

  const uses = draft && [
    ...library.tools.filter((t) => draft.mcp_servers.some((m) => m.mcp_server_id === t.id)).map(fromTool),
    ...library.skills.filter((s) => draft.skills.some((x) => x.skill_id === s.id)).map(fromSkill),
    ...library.knowledge.filter((k) => draft.knowledge_bases.some((x) => x.knowledge_base_id === k.id)).map(fromKnowledge),
    ...agents.filter((a) => draft.sub_agents.some((x) => x.sub_agent_id === a.id)).map(fromHelper),
  ];
  const part = (title: string, children: React.ReactNode) => (
    <div className="border-t px-5 py-4"><h3 className="mb-1 text-sm text-muted-foreground">{title}</h3>{children}</div>
  );

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <PageHeader><HeaderTitle>New agent</HeaderTitle><JourneySteps current={library.models.length ? 1 : 0} /></PageHeader>
      <div className="flex-1 px-4 py-7 md:px-10 md:py-9">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-2xl font-medium tracking-tight md:text-[1.75rem]">Describe the agent you want</h2>
          <p className="mt-1 text-muted-foreground">Say what it should do, what it may use and what you want back.</p>
          <Textarea
            aria-label="What the agent should do"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy !== null}
            placeholder="Profile the competitors in a market: what they sell, what it costs and where they sell it. Give me one table with a source for every fact."
            className="mt-5 min-h-36 field-sizing-content rounded-xl bg-card p-4 text-base leading-relaxed md:text-base"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <ModelSelect aria-label="Model" models={library.models} value={model} onChange={setModel} />
            <Button size="lg" onClick={write} disabled={busy !== null || !text.trim() || !model}>
              {busy === "draft" ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {busy === "draft" ? "Writing the draft…" : draft ? "Draft again" : "Write a draft"}
            </Button>
          </div>

          <h3 className="mt-8 mb-3 font-medium">Need an idea?</h3>
          <div className="flex flex-wrap gap-2">
            {IDEAS.map((idea) => <Button key={idea.label} variant="outline" className="h-auto min-h-9 rounded-full whitespace-normal" disabled={busy !== null} onClick={() => setText(idea.text)}>{idea.label}</Button>)}
          </div>

          <h3 className="mt-8 mb-3 font-medium">Or start from a blank one</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {BLANK.map(({ title, text: about, icon: Icon, href }) => (
              <Link key={title} href={href} className="rounded-xl border bg-card p-4 outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <Icon className="mb-2 size-5 text-primary" />
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-foreground">{about}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {(draft || busy === "draft") && (
        <div ref={card} className="bg-muted px-4 py-7 md:px-8 md:py-9 lg:w-[44%] lg:border-l">
          <section aria-label="Draft" aria-busy={busy === "draft"} className="mx-auto max-w-xl overflow-hidden rounded-xl border bg-card shadow-sm">
            {busy === "draft" || !draft ? (
              <div className="space-y-4 p-5" role="status" aria-label="Writing the draft">
                <div className="flex gap-4"><Skeleton className="size-18 rounded-2xl" /><div className="flex-1 space-y-2"><Skeleton className="h-5 w-28" /><Skeleton className="h-7 w-3/4" /></div></div>
                {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-4" style={{ width: `${95 - i * 9}%` }} />)}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-4 p-5">
                  <IconPicker value={draft.icon ?? null} onChange={(icon) => icon && setDraft({ ...draft, icon })} className="size-18" />
                  <div className="min-w-0">
                    <Badge variant="secondary" className="bg-accent text-accent-foreground"><Sparkles /> Draft, not saved yet</Badge>
                    <h2 className="mt-1 text-xl font-medium">{draft.name}</h2>
                    <p className="text-sm text-muted-foreground">{draft.description}</p>
                  </div>
                </div>
                {part("Role", <p>{draft.role}</p>)}
                {part("Task", <p>{draft.task}</p>)}
                {part("Instructions", <div className="max-h-72 overflow-y-auto"><Markdown>{draft.instructions}</Markdown></div>)}
                {uses!.length > 0 && part("What it would use", (
                  <ul className="mt-2 space-y-2.5">
                    {uses!.map((item) => (
                      <li key={`${item.kind}:${item.id}`} className="flex items-center gap-3">
                        <CapabilityIcon item={item} />
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.name}</span><span className="line-clamp-1 text-sm text-muted-foreground">{item.description}</span></span>
                        {item.asksFirst && <AsksFirst />}
                      </li>
                    ))}
                  </ul>
                ))}
                <div className="flex flex-wrap justify-between gap-3 border-t p-5">
                  <Button variant="outline" onClick={() => onEdit(draft)} disabled={busy !== null}>Change something</Button>
                  <Button onClick={open} disabled={busy !== null}>{busy === "save" && <Loader2 className="animate-spin" />} Open and try it <ArrowRight /></Button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Thread } from "@langchain/langgraph-sdk";
import { ArrowRight, Check, ChevronDown, Plus } from "lucide-react";
import { AssistantCard } from "@/hub/assistant-card";
import { Composer } from "@/hub/chat/composer";
import { leaveFirstMessage } from "@/hub/chat/first-message";
import { createClient } from "@/hub/providers/client";
import { threadAssistantId, threadHref, ThreadRow, waitingFor } from "@/hub/thread-row";
import { TileWall } from "@/shared/brand/tiles";
import { Assistant, AssistantTile, kindLabel, useAssistants } from "@/shared/data/assistants";
import { useWaiting } from "@/shared/data/waiting";
import { PageHeader } from "@/shared/layout/app-header";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Skeleton } from "@/shared/ui/skeleton";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";

const LAST_USED = "fustat:last-agent";

function AgentPicker({ options, value, onChange }: { options: Assistant[]; value: Assistant; onChange: (id: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="min-w-0 shrink bg-muted text-foreground" aria-label={`Ask ${value.name}. Change who you ask`}>
          <AssistantTile assistant={value} className="size-6" />
          <span className="truncate">{value.name}</span>
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-72">
        <DropdownMenuRadioGroup value={value.id} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.id} value={option.id} className="gap-2.5">
              <AssistantTile assistant={option} className="size-7" />
              <span className="min-w-0">
                <span className="block truncate">{option.name}</span>
                <span className="block text-xs text-muted-foreground">{kindLabel(option)}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Shown until the first agent exists. */
function GettingStarted({ hasModel }: { hasModel: boolean | null }) {
  const steps = [
    { done: hasModel === true, title: "Connect a model", text: "OpenAI, Anthropic, Gemini, Groq, Ollama or any server that speaks OpenAI's API. The practice model needs no key.", href: "/studio/models", action: "Connect" },
    { done: false, title: "Describe an agent", text: "Say what it should do. AI writes the first draft and you change what you like.", href: "/studio/agents/new", action: "Describe" },
    { done: false, title: "Try it, then publish it", text: "Chat with it beside its settings. Published agents show up here.", href: "/studio/agents", action: null },
  ];
  const next = steps.findIndex((s) => !s.done);
  return (
    <section aria-labelledby="start-title" className="max-w-3xl">
      <h2 id="start-title" className="mb-4 text-lg font-medium">Three steps to your first agent</h2>
      <ol className="space-y-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-center gap-4 rounded-xl border bg-card p-4">
            <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-medium ${step.done ? "bg-success-soft text-success" : i === next ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
              {step.done ? <Check className="size-4" aria-label="Done" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{step.title}</p>
              <p className="text-sm text-muted-foreground">{step.text}</p>
            </div>
            {step.action && !step.done && <Button asChild variant={i === next ? "default" : "outline"}><Link href={step.href}>{step.action} <ArrowRight /></Link></Button>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { assistants, error } = useAssistants();
  const { waiting } = useWaiting();
  const [picked, setPicked] = useState<string | null>(null);
  const [recent, setRecent] = useState<Thread[] | null>(null);
  const [hasModel, setHasModel] = useState<boolean | null>(null);

  useEffect(() => {
    setPicked(localStorage.getItem(LAST_USED));
    createClient().threads.search({ limit: 12 }).then(setRecent).catch(() => setRecent([]));
    apiKeysApi.getChatModels().then((keys) => setHasModel(keys.length > 0)).catch(() => {});
  }, []);

  const published = assistants?.filter((a) => a.published) ?? [];
  const selected = published.find((a) => a.id === picked) ?? published[0];
  const byId = new Map(assistants?.map((a) => [a.id, a]));
  const known = (thread: Thread) => byId.get(threadAssistantId(thread));
  const waitingHere = waiting.filter(known);
  const recentHere = (recent ?? []).filter((t) => known(t) && t.status !== "interrupted").slice(0, 5);
  const isNew = assistants !== null && assistants.length === 0;

  const start = (content: Parameters<typeof leaveFirstMessage>[1]) => {
    if (!selected) return;
    localStorage.setItem(LAST_USED, selected.id);
    leaveFirstMessage(selected.id, content);
    router.push(`/hub/c/${selected.id}`);
  };

  return (
    <>
      <PageHeader actions={<Button asChild><Link href="/studio/agents/new" aria-label="New agent"><Plus /> <span className="max-md:hidden">New agent</span></Link></Button>} />
      <section className="relative overflow-hidden bg-banner">
        <TileWall width={900} height={520} step={194} ground={null} className="absolute inset-y-0 right-0 h-full w-22 [mask-image:linear-gradient(to_right,transparent,black_70%)] md:w-[34%] md:min-w-52" />
        <div className="relative px-4 py-8 md:px-10 md:py-11">
          <h1 className="mb-5 text-2xl font-medium tracking-tight text-banner-foreground md:text-[2rem]">What do you need done?</h1>
          <Composer
            tall
            placeholder={isNew ? "Build your first agent, then ask it here" : "Paste a document, ask a question or describe the job"}
            onSend={start}
            disabled={!selected}
            className="max-w-3xl [&>[data-slot=input-group]]:shadow-lg"
          >
            {selected && <AgentPicker options={published} value={selected} onChange={setPicked} />}
          </Composer>
        </div>
      </section>

      <div className="px-4 py-7 md:px-10">
        {error && <p className="mb-6 text-destructive">{error}</p>}
        {assistants === null ? (
          !error && <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
        ) : isNew ? (
          <GettingStarted hasModel={hasModel} />
        ) : (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
            <div className="space-y-8">
              {waitingHere.length > 0 && (
                <section aria-labelledby="waiting-title">
                  <h2 id="waiting-title" className="mb-3 text-lg font-medium">Waiting for you</h2>
                  <ul className="divide-y divide-warning-border rounded-xl border border-warning-border bg-warning-soft px-4">
                    {waitingHere.map((thread) => (
                      <li key={thread.thread_id} className="flex items-center gap-3.5 py-3.5">
                        <AssistantTile assistant={known(thread)!} className="size-11" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{known(thread)!.name}</p>
                          <p className="line-clamp-2 text-sm wrap-anywhere">{waitingFor(thread)}</p>
                        </div>
                        <Button asChild variant="outline" className="bg-card"><Link href={threadHref(thread)}>Review</Link></Button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section aria-labelledby="recent-title">
                <div className="mb-2 flex items-baseline justify-between">
                  <h2 id="recent-title" className="text-lg font-medium">Recent chats</h2>
                  {recentHere.length > 0 && <Link href="/hub" className="text-sm text-primary hover:underline">See all</Link>}
                </div>
                {recent === null ? <Skeleton className="h-40" /> : recentHere.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Your chats will show up here.</p>
                ) : (
                  <ul className="divide-y">{recentHere.map((thread) => <ThreadRow key={thread.thread_id} thread={thread} assistant={known(thread)!} />)}</ul>
                )}
              </section>
            </div>
            <section aria-labelledby="agents-title">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 id="agents-title" className="text-lg font-medium">Your agents and teams</h2>
                <Link href="/studio/agents" className="text-sm text-primary hover:underline">See all</Link>
              </div>
              <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
                {published.slice(0, 7).map((a) => <AssistantCard key={a.id} assistant={a} href={`/hub/c/${a.id}`} />)}
                <Link href="/studio/agents/new" className="flex items-center gap-4 rounded-xl border border-dashed border-input p-4 outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <span className="grid size-13 shrink-0 place-items-center rounded-xl border border-dashed border-input text-primary"><Plus className="size-5" /></span>
                  <span>
                    <span className="block font-medium">New agent</span>
                    <span className="block text-sm text-muted-foreground">Describe it in a sentence and get a draft</span>
                  </span>
                </Link>
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
}

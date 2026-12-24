"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Thread } from "@langchain/langgraph-sdk";
import { MessagesSquare, Search, Trash2 } from "lucide-react";
import { AssistantCard } from "@/hub/assistant-card";
import { threadTitle } from "@/hub/chat/history";
import { createClient } from "@/hub/providers/client";
import { threadAssistantId, ThreadRow } from "@/hub/thread-row";
import { useAssistants } from "@/shared/data/assistants";
import { useWaiting } from "@/shared/data/waiting";
import { Button } from "@/shared/ui/button";
import { ConfirmDelete } from "@/shared/ui/confirm-delete";
import { Input } from "@/shared/ui/input";
import { EmptyState, Page, PageIntro } from "@/shared/ui/page";
import { Skeleton } from "@/shared/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

const PAGE = 50;

export default function ChatsPage() {
  const { assistants } = useAssistants();
  const { refresh } = useWaiting();
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [more, setMore] = useState(false);
  const [show, setShow] = useState("all");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [toDelete, setToDelete] = useState<Thread | null>(null);

  const load = useCallback(async (offset: number) => {
    const found = await createClient().threads.search({ limit: PAGE, offset }).catch(() => [] as Thread[]);
    setThreads((before) => (offset ? [...(before ?? []), ...found] : found));
    setMore(found.length === PAGE);
  }, []);
  useEffect(() => {
    load(0);
  }, [load]);

  const byId = new Map(assistants?.map((a) => [a.id, a]));
  const term = search.trim().toLowerCase();
  // Chats whose agent was deleted can't be opened any more.
  const openable = (threads ?? []).filter((t) => byId.has(threadAssistantId(t)));
  const visible = openable.filter((t) =>
    (show === "all" || t.status === "interrupted")
    && (!term || `${threadTitle(t)} ${byId.get(threadAssistantId(t))!.name}`.toLowerCase().includes(term)));

  const published = assistants?.filter((a) => a.published) ?? [];
  const categories = ["All", ...new Set(published.map((a) => a.category))];
  const startable = published.filter((a) => category === "All" || a.category === category);

  return (
    <Page>
      <PageIntro title="Chats">Start a new one with any agent you published, or go back to an earlier one.</PageIntro>

      <section aria-labelledby="new-chat">
        <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <h2 id="new-chat" className="text-lg font-medium">Start a chat</h2>
          {categories.length > 2 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
              {categories.map((c) => <Button key={c} size="sm" variant={c === category ? "default" : "outline"} aria-pressed={c === category} onClick={() => setCategory(c)} className="rounded-full">{c}</Button>)}
            </div>
          )}
        </div>
        {assistants === null ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
        ) : published.length === 0 ? (
          <EmptyState icon={<MessagesSquare />} title="No published agents yet" action={<Button asChild><Link href="/studio/agents">Open your agents</Link></Button>}>
            Publish an agent or a team, and you can chat with it here.
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">{startable.map((a) => <AssistantCard key={a.id} assistant={a} href={`/hub/c/${a.id}`} />)}</div>
        )}
      </section>

      {openable.length > 0 && (
        <section aria-labelledby="earlier">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 id="earlier" className="mr-auto text-lg font-medium">Earlier chats</h2>
            <ToggleGroup type="single" variant="outline" size="sm" value={show} onValueChange={(v) => v && setShow(v)} aria-label="Which chats">
              <ToggleGroupItem value="all" className="flex-none px-3">All</ToggleGroupItem>
              <ToggleGroupItem value="waiting" className="flex-none px-3">Waiting for you</ToggleGroupItem>
            </ToggleGroup>
            <div className="relative w-full sm:w-64">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search chats" placeholder="Search chats" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
          </div>
          {visible.length === 0 ? <p className="py-6 text-sm text-muted-foreground">{show === "waiting" && !term ? "Nothing waits for you." : "No chats match."}</p> : (
            <ul className="divide-y">
              {visible.map((thread) => (
                <ThreadRow
                  key={thread.thread_id}
                  thread={thread}
                  assistant={byId.get(threadAssistantId(thread))!}
                  actions={<Button variant="ghost" size="icon" aria-label={`Delete the chat ${threadTitle(thread)}`} title="Delete" onClick={() => setToDelete(thread)}><Trash2 className="text-muted-foreground" /></Button>}
                />
              ))}
            </ul>
          )}
          {more && <Button variant="outline" className="mt-3" onClick={() => load(threads?.length ?? 0)}>Show older chats</Button>}
        </section>
      )}

      <ConfirmDelete
        name={toDelete && "this chat"}
        onClose={() => setToDelete(null)}
        onDelete={async () => {
          await createClient().threads.delete(toDelete!.thread_id);
          setThreads((before) => before!.filter((t) => t.thread_id !== toDelete!.thread_id));
          refresh();
        }}
      >
        Its messages and documents go too.
      </ConfirmDelete>
    </Page>
  );
}

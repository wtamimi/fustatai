"use client";

import { useEffect } from "react";
import type { Thread } from "@langchain/langgraph-sdk";
import { formatDistanceToNowStrict } from "date-fns";
import { Skeleton } from "@/shared/ui/skeleton";
import { useChat } from "./stream";
import { contentText } from "./transcript";

export function threadTitle(thread: Thread): string {
  const messages = (thread.values as { messages?: { content?: unknown }[] } | null)?.messages;
  return contentText(messages?.[0]?.content).trim() || "New chat";
}

export function threadAge(thread: Thread) {
  return formatDistanceToNowStrict(new Date(thread.updated_at), { addSuffix: true });
}

/** Earlier conversations with this agent. */
export function History({ onPick }: { onPick: () => void }) {
  const { threads, loadThreads, threadId, openThread } = useChat();
  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  if (threads === null) return <div className="space-y-2 p-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>;
  if (!threads.length) return <p className="p-5 text-sm text-muted-foreground">No earlier chats with this agent.</p>;
  return (
    <ul className="space-y-0.5 p-2">
      {threads.map((thread) => (
        <li key={thread.thread_id}>
          <button
            type="button"
            aria-current={thread.thread_id === threadId || undefined}
            onClick={() => { openThread(thread.thread_id); onPick(); }}
            className="w-full rounded-md px-3 py-2 text-left outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current]:bg-accent"
          >
            <span className="block truncate text-left text-sm [unicode-bidi:plaintext]">{threadTitle(thread)}</span>
            <span className={`text-xs ${thread.status === "interrupted" ? "text-warning" : "text-muted-foreground"}`}>
              {thread.status === "interrupted" ? "Waiting for you" : threadAge(thread)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

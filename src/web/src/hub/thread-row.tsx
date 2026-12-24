import Link from "next/link";
import { ReactNode } from "react";
import type { Thread } from "@langchain/langgraph-sdk";
import { threadAge, threadTitle } from "@/hub/chat/history";
import { describeRequest, parseRequest } from "@/hub/chat/transcript";
import { Assistant, AssistantTile } from "@/shared/data/assistants";

export function threadAssistantId(thread: Thread) {
  return String(thread.metadata?.assistant_id ?? thread.metadata?.graph_id ?? "");
}

export const threadHref = (thread: Thread) => `/hub/c/${threadAssistantId(thread)}?threadId=${thread.thread_id}`;

/** What a paused conversation waits for, in words. */
export function waitingFor(thread: Thread) {
  const requests = Object.values(thread.interrupts ?? {}).flat().map((i) => parseRequest(i)).filter((r) => r !== null);
  if (!requests.length) return "Waits for your answer";
  return requests.length === 1 ? describeRequest(requests[0]) : `${describeRequest(requests[0])}, and ${requests.length - 1} more`;
}

export function ThreadRow({ thread, assistant, actions }: { thread: Thread; assistant: Assistant; actions?: ReactNode }) {
  const isWaiting = thread.status === "interrupted";
  return (
    <li className="relative flex items-center gap-3.5 py-3 first:pt-1">
      <AssistantTile assistant={assistant} className="size-10" />
      <div className="min-w-0 flex-1">
        <Link href={threadHref(thread)} className="block truncate text-left [unicode-bidi:plaintext] rounded-sm outline-none after:absolute after:inset-0 hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50">
          {threadTitle(thread)}
        </Link>
        <p className="truncate text-sm text-muted-foreground">
          <bdi>{assistant.name}</bdi>, {isWaiting ? <span className="text-warning">{waitingFor(thread)}</span> : threadAge(thread)}
        </p>
      </div>
      {actions && <div className="relative z-10 flex shrink-0">{actions}</div>}
    </li>
  );
}

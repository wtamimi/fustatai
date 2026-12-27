"use client";

import { ChevronRight } from "lucide-react";
import { CopyButton } from "@/hub/chat/copy-button";

/** Every agent and team is also an API. */
export function UseFromCode({ id }: { id: string }) {
  const row = (label: string, value: string) => (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-muted-foreground">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1 text-xs">{value}</code>
      <CopyButton text={value} label={`Copy the ${label.toLowerCase()}`} />
    </div>
  );
  return (
    <details className="group rounded-xl border px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-medium"><ChevronRight className="size-4 transition-transform group-open:rotate-90" /> Use it from code</summary>
      <div className="mt-3 space-y-2">
        <p className="text-muted-foreground">Any LangGraph SDK client can chat with it through the orchestration service (port 8000 by default). Send your sign-in token with each call.</p>
        {row("Path", "/api/v1/chat")}
        {row("Assistant ID", id)}
      </div>
    </details>
  );
}

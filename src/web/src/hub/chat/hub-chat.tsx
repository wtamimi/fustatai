"use client";

import { Suspense } from "react";
import type { Assistant } from "@/shared/data/assistants";
import { Chat } from "./chat";
import { ChatProvider } from "./stream";

interface HubChatProps {
  assistantId: string;
  assistant?: Assistant;
  compact?: boolean;
  disabledReason?: string;
}

/** The chat with one agent or team. Used by the Hub, and compact beside an agent's settings in the Studio. */
export function HubChat({ assistantId, ...props }: HubChatProps) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading the chat…</div>}>
      <ChatProvider assistantId={assistantId}>
        <Chat {...props} />
      </ChatProvider>
    </Suspense>
  );
}

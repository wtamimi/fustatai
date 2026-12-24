"use client";

import React from "react";
import { Thread } from "@/hub/thread";
import { StreamProvider } from "@/hub/providers/Stream";
import { ThreadProvider } from "@/hub/providers/Thread";
import { ArtifactProvider } from "@/hub/thread/artifact";

/** The Hub chat for one agent or orchestrator. Used by the Hub and by Studio's Test tab. */
export function HubChat({ assistantId, title, tile, backHref = "/hub" }: { assistantId: string; title?: string; tile?: React.ReactNode; backHref?: string }) {
  return (
    <React.Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading chat…</div>}>
      <ThreadProvider assistantId={assistantId}>
        <StreamProvider assistantId={assistantId}>
          <ArtifactProvider>
            <Thread title={title} tile={tile} backHref={backHref} />
          </ArtifactProvider>
        </StreamProvider>
      </ThreadProvider>
    </React.Suspense>
  );
}

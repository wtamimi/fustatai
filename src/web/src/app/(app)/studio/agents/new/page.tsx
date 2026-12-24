"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { suggestIcon } from "@/shared/brand/tiles";
import { useAssistants } from "@/shared/data/assistants";
import { AgentBuilder, blankAgent } from "@/studio/agents/agent-builder";
import { DescribeAgent } from "@/studio/agents/describe-agent";
import { BuilderLoading, NeedsModel } from "@/studio/builder/builder-loading";
import { useLibrary } from "@/studio/hooks/use-library";
import type { AgentRequest } from "@/studio/lib/types/agents";

function NewAgent() {
  const blank = useSearchParams().get("blank");
  const { library, error } = useLibrary();
  const { assistants, error: assistantsError } = useAssistants();
  const [draft, setDraft] = useState<AgentRequest | null>(null);

  if (!library || !assistants) return <BuilderLoading error={error ?? assistantsError} />;
  if (!library.models.length) return <NeedsModel what="An agent" />;
  if (draft) return <AgentBuilder key="draft" initial={draft} library={library} />;
  if (blank) {
    const icon = suggestIcon(assistants.flatMap((a) => a.icon ?? []));
    return <AgentBuilder key={blank} initial={blankAgent(blank === "deep" ? "deep" : "standard", icon, library.models[0].id)} library={library} />;
  }
  return <DescribeAgent library={library} onEdit={setDraft} />;
}

export default function NewAgentPage() {
  return <Suspense fallback={<BuilderLoading />}><NewAgent /></Suspense>;
}

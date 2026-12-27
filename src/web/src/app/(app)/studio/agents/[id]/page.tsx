"use client";

import { useParams } from "next/navigation";
import { useAssistants } from "@/shared/data/assistants";
import { AgentBuilder, agentRequest } from "@/studio/agents/agent-builder";
import { BuilderLoading } from "@/studio/builder/builder-loading";
import { useLibrary } from "@/studio/hooks/use-library";

export default function AgentPage() {
  const { id } = useParams<{ id: string }>();
  const { library, error } = useLibrary();
  const { assistants, agents, error: assistantsError } = useAssistants();
  const agent = agents.find((a) => a.id === id);

  if (!library || !assistants) return <BuilderLoading error={error ?? assistantsError} />;
  if (!agent) return <BuilderLoading error="This agent doesn't exist, or it belongs to someone else." />;
  return <AgentBuilder key={id} agent={agent} initial={agentRequest(agent)} library={library} />;
}

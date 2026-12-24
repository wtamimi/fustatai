"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { LoadingSpinner } from "@/studio/shared/loading-spinner";
import { OrchestratorDesigner } from "@/studio/designer/orchestrator-designer";
import type { Catalog } from "@/studio/designer/graph";
import { agentsApi } from "@/studio/lib/api/agents";
import { getOrchestratorById } from "@/studio/lib/api/orchestrators";
import { fetchMcpServers } from "@/studio/lib/api/mcp-servers";
import { skillsApi } from "@/studio/lib/api/skills";
import type { Orchestrator } from "@/studio/lib/types/orchestrator";
import { apiErrorMessage } from "@/shared/api/client";

export default function DesignerPage() {
  const { id } = useParams<{ id: string }>();
  const [orchestrator, setOrchestrator] = useState<Orchestrator | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    try {
      const [orch, agents, skills, servers] = await Promise.all([
        getOrchestratorById(id), agentsApi.getAll(), skillsApi.getAll(), fetchMcpServers(),
      ]);
      setOrchestrator(orch);
      setCatalog({ agents, skills, servers });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load the orchestrator"));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>;
  if (!orchestrator || !catalog) return <LoadingSpinner />;

  return (
    <div className="flex h-[calc(100svh-5.5rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href={`/studio/orchestrators/${id}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to the form
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">{orchestrator.name}: designer</h1>
        <Button asChild variant="outline" size="sm" className="ml-auto">
          <Link href={`/hub/c/${id}`}>
            <MessageSquare className="mr-2 h-4 w-4" />
            Run in Hub
          </Link>
        </Button>
      </div>
      <div className="min-h-0 flex-1">
        <OrchestratorDesigner key={version} orchestrator={orchestrator} catalog={catalog} onSaved={() => load()} />
      </div>
    </div>
  );
}

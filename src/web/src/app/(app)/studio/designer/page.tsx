"use client";

import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { TeamTile } from "@/shared/brand/tiles";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { useOrchestrators } from "@/studio/hooks/use-orchestrators";
import { LoadingSpinner } from "@/studio/shared/loading-spinner";

/** Pick which orchestrator to open on the canvas. */
export default function DesignerHome() {
  const { orchestrators, loading, error } = useOrchestrators();
  return (
    <div className="container mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Designer</h1>
          <p className="mt-1 text-muted-foreground">Pick an orchestrator to open its canvas, then drag agents, skills and MCP servers onto it.</p>
        </div>
        <Button asChild>
          <Link href="/studio/orchestrators/new"><Plus className="size-4" />New Orchestrator</Link>
        </Button>
      </div>
      {loading ? (
        <LoadingSpinner />
      ) : error ? (
        <p className="text-destructive">{error}</p>
      ) : orchestrators.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <h2 className="mb-2 text-lg font-semibold">Nothing to design yet</h2>
          <p className="text-muted-foreground">Create an orchestrator first. Its canvas opens from here.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {orchestrators.map((o) => (
            <Link key={o.id} href={`/studio/orchestrators/${o.id}/designer`} className="group rounded-xl">
              <Card className="h-full flex-row items-start gap-4 p-4 transition-colors group-hover:border-primary">
                <TeamTile id={o.id} memberIds={o.agents.map((a) => a.agent_id)} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{o.name}</p>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{o.description}</p>
                  <p className="mt-1 text-sm text-skill">Team of {o.agents.length}</p>
                </div>
                <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

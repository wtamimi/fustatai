"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { AgentEditor } from "@/studio/agents/agent-editor";

export default function NewAgentPage() {
  const router = useRouter();
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.push("/studio/agents")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New agent</h1>
          <p className="text-muted-foreground">Describe the agent, then attach its tools and skills.</p>
        </div>
      </div>
      <AgentEditor onSaved={(agent) => router.push(`/studio/agents/${agent.id}`)} />
    </div>
  );
}

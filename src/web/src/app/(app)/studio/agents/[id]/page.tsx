"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, MessageSquare, Settings } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Badge } from "@/shared/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { AgentEditor } from "@/studio/agents/agent-editor";
import { LoadingSpinner } from "@/studio/shared/loading-spinner";
import { HubChat } from "@/hub/chat/hub-chat";
import { Agent } from "@/studio/lib/types/agents";
import { agentsApi } from "@/studio/lib/api/agents";
import { apiErrorMessage } from "@/shared/api/client";

export default function AgentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [agent, setAgent] = useState<Agent | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("configure");

  useEffect(() => {
    agentsApi.getById(id).then(setAgent).catch((err) => setError(apiErrorMessage(err, "Failed to load the agent")));
  }, [id]);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }
  if (!agent) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => router.push("/studio/agents")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight">
              {agent.name}
              <Badge variant={agent.agent_type === "deep" ? "default" : "secondary"}>
                {agent.agent_type === "deep" ? "Deep agent" : "Standard agent"}
              </Badge>
            </h1>
            <p className="text-muted-foreground">Edit the agent and try it in the Test tab.</p>
          </div>
        </div>
        {agent.publish_as_app && (
          <Button asChild variant="outline">
            <Link href={`/hub/c/${agent.id}`}>
              <ExternalLink className="mr-2 h-4 w-4" />
              Run in Hub
            </Link>
          </Button>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="configure" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Configure
          </TabsTrigger>
          <TabsTrigger value="test" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Test
          </TabsTrigger>
        </TabsList>
        <TabsContent value="configure">
          <AgentEditor key={agent.id} agent={agent} onSaved={setAgent} />
        </TabsContent>
        <TabsContent value="test">
          <div className="h-[70vh] overflow-hidden rounded-lg border">
            {tab === "test" && <HubChat assistantId={agent.id} title={`Test ${agent.name}`} backHref={`/studio/agents/${agent.id}`} />}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

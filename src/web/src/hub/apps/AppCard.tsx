import React from "react";
import Link from "next/link";
import { Bot, Brain, Network } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/hub/ui/card";
import { App } from "@/hub/lib/types/apps";

const KINDS = {
  orchestrator: { icon: Network, label: "Orchestrator" },
  deep: { icon: Brain, label: "Deep agent" },
  standard: { icon: Bot, label: "Agent" },
};

export function AppCard({ app }: { app: App }) {
  const kind = KINDS[app.kind] ?? KINDS.standard;
  const Icon = kind.icon;
  return (
    <Link href={`/hub/c/${app.id}`} className="block">
      <Card className="h-full cursor-pointer border transition-all duration-200 hover:scale-[1.02] hover:shadow-lg">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100">
              <Icon className="h-6 w-6 text-blue-600" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="truncate text-lg font-semibold">{app.name}</CardTitle>
              <p className="text-xs text-muted-foreground">{kind.label} · {app.app_type}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <CardDescription className="leading-relaxed">{app.description}</CardDescription>
        </CardContent>
      </Card>
    </Link>
  );
}

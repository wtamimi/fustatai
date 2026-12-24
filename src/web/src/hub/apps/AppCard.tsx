import React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/hub/ui/card";
import { App } from "@/hub/lib/types/apps";
import { AppTile } from "./AppTile";

const KINDS = {
  orchestrator: "Orchestrator",
  deep: "Deep agent",
  standard: "Agent",
};

export function AppCard({ app }: { app: App }) {
  const kind = KINDS[app.kind] ?? KINDS.standard;
  return (
    <Link href={`/hub/c/${app.id}`} className="block">
      <Card className="h-full cursor-pointer border transition-colors hover:border-primary">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <AppTile app={app} className="size-12" />
            <div className="min-w-0 flex-1">
              <CardTitle className="truncate text-lg font-semibold">{app.name}</CardTitle>
              <p className="text-xs text-muted-foreground">{kind} · {app.app_type}</p>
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

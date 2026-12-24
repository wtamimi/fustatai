import { AgentTile, TeamTile } from "@/shared/brand/tiles";
import { App } from "@/hub/lib/types/apps";

export function AppTile({ app, className }: { app: App; className?: string }) {
  return app.kind === "orchestrator" ? (
    <TeamTile id={app.id} memberIds={app.agent_ids} className={className} />
  ) : (
    <AgentTile id={app.id} className={className} />
  );
}

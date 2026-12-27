"use client";

import { useEffect, useState } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { apiErrorMessage } from "@/shared/api/client";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { fetchToolsByServerId } from "@/studio/lib/api/mcp-servers";
import type { McpServer, McpServerTool } from "@/studio/lib/types/mcp-servers";

/** Connects to the tool and lists what it can do, which also shows that the connection works. */
export function ToolActionsDialog({ tool, onClose }: { tool: McpServer; onClose: () => void }) {
  const [actions, setActions] = useState<McpServerTool[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchToolsByServerId(tool.id).then(setActions).catch((err) => setError(apiErrorMessage(err, "Could not reach it")));
  }, [tool.id]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[80svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>What {tool.name} can do</DialogTitle>
          <DialogDescription>{actions ? `It answered with ${actions.length} ${actions.length === 1 ? "action" : "actions"} an agent can use.` : error ? "It didn't answer." : "Asking it now."}</DialogDescription>
        </DialogHeader>
        {error ? <Alert variant="destructive"><CircleAlert /><AlertDescription className="wrap-anywhere">{error}</AlertDescription></Alert> : !actions ? (
          <Loader2 className="mx-auto my-8 size-6 animate-spin text-muted-foreground" aria-label="Loading" />
        ) : (
          <ul className="divide-y">
            {actions.map((action) => (
              <li key={action.tool_name} className="py-3 first:pt-0">
                <p className="font-mono text-sm font-medium">{action.tool_name}</p>
                <p className="mt-0.5 line-clamp-4 text-sm whitespace-pre-wrap text-muted-foreground">{action.tool_description}</p>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

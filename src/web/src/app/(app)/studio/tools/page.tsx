"use client";

import { useEffect, useState } from "react";
import { Ellipsis, Globe, ListChecks, Pencil, Plug, Plus, SquareTerminal, Trash2 } from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDelete } from "@/shared/ui/confirm-delete";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { ItemMedia } from "@/shared/ui/item";
import { EmptyState, Page, PageIntro } from "@/shared/ui/page";
import { AsksFirst } from "@/studio/builder/capabilities";
import { LibraryCard } from "@/studio/builder/library-card";
import { LibraryList } from "@/studio/builder/library-list";
import { ViewSwitch } from "@/studio/builder/view-switch";
import { useList } from "@/studio/hooks/use-list";
import { deleteMcpServer, fetchMcpServers, fetchToolOptions } from "@/studio/lib/api/mcp-servers";
import type { McpServer } from "@/studio/lib/types/mcp-servers";
import { ToolActionsDialog } from "@/studio/tools/tool-actions-dialog";
import { ToolForm } from "@/studio/tools/tool-form";

function whereItRuns(tool: McpServer) {
  if (tool.config_lost) return null;
  if (tool.transport === "stdio") return tool.config_json.command?.split("/").pop();
  try {
    return new URL(tool.config_json.url ?? "").host;
  } catch {
    return tool.config_json.url;
  }
}

export default function ToolsPage() {
  const { items, error, reload } = useList(fetchMcpServers);
  // null until it is known; the service refuses these tools by itself either way.
  const [allowLocal, setAllowLocal] = useState<boolean | null>(null);
  useEffect(() => {
    fetchToolOptions().then((options) => setAllowLocal(options.allow_local_tools)).catch(() => {});
  }, []);
  const [open, setOpen] = useState<{ dialog: "form" | "actions" | "delete"; tool?: McpServer } | null>(null);
  const close = () => setOpen(null);
  const create = <Button onClick={() => setOpen({ dialog: "form" })}><Plus /> Connect a tool</Button>;

  return (
    <Page>
      <PageIntro title="Tools" actions={<><ViewSwitch page="tools" />{create}</>}>What agents can reach outside the chat, through MCP servers. You decide which ones ask you before each use.</PageIntro>
      <LibraryList page="tools" items={items} error={error} empty={<EmptyState icon={<Plug />} title="No tools yet" action={create}>Connect an MCP server, such as one that reads web pages or your files, and give it to an agent.</EmptyState>}>
        {(tool, view) => (
          <LibraryCard
            key={tool.id}
            view={view}
            onOpen={() => setOpen({ dialog: "form", tool })}
            media={<ItemMedia variant="icon" className="size-11"><Plug /></ItemMedia>}
            title={tool.name}
            description={tool.description}
            footer={
              <>
                {tool.config_lost && <Badge variant="outline" className="rounded-full border-destructive text-destructive">Enter its settings again</Badge>}
                {tool.transport === "stdio" && allowLocal === false && <Badge variant="outline" className="rounded-full text-muted-foreground">Turned off</Badge>}
                {tool.mode === "supervised" ? <AsksFirst /> : <Badge variant="secondary" className="rounded-full">Runs on its own</Badge>}
                <span className="inline-flex min-w-0 items-center gap-1.5 [&_svg]:size-3.5">{tool.transport === "stdio" ? <SquareTerminal /> : <Globe />}<span className="truncate">{whereItRuns(tool)}</span></span>
              </>
            }
            actions={
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`More for ${tool.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setOpen({ dialog: "actions", tool })}><ListChecks /> See what it can do</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setOpen({ dialog: "form", tool })}><Pencil /> Edit</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => setOpen({ dialog: "delete", tool })}><Trash2 /> Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            }
          />
        )}
      </LibraryList>
      {open?.dialog === "form" && <ToolForm tool={open.tool} allowLocal={allowLocal !== false} onClose={close} onSaved={reload} />}
      {open?.dialog === "actions" && <ToolActionsDialog tool={open.tool!} onClose={close} />}
      <ConfirmDelete name={open?.dialog === "delete" ? open.tool!.name : null} onClose={close} onDelete={async () => { await deleteMcpServer(open!.tool!.id); await reload(); }}>
        A tool that an agent uses can&apos;t be deleted.
      </ConfirmDelete>
    </Page>
  );
}

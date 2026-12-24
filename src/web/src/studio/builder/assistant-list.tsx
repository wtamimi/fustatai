"use client";

import { useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
import { Ellipsis, MessagesSquare, Pencil, Search, Trash2 } from "lucide-react";
import { AssistantCard } from "@/hub/assistant-card";
import { Assistant, useAssistants } from "@/shared/data/assistants";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDelete } from "@/shared/ui/confirm-delete";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";

interface AssistantListProps {
  items: Assistant[] | null;
  what: "agents" | "teams";
  empty: ReactNode;
  onDelete: (id: string) => Promise<unknown>;
  deleteNote: string;
}

/** The cards on the Agents and Teams pages, with search and each card's menu. */
export function AssistantList({ items, what, empty, onDelete, deleteNote }: AssistantListProps) {
  const router = useRouter();
  const { error, refresh } = useAssistants();
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<Assistant | null>(null);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!items) return <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>;
  if (!items.length) return empty;

  const term = search.trim().toLowerCase();
  const found = items.filter((a) => `${a.name} ${a.description}`.toLowerCase().includes(term));
  return (
    <>
      {items.length > 6 && (
        <div className="relative max-w-sm">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label={`Search ${what}`} placeholder={`Search ${what}`} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      )}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {found.map((item) => (
          <AssistantCard
            key={item.id}
            assistant={item}
            href={item.href}
            badge={item.published ? <Badge variant="secondary" className="bg-success-soft text-success">In the Hub</Badge> : <Badge variant="secondary">Not published yet</Badge>}
            actions={
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`More for ${item.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => router.push(item.href)}><Pencil /> Edit</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push(`/hub/c/${item.id}`)}><MessagesSquare /> Chat</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => setToDelete(item)}><Trash2 /> Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            }
          />
        ))}
      </div>
      {!found.length && <p className="text-muted-foreground">Nothing matches &ldquo;{search}&rdquo;.</p>}
      <ConfirmDelete name={toDelete?.name ?? null} onClose={() => setToDelete(null)} onDelete={async () => { await onDelete(toDelete!.id); await refresh(); }}>{deleteNote}</ConfirmDelete>
    </>
  );
}

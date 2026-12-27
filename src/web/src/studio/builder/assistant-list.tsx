"use client";

import { useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
import { Ellipsis, MessagesSquare, Pencil, Search, Trash2 } from "lucide-react";
import { AssistantCard } from "@/hub/assistant-card";
import { Assistant, AssistantTile, kindLabel, useAssistants } from "@/shared/data/assistants";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDelete } from "@/shared/ui/confirm-delete";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { Input } from "@/shared/ui/input";
import { LibraryCard } from "./library-card";
import { Cards, CardsLoading } from "./library-list";
import { useView } from "./view-switch";

interface AssistantListProps {
  items: Assistant[] | null;
  what: "agents" | "teams";
  empty: ReactNode;
  onDelete: (id: string) => Promise<unknown>;
  deleteNote: string;
}

/** What the Agents and Teams pages list, with search and each one's menu. */
export function AssistantList({ items, what, empty, onDelete, deleteNote }: AssistantListProps) {
  const router = useRouter();
  const { error, refresh } = useAssistants();
  const [view] = useView(what);
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<Assistant | null>(null);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!items) return <CardsLoading view={view} />;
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
      <Cards view={view}>
        {found.map((item) => {
          const badge = item.published ? <Badge variant="secondary" className="bg-success-soft text-success">Published</Badge> : <Badge variant="secondary">Not published yet</Badge>;
          const actions = (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`More for ${item.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => router.push(item.href)}><Pencil /> Edit</DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(`/hub/c/${item.id}`)}><MessagesSquare /> Chat</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={() => setToDelete(item)}><Trash2 /> Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
          if (view === "tiles") return <AssistantCard key={item.id} assistant={item} href={item.href} badge={badge} actions={actions} />;
          return (
            <LibraryCard
              key={item.id}
              view={view}
              href={item.href}
              media={<AssistantTile assistant={item} />}
              title={item.name}
              description={item.description}
              footer={<><span className={item.kind === "standard" ? "text-primary" : "text-skill"}>{kindLabel(item)}</span>{badge}</>}
              actions={actions}
            />
          );
        })}
      </Cards>
      {!found.length && <p className="text-muted-foreground">Nothing matches &ldquo;{search}&rdquo;.</p>}
      <ConfirmDelete name={toDelete?.name ?? null} onClose={() => setToDelete(null)} onDelete={async () => { await onDelete(toDelete!.id); await refresh(); }}>{deleteNote}</ConfirmDelete>
    </>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { Input } from "@/shared/ui/input";

export interface SelectionItem {
  id: string;
  name: string;
  description?: string | null;
  tag?: string;
}

interface SelectionListProps {
  items: SelectionItem[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  emptyText: string;
  createHref?: string;
  createLabel?: string;
}

/** A searchable checklist used to attach MCP servers, skills and agents. */
export function SelectionList({ items, selectedIds, onChange, emptyText, createHref, createLabel }: SelectionListProps) {
  const [search, setSearch] = useState("");
  const term = search.toLowerCase();
  const visible = items.filter((i) => i.name.toLowerCase().includes(term) || (i.description ?? "").toLowerCase().includes(term));
  const selected = items.filter((i) => selectedIds.includes(i.id));

  const toggle = (id: string, checked: boolean) =>
    onChange(checked ? [...selectedIds, id] : selectedIds.filter((x) => x !== id));

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
        {emptyText}
        {createHref && (
          <div className="mt-3">
            <Button asChild variant="outline" size="sm">
              <Link href={createHref}>{createLabel ?? "Create one"}</Link>
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex min-h-6 flex-wrap gap-2">
        {selected.length === 0 ? (
          <span className="text-sm text-muted-foreground">Nothing selected</span>
        ) : (
          selected.map((item) => (
            <Badge key={item.id} variant="secondary" className="pr-1">
              {item.name}
              <button type="button" className="ml-1 rounded p-0.5 hover:bg-muted" onClick={() => toggle(item.id, false)} aria-label={`Remove ${item.name}`}>
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))
        )}
      </div>
      {items.length > 5 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
      )}
      <div className="max-h-80 space-y-2 overflow-y-auto">
        {visible.map((item) => (
          <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 hover:bg-muted/50">
            <Checkbox checked={selectedIds.includes(item.id)} onCheckedChange={(c) => toggle(item.id, c === true)} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-medium">
                {item.name}
                {item.tag && <Badge variant="outline" className="text-xs">{item.tag}</Badge>}
              </div>
              {item.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>}
            </div>
          </label>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { CircleAlert, Ellipsis, ExternalLink, FileText, Globe, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { ConfirmDelete } from "@/shared/ui/confirm-delete";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { ItemMedia } from "@/shared/ui/item";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { KnowledgeDocument } from "@/studio/lib/types/knowledge";

const host = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};
const size = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);
const day = (date: string) => new Date(date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

export const isUnfinished = (document: KnowledgeDocument) => document.status === "waiting" || document.status === "reading";

/** One line on where it stands. */
function about(document: KnowledgeDocument) {
  const from = document.url ? host(document.url) : null;
  const state = document.status === "waiting" ? "Waiting"
    : document.status === "reading" ? `Reading${document.progress ? `, ${document.progress}%` : ""}`
    : document.status === "failed" ? null
    : `${document.passages} ${document.passages === 1 ? "passage" : "passages"}`;
  const read = document.status !== "ready" || !document.read_at ? null : document.url ? `read ${day(document.read_at)}` : size(document.size);
  return [from, state, read].filter(Boolean).join(" · ");
}

function DocumentRow({ document, onReadAgain, onDelete }: { document: KnowledgeDocument; onReadAgain: () => void; onDelete: () => void }) {
  const busy = isUnfinished(document);
  const failed = document.status === "failed";
  return (
    <li className="flex items-start gap-3 px-3 py-3 md:px-4">
      <ItemMedia variant="icon">{busy ? <Loader2 className="animate-spin" /> : document.url ? <Globe /> : <FileText />}</ItemMedia>
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate text-sm font-medium" title={document.url ?? document.name}>{document.name}</p>
        <p className="truncate text-sm text-muted-foreground">{about(document)}</p>
        {document.status === "reading" && (
          <div role="progressbar" aria-label={`Reading ${document.name}`} aria-valuenow={document.progress} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-1 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${document.progress}%` }} />
          </div>
        )}
        {document.error && (
          <p className={`mt-1 flex gap-1.5 text-sm wrap-anywhere ${failed ? "text-destructive" : "text-warning"}`}>
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            <span>{failed ? document.error : `Still has what it read before. ${document.error}`}</span>
          </p>
        )}
        {failed && <Button variant="outline" size="sm" className="mt-2" onClick={onReadAgain}><RefreshCw /> Try again</Button>}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`More for ${document.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {document.url && <DropdownMenuItem asChild><a href={document.url} target="_blank" rel="noopener noreferrer"><ExternalLink /> Open the page</a></DropdownMenuItem>}
          {document.url && <DropdownMenuItem disabled={busy} onClick={onReadAgain}><RefreshCw /> Refresh</DropdownMenuItem>}
          <DropdownMenuItem variant="destructive" onClick={onDelete}><Trash2 /> Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

interface DocumentListProps {
  knowledgeId: string;
  documents: KnowledgeDocument[];
  onChanged: () => Promise<unknown>;
}

/** What a knowledge base holds, and how far reading it is. */
export function DocumentList({ knowledgeId, documents, onChanged }: DocumentListProps) {
  const [toDelete, setToDelete] = useState<KnowledgeDocument | null>(null);

  const readAgain = async (document: KnowledgeDocument) => {
    try {
      await knowledgeApi.readAgain(knowledgeId, document.id);
      await onChanged();
    } catch (error) {
      toast.error(apiErrorMessage(error, `Could not read ${document.name}`));
    }
  };

  return (
    <>
      <ul aria-label="Documents" className="divide-y rounded-xl border bg-card">
        {documents.map((document) => <DocumentRow key={document.id} document={document} onReadAgain={() => readAgain(document)} onDelete={() => setToDelete(document)} />)}
      </ul>
      <ConfirmDelete name={toDelete?.name ?? null} onClose={() => setToDelete(null)} onDelete={async () => { await knowledgeApi.deleteDocument(knowledgeId, toDelete!.id); await onChanged(); }}>
        Agents won&apos;t find it any more. Passages in earlier chats stay there.
      </ConfirmDelete>
    </>
  );
}

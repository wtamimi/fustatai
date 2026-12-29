"use client";

import { useState } from "react";
import { ExternalLink, FileText, Globe } from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Markdown } from "./markdown";
import { groupSources, type Source } from "./transcript";

const day = (date: string) => new Date(date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

/** A passage as the search returned it. */
export function Passage({ passage, title }: { passage: Pick<Source, "kind" | "page" | "text">; title?: string }) {
  const heading = passage.page ? (title ? `${title}, page ${passage.page}` : `Page ${passage.page}`) : title;
  return (
    <article className="rounded-lg border bg-card">
      {heading && <h4 className="border-b px-3.5 py-2 text-sm font-medium wrap-anywhere">{heading}</h4>}
      {passage.kind === "pdf" || passage.kind === "txt"
        ? <p dir="auto" className="px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{passage.text}</p>
        : <Markdown className="px-3.5 py-3 text-sm wrap-anywhere prose-headings:mt-4 prose-headings:mb-1.5 prose-h1:text-base prose-h2:text-base prose-h3:text-base prose-p:my-2">{passage.text}</Markdown>}
    </article>
  );
}

/** The documents that the searches for an answer returned. They come from the search itself, not from what the model wrote. */
export function Sources({ sources }: { sources: Source[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const documents = groupSources(sources);
  const open = documents.find((d) => d.id === openId);
  return (
    <section aria-label="Sources" className="mt-1">
      <h3 className="mb-1.5 text-xs text-muted-foreground">Sources</h3>
      <div className="flex flex-wrap gap-2">
        {documents.map((doc) => (
          <Badge key={doc.id} asChild variant="outline" className="h-7 max-w-full shrink gap-1.5 bg-card px-2.5 text-sm font-normal">
            <button type="button" onClick={() => setOpenId(doc.id)}>
              {doc.url ? <Globe className="size-3.5! shrink-0 text-primary" /> : <FileText className="size-3.5! shrink-0 text-primary" />}
              <span dir="auto" className="truncate">{doc.name}</span>
              {doc.pages.length > 0 && <span className="shrink-0 text-muted-foreground">{doc.pages.length === 1 ? "page" : "pages"} {doc.pages.join(", ")}</span>}
            </button>
          </Badge>
        ))}
      </div>
      <Dialog open={!!open} onOpenChange={(value) => !value && setOpenId(null)}>
        {open && (
          <DialogContent className="flex max-h-[85svh] flex-col sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle dir="auto" className="pr-6 wrap-anywhere">{open.name}</DialogTitle>
              <DialogDescription>
                What the agent was given from {open.knowledge}{open.readAt && `, read ${day(open.readAt)}`}.
              </DialogDescription>
              {open.url && <a href={open.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 self-start text-sm text-primary hover:underline"><ExternalLink className="size-4" /> Open the page, which may have changed since</a>}
            </DialogHeader>
            <div className="-mx-2 min-h-0 flex-1 space-y-3 overflow-y-auto px-2">{open.passages.map((passage, i) => <Passage key={i} passage={passage} />)}</div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}

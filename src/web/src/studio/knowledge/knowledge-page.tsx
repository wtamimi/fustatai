"use client";

import { useCallback, useEffect, useState } from "react";
import { Cpu, LibraryBig, Pencil } from "lucide-react";
import { useAssistants } from "@/shared/data/assistants";
import { HeaderTitle, PageHeader } from "@/shared/layout/app-header";
import { Button } from "@/shared/ui/button";
import { ItemMedia } from "@/shared/ui/item";
import { Skeleton } from "@/shared/ui/skeleton";
import { SplitView } from "@/studio/builder/split-view";
import { useList } from "@/studio/hooks/use-list";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { KnowledgeBase } from "@/studio/lib/types/knowledge";
import { AddDocuments } from "./add-documents";
import { DocumentList, isUnfinished } from "./document-list";
import { KnowledgeForm } from "./knowledge-form";
import { TrySearch } from "./try-search";

const REFRESH_MS = 1500;

/** One knowledge base: its documents on the left and a search to try on the right. */
export function KnowledgePage({ initial }: { initial: KnowledgeBase }) {
  const [knowledge, setKnowledge] = useState(initial);
  const [editing, setEditing] = useState(false);
  const { agents } = useAssistants();
  const { items: documents, error, reload } = useList(useCallback(() => knowledgeApi.documents(initial.id), [initial.id]));

  // Reading goes on in the service, also after this page is closed.
  useEffect(() => {
    if (!documents?.some(isUnfinished)) return;
    const timer = setTimeout(reload, REFRESH_MS);
    return () => clearTimeout(timer);
  }, [documents, reload]);

  const users = agents.filter((agent) => agent.knowledge_bases.some((k) => k.knowledge_base_id === knowledge.id)).map((agent) => agent.name);
  const main = (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-8">
      <div className="space-y-2">
        {knowledge.description && <p dir="auto" className="wrap-anywhere">{knowledge.description}</p>}
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <Cpu className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-anywhere">Read with {knowledge.api_key.name}. {users.length ? `Used by ${users.join(", ")}.` : "No agent uses it yet. Add it to one under What it can use."}</span>
        </p>
      </div>
      <AddDocuments knowledgeId={knowledge.id} documents={documents ?? []} onChanged={reload} />
      {error ? <p className="text-destructive">{error}</p> : !documents ? <Skeleton className="h-40 rounded-xl" /> : documents.length > 0 && (
        <DocumentList knowledgeId={knowledge.id} documents={documents} onChanged={reload} />
      )}
    </div>
  );

  return (
    <>
      <PageHeader actions={<Button variant="outline" onClick={() => setEditing(true)} aria-label="Edit"><Pencil /> <span className="max-md:hidden">Edit</span></Button>}>
        <ItemMedia variant="icon"><LibraryBig /></ItemMedia>
        <HeaderTitle>{knowledge.name}</HeaderTitle>
      </PageHeader>
      <SplitView main={main} mainLabel="Documents" sideTitle="Try a search" side={<TrySearch knowledgeId={knowledge.id} hasDocuments={!!documents?.length} />} />
      {editing && <KnowledgeForm knowledge={{ ...knowledge, documents: documents?.length ?? knowledge.documents }} onClose={() => setEditing(false)} onSaved={setKnowledge} />}
    </>
  );
}

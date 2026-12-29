"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LibraryBig, Plus, Trash2 } from "lucide-react";
import { useAssistants } from "@/shared/data/assistants";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ConfirmDelete } from "@/shared/ui/confirm-delete";
import { ItemMedia } from "@/shared/ui/item";
import { EmptyState, Page, PageIntro } from "@/shared/ui/page";
import { LibraryCard } from "@/studio/builder/library-card";
import { LibraryList } from "@/studio/builder/library-list";
import { ViewSwitch } from "@/studio/builder/view-switch";
import { useList } from "@/studio/hooks/use-list";
import { KnowledgeForm } from "@/studio/knowledge/knowledge-form";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { KnowledgeBase } from "@/studio/lib/types/knowledge";

export default function KnowledgePage() {
  const router = useRouter();
  const { items, error, reload } = useList(knowledgeApi.getAll);
  const { agents, refresh } = useAssistants();
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<KnowledgeBase | null>(null);
  const usedBy = (id: string) => agents.filter((a) => a.knowledge_bases.some((k) => k.knowledge_base_id === id)).length;
  const create = <Button onClick={() => setCreating(true)}><Plus /> New knowledge base</Button>;

  return (
    <Page>
      <PageIntro title="Knowledge" actions={<><ViewSwitch page="knowledge" />{create}</>}>Your documents and web pages, by subject. An agent searches them when a question calls for it, and the chat shows where the answer came from.</PageIntro>
      <LibraryList page="knowledge" items={items} error={error} empty={<EmptyState icon={<LibraryBig />} title="No knowledge yet" action={create}>Put the documents on one subject together, such as your company&apos;s policies, and give them to an agent.</EmptyState>}>
        {(knowledge, view) => (
          <LibraryCard
            key={knowledge.id}
            view={view}
            href={`/studio/knowledge/${knowledge.id}`}
            media={<ItemMedia variant="icon" className="size-11"><LibraryBig /></ItemMedia>}
            title={knowledge.name}
            description={knowledge.description}
            footer={
              <>
                {knowledge.failed > 0 && <Badge variant="outline" className="rounded-full border-destructive text-destructive">{knowledge.failed} failed</Badge>}
                {knowledge.unfinished > 0 && <Badge variant="secondary" className="rounded-full">Reading {knowledge.unfinished}</Badge>}
                <span>{knowledge.documents} {knowledge.documents === 1 ? "document" : "documents"}</span>
                <span>{usedBy(knowledge.id) ? `Used by ${usedBy(knowledge.id)}` : "Not used yet"}</span>
              </>
            }
            actions={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${knowledge.name}`} title="Delete" onClick={() => setToDelete(knowledge)}><Trash2 className="text-muted-foreground" /></Button>}
          />
        )}
      </LibraryList>
      {creating && <KnowledgeForm onClose={() => setCreating(false)} onSaved={(saved) => router.push(`/studio/knowledge/${saved.id}`)} />}
      <ConfirmDelete name={toDelete?.name ?? null} onClose={() => setToDelete(null)} onDelete={async () => { await knowledgeApi.delete(toDelete!.id); await Promise.all([reload(), refresh()]); }}>
        Its documents go too, and agents that use it can&apos;t search it any more.
      </ConfirmDelete>
    </Page>
  );
}

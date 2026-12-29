"use client";

import { useState } from "react";
import { Cpu, Plus, Trash2 } from "lucide-react";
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
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { ApiKey } from "@/studio/lib/types/api-keys-2";
import { findProvider, normalizeProvider, PRACTICE } from "@/studio/lib/validations/models";
import { ModelForm } from "@/studio/models/model-form";

export default function ModelsPage() {
  const { items, error, reload } = useList(apiKeysApi.getApiKeys);
  const { agents, teams } = useAssistants();
  const [open, setOpen] = useState<{ dialog: "form" | "delete"; model?: ApiKey } | null>(null);
  const close = () => setOpen(null);
  const { items: knowledge } = useList(knowledgeApi.getAll);
  const usedBy = (id: string) => [...agents, ...teams, ...(knowledge ?? [])].filter((a) => a.api_key_id === id).length;
  const create = <Button onClick={() => setOpen({ dialog: "form" })}><Plus /> Connect a model</Button>;

  return (
    <Page>
      <PageIntro title="Models" actions={<><ViewSwitch page="models" />{create}</>}>The AI models your agents run on, and the ones that find passages in your knowledge. Each agent picks one, so you can mix providers.</PageIntro>
      <LibraryList page="models" items={items} error={error} empty={<EmptyState icon={<Cpu />} title="No models yet" action={create}>Connect OpenAI, Anthropic, Gemini, Groq, Ollama or any server that speaks OpenAI&apos;s API. It&apos;s the first step to an agent. No API key yet? The practice model runs without one.</EmptyState>}>
        {(model, view) => (
          <LibraryCard
            key={model.id}
            view={view}
            onOpen={() => setOpen({ dialog: "form", model })}
            media={<ItemMedia variant="icon" className="size-11"><Cpu /></ItemMedia>}
            title={model.name}
            description={<>{findProvider(normalizeProvider(model.provider_name))?.label ?? model.provider_name}{model.provider_name !== PRACTICE && <>, <span className="font-mono text-xs">{model.model_name}</span></>}</>}
            footer={
              <>
                {model.key_state === "lost" && <Badge variant="outline" className="rounded-full border-destructive text-destructive">Enter the API key again</Badge>}
                {model.kind === "embedding" && <Badge variant="secondary" className="rounded-full">For knowledge</Badge>}
                <span>{usedBy(model.id) ? `Used by ${usedBy(model.id)}` : "Not used yet"}</span>
                {model.base_url && <span className="truncate">{model.base_url}</span>}
              </>
            }
            actions={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${model.name}`} title="Delete" onClick={() => setOpen({ dialog: "delete", model })}><Trash2 className="text-muted-foreground" /></Button>}
          />
        )}
      </LibraryList>
      {open?.dialog === "form" && <ModelForm model={open.model} onClose={close} onSaved={reload} />}
      <ConfirmDelete name={open?.dialog === "delete" ? open.model!.name : null} onClose={close} onDelete={async () => { await apiKeysApi.deleteApiKey(open!.model!.id); await reload(); }}>
        A model that an agent, a team or a knowledge base uses can&apos;t be deleted.
      </ConfirmDelete>
    </Page>
  );
}

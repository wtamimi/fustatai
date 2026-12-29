"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { ModelSelect } from "@/studio/builder/model-select";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { ApiKey } from "@/studio/lib/types/api-keys-2";
import type { KnowledgeBase } from "@/studio/lib/types/knowledge";
import { type Errors, validate } from "@/studio/lib/validate";
import { knowledgeSchema } from "@/studio/lib/validations/knowledge";
import { ModelForm } from "@/studio/models/model-form";

interface KnowledgeFormProps {
  /** The saved one, or nothing for a new one. */
  knowledge?: KnowledgeBase;
  onClose: () => void;
  onSaved: (saved: KnowledgeBase) => void;
}

/** The name, subject and embedding model of a knowledge base. */
export function KnowledgeForm({ knowledge, onClose, onSaved }: KnowledgeFormProps) {
  const [draft, setDraft] = useState({ name: knowledge?.name ?? "", description: knowledge?.description ?? "", api_key_id: knowledge?.api_key_id ?? "" });
  const [models, setModels] = useState<ApiKey[] | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const locked = !!knowledge && knowledge.documents > 0;

  const set = (change: Partial<typeof draft>) => {
    setDraft((before) => ({ ...before, ...change }));
    setErrors((before) => ({ ...before, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) }));
  };

  useEffect(() => {
    apiKeysApi.getApiKeys().then((all) => {
      const found = all.filter((model) => model.kind === "embedding");
      setModels(found);
      setDraft((before) => ({ ...before, api_key_id: before.api_key_id || (found[0]?.id ?? "") }));
    }).catch(() => setModels([]));
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = validate(knowledgeSchema, draft);
    setErrors(problems ?? {});
    if (problems) return;
    setSaving(true);
    try {
      onSaved(knowledge ? await knowledgeApi.update(knowledge.id, draft) : await knowledgeApi.create(draft));
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the knowledge base"));
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{knowledge ? `Edit ${knowledge.name}` : "New knowledge base"}</DialogTitle>
          <DialogDescription>Documents about one subject, for your agents to search.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="min-w-0 space-y-5">
          <Field label="Name" error={errors.name}>
            {(control) => <Input {...control} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Company policies" />}
          </Field>
          <Field label="What it is about" error={errors.description} hint="Agents go by this when they decide whether to search it.">
            {(control) => <Textarea {...control} value={draft.description} onChange={(e) => set({ description: e.target.value })} placeholder="Leave, travel, expenses and working hours, as the handbook has them" className="min-h-16 field-sizing-content" />}
          </Field>
          <Field
            label="Embedding model"
            error={errors.api_key_id}
            hint={locked ? "Fixed, because the documents here were read with it. For another one, make a new knowledge base." : "Finds passages by meaning. It can't change once there are documents."}
          >
            {(control) => (
              <div className="flex flex-wrap gap-2">
                {models && models.length > 0 && <ModelSelect {...control} models={models} value={draft.api_key_id} onChange={(api_key_id) => set({ api_key_id })} disabled={locked} className="flex-1" />}
                {models && !locked && (
                  <Button type="button" variant="outline" onClick={() => setConnecting(true)}><Plus /> {models.length ? "Connect another" : "Connect an embedding model"}</Button>
                )}
              </div>
            )}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />} {knowledge ? "Save" : "Create"}</Button>
          </DialogFooter>
        </form>
        {connecting && (
          <ModelForm
            only="embedding"
            onClose={() => setConnecting(false)}
            onSaved={(model) => { setModels([...(models ?? []), model]); set({ api_key_id: model.id }); }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

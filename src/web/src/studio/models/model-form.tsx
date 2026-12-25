"use client";

import { FormEvent, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import type { ApiKey } from "@/studio/lib/types/api-keys-2";
import { type Errors, validate } from "@/studio/lib/validate";
import { modelSchema, needsNoKey, normalizeProvider, PRACTICE, PROVIDERS } from "@/studio/lib/validations/models";

export function ModelForm({ model, onClose, onSaved }: { model?: ApiKey; onClose: () => void; onSaved: () => void }) {
  const [draft, setDraft] = useState({
    name: model?.name ?? "", provider_name: model ? normalizeProvider(model.provider_name) : "", model_name: model?.model_name ?? "",
    base_url: model?.base_url ?? "", secret_key: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const provider = PROVIDERS.find((p) => p.value === draft.provider_name);

  // A saved key is only ever sent where it was meant to go, so the service asks for it again.
  const moved = !!model && (draft.provider_name !== normalizeProvider(model.provider_name) || draft.base_url.trim() !== (model.base_url ?? "").trim());
  const needsKey = moved && !needsNoKey(draft.provider_name);

  const hadKey = !!model && model.key_state !== "none";
  const isPractice = draft.provider_name === PRACTICE;

  const set = (change: Partial<typeof draft>) => {
    setDraft({ ...draft, ...change });
    setErrors({ ...errors, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) });
  };

  const setProvider = (value: string) => set({
    provider_name: value,
    base_url: PROVIDERS.find((p) => p.value === value)?.baseUrl ?? "",
    ...(value === PRACTICE ? { model_name: PRACTICE, name: draft.name || "Practice model", secret_key: "" } : isPractice && { model_name: "" }),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = { ...validate(modelSchema, draft), ...(needsKey && !draft.secret_key.trim() && { secret_key: hadKey ? "Enter the key again" : "Enter the key" }) };
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setSaving(true);
    try {
      const body = { ...draft, base_url: draft.base_url.trim() || null };
      await (model ? apiKeysApi.updateApiKey(model.id, body) : apiKeysApi.createApiKey(body));
      toast.success(model ? "Saved" : `${draft.name} is connected`);
      onSaved();
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the model"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{model ? `Edit ${model.name}` : "Connect a model"}</DialogTitle>
          <DialogDescription>Your agents and teams run on it, through your own account with the provider.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          <Field label="Provider" error={errors.provider_name} hint={provider?.hint}>
            {(control) => (
              <Select value={draft.provider_name} onValueChange={setProvider}>
                <SelectTrigger className="w-full" {...control}><SelectValue placeholder="Pick a provider" /></SelectTrigger>
                <SelectContent>{PROVIDERS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Name" error={errors.name} hint="How you'll recognize it when you build an agent.">
            {(control) => <Input {...control} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Work account" />}
          </Field>
          {!isPractice && (
            <>
              <Field label="Model" error={errors.model_name} hint="The exact id from your provider's list of models.">
                {(control) => <Input {...control} value={draft.model_name} onChange={(e) => set({ model_name: e.target.value })} placeholder="The model's id" className="font-mono" />}
              </Field>
              <Field label="Key" error={errors.secret_key} hint={needsKey && hadKey ? "Needed again, because you changed the provider or the address." : model?.key_state === "lost" ? "The saved key can't be read any more. Enter it again." : model?.key_state === "saved" ? "Leave it empty to keep the saved key." : "It is stored encrypted and never shown again."}>
                {(control) => <Input {...control} type="password" autoComplete="off" value={draft.secret_key} onChange={(e) => set({ secret_key: e.target.value })} placeholder={model?.key_state === "saved" && !moved ? "Saved" : "The key from your provider"} />}
              </Field>
              <Field label="Address (optional)" error={errors.base_url} hint="Only for Ollama, a proxy or a server that speaks OpenAI's API.">
                {(control) => <Input {...control} type="url" value={draft.base_url} onChange={(e) => set({ base_url: e.target.value })} placeholder="https://models.example.com/v1" />}
              </Field>
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />} {model ? "Save" : "Connect"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

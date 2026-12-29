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
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import type { ApiKey, ModelKind } from "@/studio/lib/types/api-keys-2";
import { type Errors, validate } from "@/studio/lib/validate";
import { findProvider, modelSchema, needsNoKey, normalizeProvider, OLLAMA_KEY, PRACTICE, practiceSchema, PROVIDERS } from "@/studio/lib/validations/models";

/** Where a saved model is called. Older ones were saved without an endpoint, which means the provider's own. */
const savedEndpoint = (model: ApiKey) => model.base_url?.trim() || findProvider(normalizeProvider(model.provider_name))?.endpoint || "";

/** Where the text of the documents goes. */
function embeddingHint(provider: string, endpoint: string) {
  if (provider === PRACTICE) return "It only matches words, so you can try knowledge bases without a download or a key.";
  if (provider === "ollama" && /\/\/(localhost|127\.0\.0\.1)\b/.test(endpoint)) return "It runs on your own computer, so the text of your documents stays there.";
  return "The text of your documents, and each question, is sent to this provider.";
}

/** What a new model starts with. For knowledge that is a small one on their own computer, so documents stay there. */
function startFor(kind: ModelKind) {
  if (kind === "chat") return { kind, name: "", provider_name: "", model_name: "", base_url: "", secret_key: "" };
  const ollama = findProvider("ollama")!;
  return { kind, name: "Local embeddings", provider_name: ollama.value, model_name: ollama.embeddings![0], base_url: ollama.endpoint, secret_key: OLLAMA_KEY };
}

interface ModelFormProps {
  model?: ApiKey;
  /** Connects a new model of this kind, without asking which. */
  only?: ModelKind;
  onClose: () => void;
  onSaved: (saved: ApiKey) => void;
}

export function ModelForm({ model, only, onClose, onSaved }: ModelFormProps) {
  const savedProvider = model && normalizeProvider(model.provider_name);
  const [draft, setDraft] = useState(model ? {
    kind: model.kind, name: model.name, provider_name: savedProvider!, model_name: model.model_name, base_url: savedEndpoint(model), secret_key: "",
  } : startFor(only ?? "chat"));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const provider = findProvider(draft.provider_name);
  const isPractice = draft.provider_name === PRACTICE;
  const embeds = draft.kind === "embedding";
  const suggested = (embeds ? provider?.embeddings : provider?.models) ?? [];

  // A saved key is only ever sent where it was meant to go, so the service asks for it again.
  const moved = !!model && (draft.provider_name !== savedProvider || draft.base_url.trim() !== savedEndpoint(model));
  const optionalKey = needsNoKey(draft.provider_name);
  const needsKey = (!model || moved) && !optionalKey;
  const hadKey = !!model && model.key_state !== "none";

  const set = (change: Partial<typeof draft>) => {
    setDraft({ ...draft, ...change });
    setErrors({ ...errors, ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])) });
  };

  /** Fills in what goes with a provider: its endpoint, and for the saved one also what was saved. */
  const setProvider = (value: string) => {
    const back = model && value === savedProvider;
    set({
      provider_name: value,
      secret_key: !model && value === "ollama" ? OLLAMA_KEY : "", // never the one typed for another provider
      base_url: back ? savedEndpoint(model) : findProvider(value)?.endpoint ?? "",
      model_name: back ? model.model_name : value === PRACTICE ? PRACTICE : "",
      ...(value === PRACTICE && { name: model ? draft.name : embeds ? "Practice embeddings" : draft.name || "Practice model" }),
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = {
      ...validate(isPractice ? practiceSchema : modelSchema, draft),
      ...(needsKey && !draft.secret_key.trim() && { secret_key: hadKey ? "Enter the API key again" : "Enter the API key" }),
    };
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setSaving(true);
    try {
      const body = { ...draft, base_url: draft.base_url.trim() || null };
      const saved = await (model ? apiKeysApi.updateApiKey(model.id, body) : apiKeysApi.createApiKey(body));
      toast.success(model ? "Saved" : `${draft.name} is connected`);
      onSaved(saved);
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the model"));
    } finally {
      setSaving(false);
    }
  };

  const keyHint = needsKey && hadKey ? "Needed again, because you changed the provider or the endpoint."
    : moved && hadKey ? "The saved one doesn't go to another endpoint. Enter one if this endpoint needs it."
    : model?.key_state === "lost" ? "The saved API key can't be read any more. Enter it again."
    : model?.key_state === "saved" ? "Leave it empty to keep the saved one."
    : model && optionalKey ? "Ollama on your own computer needs none. Its cloud needs your own key."
    : optionalKey ? <>Filled in with &ldquo;ollama&rdquo;, which is enough for Ollama on your own computer. Its cloud needs your own key.</>
    : "It is stored encrypted and never shown again.";

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{model ? `Edit ${model.name}` : only === "embedding" ? "Connect an embedding model" : "Connect a model"}</DialogTitle>
          <DialogDescription>{embeds ? "Knowledge bases use it to find passages by their meaning." : "Your agents and teams run on it, through your own account with the provider."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => { event.stopPropagation(); submit(event); }} noValidate className="min-w-0 space-y-5">
          {!model && !only && (
            <ToggleGroup type="single" variant="outline" value={draft.kind} onValueChange={(kind) => { if (kind) { setDraft(startFor(kind as ModelKind)); setErrors({}); } }} aria-label="What it is for" className="w-full">
              <ToggleGroupItem value="chat">For agents</ToggleGroupItem>
              <ToggleGroupItem value="embedding">For knowledge</ToggleGroupItem>
            </ToggleGroup>
          )}
          <Field label="Provider" error={errors.provider_name} hint={embeds ? embeddingHint(draft.provider_name, draft.base_url) : provider?.hint}>
            {(control) => (
              <Select value={draft.provider_name} onValueChange={setProvider}>
                <SelectTrigger className="w-full" {...control}><SelectValue placeholder="Pick a provider" /></SelectTrigger>
                <SelectContent>{PROVIDERS.filter((p) => !embeds || p.embeddings).map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Name" error={errors.name} hint={`How you'll recognize it when you ${embeds ? "make a knowledge base" : "build an agent"}.`}>
            {(control) => <Input {...control} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder={embeds ? "Local embeddings" : "Production model"} />}
          </Field>
          {!isPractice && (
            <>
              <Field label="Model ID" error={errors.model_name} hint={!provider ? "Pick a provider first to see its latest models." : embeds && draft.provider_name === "ollama" && draft.model_name.trim() ? <>Download it once, in a terminal: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">ollama pull {draft.model_name.trim()}</code></> : "Pick one of the latest, or type any other ID from the provider's list."}>
                {(control) => (
                  <>
                    <Input {...control} value={draft.model_name} onChange={(e) => set({ model_name: e.target.value })} placeholder={provider ? `For example ${suggested[0]}` : "The model's ID"} className="font-mono" />
                    {provider && (
                      <div role="group" aria-label="Suggested models" className="flex flex-wrap gap-1.5 py-1">
                        {suggested.map((id) => (
                          <Button key={id} type="button" size="sm" variant="outline" aria-pressed={id === draft.model_name} onClick={() => set({ model_name: id })} className="h-7 rounded-full px-3 font-mono text-xs font-normal aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground">{id}</Button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </Field>
              <Field label="Endpoint" error={errors.base_url} hint="Filled in with the provider's own. Change it for a proxy or your own server.">
                {(control) => <Input {...control} type="url" value={draft.base_url} onChange={(e) => set({ base_url: e.target.value })} placeholder="https://api.example.com/v1" className="font-mono" />}
              </Field>
              <Field label={optionalKey ? "API key (optional)" : "API key"} error={errors.secret_key} hint={keyHint}>
                {(control) => <Input {...control} type="text" autoComplete="off" spellCheck={false} autoCapitalize="off" className="[-webkit-text-security:disc]" value={draft.secret_key} onChange={(e) => set({ secret_key: e.target.value })} placeholder={model?.key_state === "saved" && !moved ? "Saved" : "The API key from your provider"} />}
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

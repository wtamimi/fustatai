"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, CircleAlert, Loader2, Play } from "lucide-react";
import { Markdown } from "@/hub/chat/markdown";
import { apiErrorMessage } from "@/shared/api/client";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { Textarea } from "@/shared/ui/textarea";
import { ModelSelect } from "@/studio/builder/model-select";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { skillsApi } from "@/studio/lib/api/skills";
import type { ApiKey } from "@/studio/lib/types/api-keys-2";
import type { Skill, SkillTestResult } from "@/studio/lib/types/skills";

/** Runs the skill on its own: a throwaway agent with only this skill answers one request. */
export function SkillTest({ skill }: { skill?: Skill }) {
  const [models, setModels] = useState<ApiKey[] | null>(null);
  const [model, setModel] = useState("");
  const [message, setMessage] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SkillTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiKeysApi.getChatModels().then((keys) => {
      setModels(keys);
      setModel(keys[0]?.id ?? "");
    }).catch(() => setModels([]));
  }, []);

  const run = async () => {
    if (!skill) return;
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      setResult(await skillsApi.test(skill.id, model, message));
    } catch (err) {
      setError(apiErrorMessage(err, "The test didn't finish"));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-full space-y-5 overflow-y-auto p-5">
      <Field label="A request this skill should handle" hint="A test agent that has only this skill answers it.">
        {(control) => <Textarea {...control} value={message} onChange={(e) => setMessage(e.target.value)} disabled={!skill || running} className="min-h-28 bg-card" placeholder={skill ? "Write up these notes: Sara and Omar agreed to…" : "Save the skill, then try it here."} />}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {models && <ModelSelect aria-label="Model" models={models} value={model} onChange={setModel} className="bg-card" />}
        <Button onClick={run} disabled={!skill || running || !model || !message.trim()}>{running ? <Loader2 className="animate-spin" /> : <Play />} {running ? "Running…" : "Run it"}</Button>
      </div>
      {error && <Alert variant="destructive"><CircleAlert /><AlertDescription>{error}</AlertDescription></Alert>}
      {result && (
        <section aria-label="Result" className="rounded-xl border bg-card">
          <div className="border-b px-4 py-3">
            <p className={`flex items-center gap-2 font-medium ${result.skill_loaded ? "text-success" : "text-warning"}`}>
              {result.skill_loaded ? <CheckCircle2 className="size-4" /> : <CircleAlert className="size-4" />}
              {result.skill_loaded ? "The agent read the skill" : "The agent answered without reading the skill"}
            </p>
            {!result.skill_loaded && <p className="mt-1 text-sm text-muted-foreground">Try a request that fits the description better, or make the description clearer.</p>}
          </div>
          <div className="p-4"><Markdown>{result.output}</Markdown></div>
          <details className="group border-t px-4 py-3 text-sm">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-muted-foreground"><ChevronRight className="size-4 transition-transform group-open:rotate-90" /> Every step ({result.messages.length})</summary>
            <ol className="mt-3 space-y-2">
              {result.messages.map((m, i) => (
                <li key={i} className="rounded-md border p-2.5">
                  <p className="text-xs font-medium text-muted-foreground">{m.type === "human" ? "Request" : m.type === "tool" ? `Result of ${m.name ?? "a tool"}` : "Agent"}</p>
                  {m.tool_calls?.map((c, j) => <p key={j} className="font-mono text-xs wrap-anywhere">{c.name}({JSON.stringify(c.args)})</p>)}
                  {m.content && <pre className="mt-1 max-h-48 overflow-auto text-xs whitespace-pre-wrap">{m.content}</pre>}
                </li>
              ))}
            </ol>
          </details>
        </section>
      )}
    </div>
  );
}

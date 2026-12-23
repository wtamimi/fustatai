"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CheckCircle2, CircleAlert, Loader2, Play } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { apiKeysApi } from "@/studio/lib/api/api-keys-2";
import { skillsApi } from "@/studio/lib/api/skills";
import { ApiKey } from "@/studio/lib/types/api-keys-2";
import { Skill, SkillTestResult } from "@/studio/lib/types/skills";
import { apiErrorMessage } from "@/shared/api/client";

/** Run the skill on its own: a throwaway agent with only this skill answers one message. */
export function SkillTest({ skill }: { skill: Skill }) {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [apiKeyId, setApiKeyId] = useState("");
  const [message, setMessage] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SkillTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiKeysApi.getApiKeys().then((keys) => {
      setApiKeys(keys);
      if (keys[0]) setApiKeyId(keys[0].id);
    });
  }, []);

  const run = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      setResult(await skillsApi.test(skill.id, apiKeyId, message));
    } catch (err) {
      setError(apiErrorMessage(err, "The test run failed"));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Test this skill</CardTitle>
          <CardDescription>Write a request this skill should handle. The test agent sees only this skill and saves nothing.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>LLM connection</Label>
            <Select value={apiKeyId} onValueChange={setApiKeyId}>
              <SelectTrigger>
                <SelectValue placeholder={apiKeys.length ? "Select an LLM connection" : "Add an LLM connection first"} />
              </SelectTrigger>
              <SelectContent>
                {apiKeys.map((key) => (
                  <SelectItem key={key.id} value={key.id}>
                    {key.name} ({key.provider_name} · {key.model_name})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="skill-test-message">Request</Label>
            <Textarea id="skill-test-message" value={message} onChange={(e) => setMessage(e.target.value)} className="min-h-24" />
          </div>
          <div className="flex justify-end">
            <Button onClick={run} disabled={running || !apiKeyId || !message.trim()}>
              {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
              Run test
            </Button>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              {result.skill_loaded ? (
                <><CheckCircle2 className="h-4 w-4 text-green-600" /> The agent read the skill</>
              ) : (
                <><CircleAlert className="h-4 w-4 text-amber-600" /> The agent answered without reading the skill</>
              )}
            </CardTitle>
            {!result.skill_loaded && (
              <CardDescription>Try a request that matches the description more closely, or sharpen the description.</CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.output}</ReactMarkdown>
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">Show every step ({result.messages.length})</summary>
              <ol className="mt-2 space-y-2">
                {result.messages.map((m, i) => (
                  <li key={i} className="rounded border p-2">
                    <div className="text-xs font-medium uppercase text-muted-foreground">{m.type}{m.name ? ` · ${m.name}` : ""}</div>
                    {m.tool_calls?.map((c, j) => (
                      <div key={j} className="font-mono text-xs">calls {c.name}({JSON.stringify(c.args)})</div>
                    ))}
                    {m.content && <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{m.content}</pre>}
                  </li>
                ))}
              </ol>
            </details>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

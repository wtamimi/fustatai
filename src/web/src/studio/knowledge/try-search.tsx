"use client";

import { FormEvent, useState } from "react";
import { CircleAlert, Loader2, Search } from "lucide-react";
import { Passage } from "@/hub/chat/sources";
import { apiErrorMessage } from "@/shared/api/client";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { Textarea } from "@/shared/ui/textarea";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { FoundPassage } from "@/studio/lib/types/knowledge";

/** Shows the passages an agent would get. No chat model is involved, so it tells whether a document was read well. */
export function TrySearch({ knowledgeId, hasDocuments }: { knowledgeId: string; hasDocuments: boolean }) {
  const [question, setQuestion] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<FoundPassage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const search = async (event?: FormEvent) => {
    event?.preventDefault();
    if (searching || !hasDocuments || !question.trim()) return;
    setSearching(true);
    setError(null);
    try {
      setFound(await knowledgeApi.search(knowledgeId, question.trim()));
    } catch (err) {
      setFound(null);
      setError(apiErrorMessage(err, "The search didn't finish"));
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="h-full space-y-5 overflow-y-auto p-5">
      <form onSubmit={search} className="space-y-3">
        <Field label="A question your documents answer" hint="Shows the passages an agent would get. It uses no chat model.">
          {(control) => (
            <Textarea
              {...control} rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} disabled={!hasDocuments} className="min-h-16 field-sizing-content bg-card"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); search(); } }}
              placeholder={hasDocuments ? "How many days of leave do we get?" : "Add a document first."}
            />
          )}
        </Field>
        <div className="flex justify-end"><Button type="submit" disabled={searching || !hasDocuments || !question.trim()}>{searching ? <Loader2 className="animate-spin" /> : <Search />} Search</Button></div>
      </form>
      {error && <Alert variant="destructive"><CircleAlert /><AlertDescription>{error}</AlertDescription></Alert>}
      {found && (
        <section aria-label="Passages found" className="space-y-3">
          <h3 className="text-sm text-muted-foreground">{found.length ? "The closest passages, best first" : "Nothing to search yet. Wait until a document is read."}</h3>
          {found.map((passage, i) => <Passage key={i} passage={passage} title={passage.document} />)}
        </section>
      )}
    </div>
  );
}

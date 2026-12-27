"use client";

import { ChangeEvent, useState } from "react";
import { FilePlus, Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Markdown } from "@/hub/chat/markdown";
import { apiErrorMessage } from "@/shared/api/client";
import { HeaderTitle, PageHeader } from "@/shared/layout/app-header";
import { useLeaveGuard } from "@/shared/lib/use-leave-guard";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Textarea } from "@/shared/ui/textarea";
import { SplitView } from "@/studio/builder/split-view";
import { skillsApi } from "@/studio/lib/api/skills";
import type { Skill, SkillInput } from "@/studio/lib/types/skills";
import { type Errors, validate } from "@/studio/lib/validate";
import { skillSchema } from "@/studio/lib/validations/skills";
import { SkillTest } from "./skill-test";

const STARTER = `# Skill title

## When to use
- Describe the requests this skill is for.

## Steps
1. First step.
2. Second step.
`;

const BLANK: SkillInput = { name: "", description: "", content: STARTER, files: {} };

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
}

/** A skill in the Agent Skills format on the left, and a test run of the saved version on the right. */
export function SkillEditor({ skill, onSaved }: { skill?: Skill; onSaved: (skill: Skill) => void }) {
  const [draft, setDraft] = useState(() => {
    const { name, description, content } = skill ?? BLANK;
    return { name, description, content };
  });
  const [files, setFiles] = useState<[string, string][]>(Object.entries((skill ?? BLANK).files));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const body: SkillInput = { ...draft, files: Object.fromEntries(files.filter(([path]) => path.trim()).map(([path, text]) => [path.trim(), text])) };
  const { name, description, content, files: savedFiles } = skill ?? BLANK;
  const changed = JSON.stringify(body) !== JSON.stringify({ name, description, content, files: savedFiles });
  const dirty = !skill || changed;
  useLeaveGuard(changed);

  const set = (key: keyof typeof draft) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setDraft({ ...draft, [key]: event.target.value });
    setErrors({ ...errors, [key]: undefined });
  };
  const setFile = (index: number, file: [string, string]) => setFiles(files.map((f, i) => (i === index ? file : f)));

  const save = async () => {
    const problems = validate(skillSchema, body);
    if (problems) {
      setErrors(problems);
      toast.error("Some fields still need an answer", { description: Object.values(problems)[0] });
      return;
    }
    setSaving(true);
    try {
      const saved = skill ? await skillsApi.update(skill.id, body) : await skillsApi.create(body);
      toast.success("Saved");
      onSaved(saved);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the skill"));
    } finally {
      setSaving(false);
    }
  };

  const editor = (
    <div className="mx-auto max-w-3xl space-y-7 px-4 py-6 md:px-8">
      <Field label="Name" error={errors.name} hint="Lowercase with hyphens, like meeting-notes.">
        {(control) => <Input {...control} value={draft.name} onChange={set("name")} onBlur={() => setDraft((d) => ({ ...d, name: slugify(d.name) }))} placeholder="meeting-notes" />}
      </Field>
      <Field label="Description" error={errors.description} hint="Agents see only this at first, and read the rest when a task fits it. Say what it does and when to use it.">
        {(control) => <Textarea {...control} value={draft.description} onChange={set("description")} maxLength={1024} className="min-h-16 field-sizing-content" placeholder="Writes up meetings as a summary, decisions and actions. Use it for any meeting notes or transcript." />}
      </Field>
      <section aria-labelledby="instructions">
        <h2 id="instructions" className="mb-2 text-lg font-medium">Instructions</h2>
        <Tabs defaultValue="write">
          <TabsList>
            <TabsTrigger value="write">Write</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
            <TabsTrigger value="file">SKILL.md</TabsTrigger>
          </TabsList>
          <TabsContent value="write">
            <Textarea aria-label="Instructions" value={draft.content} onChange={set("content")} className="min-h-96 font-mono text-sm leading-relaxed" />
          </TabsContent>
          <TabsContent value="preview"><div className="min-h-96 rounded-md border bg-card p-5"><Markdown>{draft.content}</Markdown></div></TabsContent>
          <TabsContent value="file">
            <pre className="min-h-96 overflow-auto rounded-md border bg-muted p-5 text-xs leading-relaxed whitespace-pre-wrap">{`---\nname: ${draft.name || "skill-name"}\ndescription: ${draft.description || "…"}\n---\n\n${draft.content}`}</pre>
          </TabsContent>
        </Tabs>
      </section>
      <section aria-labelledby="files">
        <div className="flex items-center justify-between gap-3">
          <h2 id="files" className="text-lg font-medium">Supporting files</h2>
          <Button variant="ghost" size="sm" className="text-primary" onClick={() => setFiles([...files, ["", ""]])}><FilePlus /> Add a file</Button>
        </div>
        <p className="mb-3 text-sm text-muted-foreground">Templates or examples the instructions point to. Agents read them; they never run them.</p>
        <div className="space-y-4">
          {files.map(([path, text], index) => (
            <div key={index} className="space-y-2 rounded-xl border bg-card p-3">
              <div className="flex items-center gap-2">
                <Input aria-label={`File ${index + 1} path`} value={path} placeholder="reference/template.md" onChange={(e) => setFile(index, [e.target.value, text])} />
                <Button variant="ghost" size="icon" aria-label={`Remove ${path || "file"}`} onClick={() => setFiles(files.filter((_, i) => i !== index))}><Trash2 /></Button>
              </div>
              <Textarea aria-label={`File ${index + 1} text`} value={text} onChange={(e) => setFile(index, [path, e.target.value])} className="min-h-32 font-mono text-xs" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );

  return (
    <>
      <PageHeader actions={<Button onClick={save} disabled={saving || !dirty}>{saving ? <Loader2 className="animate-spin" /> : <Save />} Save</Button>}>
        <HeaderTitle>{draft.name || "New skill"}</HeaderTitle>
        {dirty && <Badge variant="secondary" className="max-lg:hidden">Unsaved changes</Badge>}
      </PageHeader>
      <SplitView main={editor} mainLabel="Skill" sideTitle="Try it" sideNote={skill && (dirty ? "Runs the saved version. Save to try your changes." : "Nothing it writes is kept")} side={<SkillTest skill={skill} />} />
    </>
  );
}

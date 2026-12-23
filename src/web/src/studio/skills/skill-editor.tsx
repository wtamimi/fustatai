"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FilePlus, Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Skill, SkillInput } from "@/studio/lib/types/skills";
import { skillsApi } from "@/studio/lib/api/skills";
import { apiErrorMessage } from "@/shared/api/client";

const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const STARTER = `# Skill title

## When to use
- Describe the requests this skill is for.

## Steps
1. First step.
2. Second step.
`;

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
}

/** Edit a skill in the Agent Skills format: name, description, SKILL.md body and supporting files. */
export function SkillEditor({ skill, onSaved }: { skill?: Skill; onSaved: (skill: Skill) => void }) {
  const [name, setName] = useState(skill?.name ?? "");
  const [description, setDescription] = useState(skill?.description ?? "");
  const [content, setContent] = useState(skill?.content ?? STARTER);
  const [files, setFiles] = useState<[string, string][]>(Object.entries(skill?.files ?? {}));
  const [saving, setSaving] = useState(false);

  const nameError = name && !NAME_RE.test(name) ? "Use lowercase letters, digits and single hyphens, e.g. report-writer" : null;
  const canSave = name && !nameError && description.trim() && !saving;

  const preview = `---\nname: ${name || "skill-name"}\ndescription: ${description || "…"}\n---\n\n${content}`;

  const save = async () => {
    setSaving(true);
    const body: SkillInput = {
      name,
      description: description.trim(),
      content,
      files: Object.fromEntries(files.filter(([path]) => path.trim()).map(([path, text]) => [path.trim(), text])),
    };
    try {
      const saved = skill ? await skillsApi.update(skill.id, body) : await skillsApi.create(body);
      toast.success(skill ? "Skill saved" : "Skill created");
      onSaved(saved);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to save the skill"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>About this skill</CardTitle>
          <CardDescription>Agents see the name and description first and read the rest only when a task needs it.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="skill-name">Name</Label>
            <Input id="skill-name" value={name} placeholder="report-writer" onChange={(e) => setName(e.target.value)} onBlur={() => setName(slugify(name))} />
            {nameError ? <p className="text-xs text-destructive">{nameError}</p> : <p className="text-xs text-muted-foreground">Lowercase with hyphens, up to 64 characters.</p>}
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="skill-description">Description</Label>
            <Textarea
              id="skill-description"
              value={description}
              maxLength={1024}
              placeholder="What the skill does and when an agent should use it"
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-16"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Instructions (SKILL.md)</CardTitle>
          <CardDescription>Markdown the agent follows. Scripts in skills are reference only: agents never run them.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="write">
            <TabsList>
              <TabsTrigger value="write">Write</TabsTrigger>
              <TabsTrigger value="preview">Preview</TabsTrigger>
              <TabsTrigger value="file">SKILL.md file</TabsTrigger>
            </TabsList>
            <TabsContent value="write">
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} className="min-h-80 font-mono text-sm" />
            </TabsContent>
            <TabsContent value="preview">
              <div className="prose prose-sm max-w-none rounded-md border p-4 dark:prose-invert">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
              </div>
            </TabsContent>
            <TabsContent value="file">
              <pre className="max-h-96 overflow-auto rounded-md border bg-muted p-4 text-xs">{preview}</pre>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle>Supporting files</CardTitle>
            <CardDescription>Templates, references or examples the instructions point to, e.g. reference/template.md.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => setFiles([...files, ["", ""]])}>
            <FilePlus className="mr-2 h-4 w-4" />
            Add file
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {files.length === 0 && <p className="text-sm text-muted-foreground">No supporting files.</p>}
          {files.map(([path, text], index) => (
            <div key={index} className="space-y-2 rounded-md border p-3">
              <div className="flex items-center gap-2">
                <Input
                  value={path}
                  placeholder="reference/template.md"
                  onChange={(e) => setFiles(files.map((f, i) => (i === index ? [e.target.value, f[1]] : f)))}
                />
                <Button variant="ghost" size="icon" onClick={() => setFiles(files.filter((_, i) => i !== index))} aria-label="Remove file">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <Textarea
                value={text}
                onChange={(e) => setFiles(files.map((f, i) => (i === index ? [f[0], e.target.value] : f)))}
                className="min-h-32 font-mono text-xs"
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={!canSave}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {skill ? "Save skill" : "Create skill"}
        </Button>
      </div>
    </div>
  );
}

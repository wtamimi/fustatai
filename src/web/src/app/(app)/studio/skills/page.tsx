"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookOpenCheck, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Badge } from "@/shared/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { LoadingSpinner } from "@/studio/shared/loading-spinner";
import { skillsApi } from "@/studio/lib/api/skills";
import { Skill } from "@/studio/lib/types/skills";
import { apiErrorMessage } from "@/shared/api/client";

export default function SkillsPage() {
  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [toDelete, setToDelete] = useState<Skill | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = () => skillsApi.getAll().then(setSkills).catch((e) => toast.error(apiErrorMessage(e, "Failed to load skills")));
  useEffect(() => {
    load();
  }, []);

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const skill = await skillsApi.importFile(file);
      toast.success(`Imported ${skill.name}`);
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Import failed"));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const onDelete = async () => {
    if (!toDelete) return;
    try {
      await skillsApi.delete(toDelete.id);
      toast.success("Skill deleted");
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Failed to delete the skill"));
    } finally {
      setToDelete(null);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Skills</h1>
          <p className="mt-1 text-muted-foreground">Reusable instructions in the Agent Skills format (a SKILL.md and its files).</p>
        </div>
        <div className="flex gap-2">
          <input ref={fileInput} type="file" accept=".md,.zip" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <Upload className="mr-2 h-4 w-4" />
            Import SKILL.md or .zip
          </Button>
          <Button asChild>
            <Link href="/studio/skills/new">
              <Plus className="mr-2 h-4 w-4" />
              New skill
            </Link>
          </Button>
        </div>
      </div>

      {skills === null ? (
        <LoadingSpinner />
      ) : skills.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <BookOpenCheck className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No skills yet</h3>
            <p className="max-w-md text-muted-foreground">
              A skill teaches agents how to do one kind of task, such as writing meeting notes. Create one or import a skill folder.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {skills.map((skill) => (
            <Card key={skill.id}>
              <CardHeader>
                <CardTitle className="font-mono text-base">{skill.name}</CardTitle>
                <CardDescription className="line-clamp-3">{skill.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <Badge variant="outline">{Object.keys(skill.files).length} supporting files</Badge>
                <div className="flex gap-1">
                  <Button asChild variant="ghost" size="icon" title="Edit and test">
                    <Link href={`/studio/skills/${skill.id}`}>
                      <Pencil className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" title="Delete" className="text-destructive" onClick={() => setToDelete(skill)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Agents and orchestrators that use this skill will stop seeing it. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

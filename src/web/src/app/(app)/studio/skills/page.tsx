"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { BookOpenCheck, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { ConfirmDelete } from "@/shared/ui/confirm-delete";
import { ItemMedia } from "@/shared/ui/item";
import { EmptyState, Page, PageIntro } from "@/shared/ui/page";
import { LibraryCard } from "@/studio/builder/library-card";
import { LibraryList } from "@/studio/builder/library-list";
import { ViewSwitch } from "@/studio/builder/view-switch";
import { useList } from "@/studio/hooks/use-list";
import { skillsApi } from "@/studio/lib/api/skills";
import type { Skill } from "@/studio/lib/types/skills";

export default function SkillsPage() {
  const { items, error, reload } = useList(skillsApi.getAll);
  const [toDelete, setToDelete] = useState<Skill | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      toast.success(`Imported ${(await skillsApi.importFile(file)).name}`);
      reload();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not import that file"));
    } finally {
      if (picker.current) picker.current.value = "";
    }
  };

  const create = <Button asChild><Link href="/studio/skills/new"><Plus /> New skill</Link></Button>;
  return (
    <Page>
      <PageIntro
        title="Skills"
        actions={
          <>
            <ViewSwitch page="skills" />
            <input ref={picker} type="file" accept=".md,.zip" hidden aria-label="Skill file" onChange={(e) => importFile(e.target.files?.[0])} />
            <Button variant="outline" onClick={() => picker.current?.click()} title="A SKILL.md file, or a .zip of a skill folder"><Upload /> Import a file</Button>
            {create}
          </>
        }
      >
        How to do one kind of job well. An agent reads a skill only when a task calls for it.
      </PageIntro>
      <LibraryList
        page="skills"
        items={items}
        error={error}
        empty={<EmptyState icon={<BookOpenCheck />} title="No skills yet" action={create}>Write one for a job you explain again and again, such as how you like meeting notes written up.</EmptyState>}
      >
        {(skill, view) => (
          <LibraryCard
            key={skill.id}
            view={view}
            href={`/studio/skills/${skill.id}`}
            media={<ItemMedia variant="skill" className="size-11"><BookOpenCheck /></ItemMedia>}
            title={skill.name}
            description={skill.description}
            footer={Object.keys(skill.files).length > 0 && `${Object.keys(skill.files).length} supporting ${Object.keys(skill.files).length === 1 ? "file" : "files"}`}
            actions={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${skill.name}`} title="Delete" onClick={() => setToDelete(skill)}><Trash2 className="text-muted-foreground" /></Button>}
          />
        )}
      </LibraryList>
      <ConfirmDelete name={toDelete?.name ?? null} onClose={() => setToDelete(null)} onDelete={async () => { await skillsApi.delete(toDelete!.id); await reload(); }}>
        Agents and teams that use it will stop seeing it.
      </ConfirmDelete>
    </Page>
  );
}

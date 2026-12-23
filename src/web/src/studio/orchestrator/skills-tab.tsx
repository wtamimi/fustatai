'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { SelectionList } from '@/studio/shared/selection-list';
import { skillsApi } from '@/studio/lib/api/skills';
import { Skill } from '@/studio/lib/types/skills';
import { Orchestrator } from '@/studio/lib/types/orchestrator';

interface SkillsTabProps {
  orchestrator: Orchestrator;
  onUpdate: (fields: Partial<Orchestrator>) => void;
}

export function SkillsTab({ orchestrator, onUpdate }: SkillsTabProps) {
  const [skills, setSkills] = useState<Skill[]>([]);
  useEffect(() => {
    skillsApi.getAll().then(setSkills).catch(() => setSkills([]));
  }, []);

  const selected = (orchestrator.skills ?? []).map((s) => s.skill_id);
  const onChange = (ids: string[]) =>
    onUpdate({
      skills: ids.map((id) => {
        const skill = skills.find((s) => s.id === id)!;
        return { skill_id: id, skill: { id, name: skill.name, description: skill.description } };
      }),
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Skills</CardTitle>
        <CardDescription>Skills the orchestrator itself can read, for example a house style for its final answer.</CardDescription>
      </CardHeader>
      <CardContent>
        <SelectionList
          items={skills.map((s) => ({ id: s.id, name: s.name, description: s.description }))}
          selectedIds={selected}
          onChange={onChange}
          emptyText="You have no skills yet."
          createHref="/studio/skills/new"
          createLabel="Create a skill"
        />
      </CardContent>
    </Card>
  );
}

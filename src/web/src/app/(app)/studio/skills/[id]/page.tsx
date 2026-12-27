"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiErrorMessage } from "@/shared/api/client";
import { BuilderLoading } from "@/studio/builder/builder-loading";
import { skillsApi } from "@/studio/lib/api/skills";
import type { Skill } from "@/studio/lib/types/skills";
import { SkillEditor } from "@/studio/skills/skill-editor";

export default function SkillPage() {
  const { id } = useParams<{ id: string }>();
  const [skill, setSkill] = useState<Skill | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    skillsApi.getById(id).then(setSkill).catch((err) => setError(apiErrorMessage(err, "Could not load the skill")));
  }, [id]);

  if (!skill) return <BuilderLoading error={error} />;
  return <SkillEditor key={skill.id} skill={skill} onSaved={setSkill} />;
}

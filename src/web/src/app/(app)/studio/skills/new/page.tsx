"use client";

import { useRouter } from "next/navigation";
import { SkillEditor } from "@/studio/skills/skill-editor";

export default function NewSkillPage() {
  const router = useRouter();
  return <SkillEditor onSaved={(skill) => router.replace(`/studio/skills/${skill.id}`)} />;
}

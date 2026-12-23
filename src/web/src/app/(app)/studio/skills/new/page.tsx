"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { SkillEditor } from "@/studio/skills/skill-editor";

export default function NewSkillPage() {
  const router = useRouter();
  return (
    <div className="container mx-auto space-y-6 px-4 py-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.push("/studio/skills")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <h1 className="text-3xl font-bold">New skill</h1>
      </div>
      <SkillEditor onSaved={(skill) => router.push(`/studio/skills/${skill.id}`)} />
    </div>
  );
}

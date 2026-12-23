"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, FlaskConical, Pencil } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { LoadingSpinner } from "@/studio/shared/loading-spinner";
import { SkillEditor } from "@/studio/skills/skill-editor";
import { SkillTest } from "@/studio/skills/skill-test";
import { skillsApi } from "@/studio/lib/api/skills";
import { Skill } from "@/studio/lib/types/skills";
import { apiErrorMessage } from "@/shared/api/client";

export default function SkillPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [skill, setSkill] = useState<Skill | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    skillsApi.getById(id).then(setSkill).catch((e) => setError(apiErrorMessage(e, "Failed to load the skill")));
  }, [id]);

  if (error) return <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>;
  if (!skill) return <LoadingSpinner />;

  return (
    <div className="container mx-auto space-y-6 px-4 py-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.push("/studio/skills")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <h1 className="font-mono text-3xl font-bold">{skill.name}</h1>
      </div>
      <Tabs defaultValue="edit" className="space-y-4">
        <TabsList>
          <TabsTrigger value="edit" className="flex items-center gap-2"><Pencil className="h-4 w-4" />Edit</TabsTrigger>
          <TabsTrigger value="test" className="flex items-center gap-2"><FlaskConical className="h-4 w-4" />Test</TabsTrigger>
        </TabsList>
        <TabsContent value="edit">
          <SkillEditor key={skill.id + skill.name} skill={skill} onSaved={setSkill} />
        </TabsContent>
        <TabsContent value="test">
          <SkillTest skill={skill} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

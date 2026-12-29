"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiErrorMessage } from "@/shared/api/client";
import { BuilderLoading } from "@/studio/builder/builder-loading";
import { KnowledgePage } from "@/studio/knowledge/knowledge-page";
import { knowledgeApi } from "@/studio/lib/api/knowledge";
import type { KnowledgeBase } from "@/studio/lib/types/knowledge";

export default function KnowledgeBasePage() {
  const { id } = useParams<{ id: string }>();
  const [knowledge, setKnowledge] = useState<KnowledgeBase | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    knowledgeApi.getById(id).then(setKnowledge).catch((err) => setError(apiErrorMessage(err, "Could not load the knowledge base")));
  }, [id]);

  if (!knowledge) return <BuilderLoading error={error} />;
  return <KnowledgePage key={knowledge.id} initial={knowledge} />;
}

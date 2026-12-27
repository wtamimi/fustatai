"use client";

import { useParams } from "next/navigation";
import { useAssistants } from "@/shared/data/assistants";
import { BuilderLoading } from "@/studio/builder/builder-loading";
import { useLibrary } from "@/studio/hooks/use-library";
import { TeamBuilder, teamDraft } from "@/studio/teams/team-builder";

export default function TeamPage() {
  const { id } = useParams<{ id: string }>();
  const { library, error } = useLibrary();
  const { assistants, teams, error: assistantsError } = useAssistants();
  const team = teams.find((t) => t.id === id);

  if (!library || !assistants) return <BuilderLoading error={error ?? assistantsError} />;
  if (!team) return <BuilderLoading error="This team doesn't exist, or it belongs to someone else." />;
  return <TeamBuilder key={id} team={team} initial={teamDraft(team)} library={library} />;
}

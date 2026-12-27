"use client";

import { useAssistants } from "@/shared/data/assistants";
import { BuilderLoading, NeedsModel } from "@/studio/builder/builder-loading";
import { useLibrary } from "@/studio/hooks/use-library";
import { blankTeam, TeamBuilder } from "@/studio/teams/team-builder";

export default function NewTeamPage() {
  const { library, error } = useLibrary();
  const { assistants, error: assistantsError } = useAssistants();
  if (!library || !assistants) return <BuilderLoading error={error ?? assistantsError} />;
  if (!library.models.length) return <NeedsModel what="A team" />;
  return <TeamBuilder initial={blankTeam(library.models[0].id)} library={library} />;
}

"use client";

import Link from "next/link";
import { Network, Plus } from "lucide-react";
import { useAssistants } from "@/shared/data/assistants";
import { Button } from "@/shared/ui/button";
import { EmptyState, Page, PageIntro } from "@/shared/ui/page";
import { AssistantList } from "@/studio/builder/assistant-list";
import { ViewSwitch } from "@/studio/builder/view-switch";
import { deleteOrchestrator } from "@/studio/lib/api/orchestrators";

export default function TeamsPage() {
  const { assistants } = useAssistants();
  const create = <Button asChild><Link href="/studio/teams/new"><Plus /> New team</Link></Button>;
  return (
    <Page>
      <PageIntro title="Teams" actions={<><ViewSwitch page="teams" />{create}</>}>A lead reads your request, hands parts of it to its agents and puts the answers together.</PageIntro>
      <AssistantList
        what="teams"
        items={assistants && assistants.filter((a) => a.kind === "team")}
        onDelete={deleteOrchestrator}
        deleteNote="Its agents stay. Its chats can't be opened any more."
        empty={<EmptyState icon={<Network />} title="No teams yet" action={create}>Put two or more agents together when a job has parts that each need their own expert.</EmptyState>}
      />
    </Page>
  );
}

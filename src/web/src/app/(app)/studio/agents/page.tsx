"use client";

import Link from "next/link";
import { Bot, Plus } from "lucide-react";
import { useAssistants } from "@/shared/data/assistants";
import { Button } from "@/shared/ui/button";
import { EmptyState, Page, PageIntro } from "@/shared/ui/page";
import { AssistantList } from "@/studio/builder/assistant-list";
import { ViewSwitch } from "@/studio/builder/view-switch";
import { agentsApi } from "@/studio/lib/api/agents";

export default function AgentsPage() {
  const { assistants } = useAssistants();
  const create = <Button asChild><Link href="/studio/agents/new"><Plus /> New agent</Link></Button>;
  return (
    <Page>
      <PageIntro title="Agents" actions={<><ViewSwitch page="agents" />{create}</>}>Each one has a role, a task and the skills and tools it may use. Open one to change it and try it.</PageIntro>
      <AssistantList
        what="agents"
        items={assistants && assistants.filter((a) => a.kind !== "team")}
        onDelete={agentsApi.delete}
        deleteNote="Its chats can't be opened any more."
        empty={<EmptyState icon={<Bot />} title="No agents yet" action={create}>Describe what you need done, and AI writes the first draft.</EmptyState>}
      />
    </Page>
  );
}

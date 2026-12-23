"use client";

import { useParams } from "next/navigation";
import { HubChat } from "@/hub/chat/hub-chat";
import { useApps } from "@/hub/hooks/use-apps";

export default function ChatPage() {
  const { assistantId } = useParams<{ assistantId: string }>();
  // Name the chat after the agent when it's published to the Hub.
  const { apps } = useApps();
  const title = apps.find((app) => app.id === assistantId)?.name;
  return <HubChat assistantId={assistantId} title={title} />;
}

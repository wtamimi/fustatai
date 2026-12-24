"use client";

import { useParams } from "next/navigation";
import { HubChat } from "@/hub/chat/hub-chat";
import { AppTile } from "@/hub/apps/AppTile";
import { useApps } from "@/hub/hooks/use-apps";

export default function ChatPage() {
  const { assistantId } = useParams<{ assistantId: string }>();
  // Name the chat after the agent when it's published to the Hub.
  const { apps } = useApps();
  const app = apps.find((a) => a.id === assistantId);
  return <HubChat assistantId={assistantId} title={app?.name} tile={app && <AppTile app={app} className="size-8" />} />;
}

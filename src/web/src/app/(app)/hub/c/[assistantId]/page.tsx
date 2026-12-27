"use client";

import { useParams } from "next/navigation";
import { HubChat } from "@/hub/chat/hub-chat";
import { useAssistants } from "@/shared/data/assistants";

export default function ChatPage() {
  const { assistantId } = useParams<{ assistantId: string }>();
  const { assistants } = useAssistants();
  return <HubChat key={assistantId} assistantId={assistantId} assistant={assistants?.find((a) => a.id === assistantId)} />;
}

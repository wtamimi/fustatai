"use client";

import { useParams } from "next/navigation";
import { HubChat } from "@/hub/chat/hub-chat";

export default function ChatPage() {
  const { assistantId } = useParams<{ assistantId: string }>();
  return <HubChat assistantId={assistantId} />;
}

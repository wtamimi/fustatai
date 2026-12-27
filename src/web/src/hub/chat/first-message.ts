import type { Message } from "@langchain/langgraph-sdk";

/** A message written on Home, handed to the chat that opens next. Kept in memory: attachments can be large. */
let pending: { assistantId: string; content: Message["content"] } | null = null;

export function leaveFirstMessage(assistantId: string, content: Message["content"]) {
  pending = { assistantId, content };
}

export function takeFirstMessage(assistantId: string): Message["content"] | null {
  if (pending?.assistantId !== assistantId) return null;
  const { content } = pending;
  pending = null;
  return content;
}

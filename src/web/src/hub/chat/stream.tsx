"use client";

import { createContext, ReactNode, useCallback, useContext, useState } from "react";
import type { Message, Thread } from "@langchain/langgraph-sdk";
import { useStream } from "@langchain/langgraph-sdk/react";
import { useQueryState } from "nuqs";
import { chatApiUrl } from "@/shared/api/client";
import { useWaiting } from "@/shared/data/waiting";
import { createClient } from "@/hub/providers/client";

export type TodoItem = { content: string; status: "pending" | "in_progress" | "completed" };

/** Deep agents add todos (their plan) and files (their virtual file system) to the state. */
export type ChatState = {
  messages: Message[];
  todos?: TodoItem[];
  files?: Record<string, unknown>;
};

const useChatStream = useStream<ChatState, { UpdateType: { messages?: Message[] } }>;

export const STREAM_MODE: ("values" | "messages-tuple")[] = ["values", "messages-tuple"];

interface ChatContextValue {
  stream: ReturnType<typeof useChatStream>;
  assistantId: string;
  threadId: string | null;
  openThread: (id: string | null) => void;
  threads: Thread[] | null;
  loadThreads: () => Promise<void>;
}

const ChatContext = createContext<ChatContextValue | null>(null);

/** The conversation with one agent or team, and the list of earlier ones. */
export function ChatProvider({ assistantId, children }: { assistantId: string; children: ReactNode }) {
  const [threadId, setThreadId] = useQueryState("threadId");
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const waiting = useWaiting();

  const loadThreads = useCallback(
    () => createClient().threads.search({ metadata: { assistant_id: assistantId }, limit: 100 }).then(setThreads).catch(() => setThreads((t) => t ?? [])),
    [assistantId],
  );

  const stream = useChatStream({
    apiUrl: chatApiUrl(),
    assistantId,
    threadId: threadId ?? null,
    fetchStateHistory: true,
    onThreadId: (id) => setThreadId(id),
    onFinish: () => {
      loadThreads();
      // The service saves the thread's status right after the stream ends.
      setTimeout(waiting.refresh, 400);
    },
  });

  return (
    <ChatContext.Provider value={{ stream, assistantId, threadId, openThread: setThreadId, threads, loadThreads }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) throw new Error("useChat must be used within a ChatProvider");
  return context;
}

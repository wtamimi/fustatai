import React, { createContext, useContext, ReactNode } from "react";
import { useStream } from "@langchain/langgraph-sdk/react";
import { type Message } from "@langchain/langgraph-sdk";
import {
  uiMessageReducer,
  isUIMessage,
  isRemoveUIMessage,
  type UIMessage,
  type RemoveUIMessage,
} from "@langchain/langgraph-sdk/react-ui";
import { useQueryState } from "nuqs";
import { useThreads } from "./Thread";
import { chatApiUrl } from "@/shared/api/client";

export type TodoItem = { content: string; status: "pending" | "in_progress" | "completed" };

/** Deep agents add todos (their plan) and files (their virtual file system) to the state. */
export type StateType = {
  messages: Message[];
  ui?: UIMessage[];
  todos?: TodoItem[];
  files?: Record<string, unknown>;
};

const useTypedStream = useStream<
  StateType,
  {
    UpdateType: {
      messages?: Message[] | Message | string;
      ui?: (UIMessage | RemoveUIMessage)[] | UIMessage | RemoveUIMessage;
      context?: Record<string, unknown>;
    };
    CustomEventType: UIMessage | RemoveUIMessage;
  }
>;

type StreamContextType = ReturnType<typeof useTypedStream> & { assistantId: string };
const StreamContext = createContext<StreamContextType | undefined>(undefined);

async function sleep(ms = 1500) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const StreamProvider: React.FC<{ assistantId: string; children: ReactNode }> = ({ assistantId, children }) => {
  const [threadId, setThreadId] = useQueryState("threadId");
  const { getThreads, setThreads } = useThreads();
  const streamValue = useTypedStream({
    apiUrl: chatApiUrl(),
    assistantId,
    threadId: threadId ?? null,
    fetchStateHistory: true,
    onCustomEvent: (event, options) => {
      if (isUIMessage(event) || isRemoveUIMessage(event)) {
        options.mutate((prev) => {
          const ui = uiMessageReducer(prev.ui ?? [], event);
          return { ...prev, ui };
        });
      }
    },
    onThreadId: (id) => {
      setThreadId(id);
      // Refresh the history list once the new thread has its first message.
      sleep().then(() => getThreads().then(setThreads).catch(console.error));
    },
  });

  return <StreamContext.Provider value={{ ...streamValue, assistantId }}>{children}</StreamContext.Provider>;
};

export const useStreamContext = (): StreamContextType => {
  const context = useContext(StreamContext);
  if (context === undefined) {
    throw new Error("useStreamContext must be used within a StreamProvider");
  }
  return context;
};

export default StreamContext;

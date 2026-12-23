import { validate } from "uuid";
import { Thread } from "@langchain/langgraph-sdk";
import { createContext, useContext, ReactNode, useCallback, useState, Dispatch, SetStateAction } from "react";
import { createClient } from "./client";

interface ThreadContextType {
  getThreads: () => Promise<Thread[]>;
  threads: Thread[];
  setThreads: Dispatch<SetStateAction<Thread[]>>;
  threadsLoading: boolean;
  setThreadsLoading: Dispatch<SetStateAction<boolean>>;
}

const ThreadContext = createContext<ThreadContextType | undefined>(undefined);

function getThreadSearchMetadata(assistantId: string): { graph_id: string } | { assistant_id: string } {
  return validate(assistantId) ? { assistant_id: assistantId } : { graph_id: assistantId };
}

export function ThreadProvider({ assistantId, children }: { assistantId: string; children: ReactNode }) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(false);

  const getThreads = useCallback(async (): Promise<Thread[]> => {
    if (!assistantId) return [];
    return createClient().threads.search({ metadata: getThreadSearchMetadata(assistantId), limit: 100 });
  }, [assistantId]);

  return (
    <ThreadContext.Provider value={{ getThreads, threads, setThreads, threadsLoading, setThreadsLoading }}>
      {children}
    </ThreadContext.Provider>
  );
}

export function useThreads() {
  const context = useContext(ThreadContext);
  if (context === undefined) {
    throw new Error("useThreads must be used within a ThreadProvider");
  }
  return context;
}

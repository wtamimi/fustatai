"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { Thread } from "@langchain/langgraph-sdk";
import { createClient } from "@/hub/providers/client";

interface WaitingValue {
  /** Conversations that wait for the user's decision, newest first. */
  waiting: Thread[];
  refresh: () => void;
}

const WaitingContext = createContext<WaitingValue>({ waiting: [], refresh: () => {} });
const EVERY = 30_000;

/** Keeps the count in the menu and the list on Home up to date. */
export function WaitingProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [waiting, setWaiting] = useState<Thread[]>([]);

  const refresh = useCallback(() => {
    if (document.hidden) return;
    createClient().threads.search({ status: "interrupted", limit: 50 }).then(setWaiting).catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, EVERY);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh, pathname]);

  return <WaitingContext.Provider value={{ waiting, refresh }}>{children}</WaitingContext.Provider>;
}

export const useWaiting = () => useContext(WaitingContext);

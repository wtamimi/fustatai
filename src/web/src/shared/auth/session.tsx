"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { USER_COOKIE } from "@/shared/auth/constants";

export interface SessionUser {
  id: string;
  username: string;
  display_name?: string | null;
  is_demo: boolean;
}

interface SessionContextValue {
  user: SessionUser | null;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue>({ user: null, signOut: async () => {} });

function readUserCookie(): SessionUser | null {
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${USER_COOKIE}=`));
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(decodeURIComponent(raw.slice(USER_COOKIE.length + 1))));
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  useEffect(() => setUser(readUserCookie()), []);

  const signOut = useCallback(async () => {
    await fetch("/api/session/logout", { method: "POST" });
    window.location.href = "/login";
  }, []);

  return <SessionContext.Provider value={{ user, signOut }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

export async function startSession(action: "login" | "signup" | "demo", body?: object): Promise<string | null> {
  const response = await fetch(`/api/session/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  if (response.ok) return null;
  const data = await response.json().catch(() => ({}));
  const detail = data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, "");
  return "Something went wrong. Please try again.";
}

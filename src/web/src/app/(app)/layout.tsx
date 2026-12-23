import { ReactNode } from "react";
import { SessionProvider } from "@/shared/auth/session";
import { TopNav } from "@/shared/layout/top-nav";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <div className="flex h-screen flex-col overflow-hidden">
        <TopNav />
        <main className="min-h-0 flex-1 overflow-auto">{children}</main>
      </div>
    </SessionProvider>
  );
}

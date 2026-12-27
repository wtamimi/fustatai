import { ReactNode } from "react";
import { SessionProvider } from "@/shared/auth/session";
import { AssistantsProvider } from "@/shared/data/assistants";
import { WaitingProvider } from "@/shared/data/waiting";
import { AppHeader, HeaderProvider } from "@/shared/layout/app-header";
import { AppSidebar } from "@/shared/layout/app-sidebar";
import { BottomNav } from "@/shared/layout/bottom-nav";
import { SidebarProvider } from "@/shared/ui/sidebar";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <AssistantsProvider>
        <WaitingProvider>
          <SidebarProvider className="h-svh overflow-hidden">
            <HeaderProvider>
              <AppSidebar />
              <div className="flex min-w-0 flex-1 flex-col">
                <AppHeader />
                <main className="min-h-0 flex-1 overflow-auto">{children}</main>
                <BottomNav />
              </div>
            </HeaderProvider>
          </SidebarProvider>
        </WaitingProvider>
      </AssistantsProvider>
    </SessionProvider>
  );
}

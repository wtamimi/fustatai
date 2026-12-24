import { ReactNode } from "react";
import { SessionProvider } from "@/shared/auth/session";
import { AppHeader } from "@/shared/layout/app-header";
import { AppSidebar } from "@/shared/layout/app-sidebar";
import { SidebarProvider } from "@/shared/ui/sidebar";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <SidebarProvider className="h-svh overflow-hidden">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader />
          <main className="min-h-0 flex-1 overflow-auto">{children}</main>
        </div>
      </SidebarProvider>
    </SessionProvider>
  );
}

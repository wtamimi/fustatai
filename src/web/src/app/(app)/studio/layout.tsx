import { ReactNode } from "react"
import { AppSidebar } from "@/studio/shared/app-sidebar"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/shared/ui/sidebar"

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider defaultOpen className="min-h-0 h-full">
      <AppSidebar />
      <SidebarInset className="min-h-0 overflow-auto">
        <div className="flex h-10 shrink-0 items-center px-4">
          <SidebarTrigger className="-ml-1" />
        </div>
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}

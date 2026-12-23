"use client"

import * as React from "react"
import { BookOpenCheck, Bot, BrainCog, HomeIcon, KeyRound, Server } from "lucide-react"
import { NavMain } from "@/studio/shared/nav-main"
import { Sidebar, SidebarContent, SidebarRail } from "@/shared/ui/sidebar"

const navMain = [
  { title: "Home", url: "/studio", icon: HomeIcon },
  { title: "Orchestrators", url: "/studio/orchestrators", icon: BrainCog },
  { title: "Agents", url: "/studio/agents", icon: Bot },
  { title: "Skills", url: "/studio/skills", icon: BookOpenCheck },
  { title: "MCP Servers", url: "/studio/mcp-servers", icon: Server },
  { title: "LLM Connections", url: "/studio/llm-connections", icon: KeyRound },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" className="top-14 h-[calc(100svh-3.5rem)]" {...props}>
      <SidebarContent>
        <NavMain items={navMain} />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

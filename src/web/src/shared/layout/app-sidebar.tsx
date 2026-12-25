"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { KeyRound, LogOut } from "lucide-react";
import { ChangePassword } from "@/shared/auth/change-password";
import { useSession } from "@/shared/auth/session";
import { LogoMark } from "@/shared/brand/logo";
import { useWaiting } from "@/shared/data/waiting";
import { ThemeToggle } from "@/shared/theme/theme-toggle";
import { Badge } from "@/shared/ui/badge";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from "@/shared/ui/sidebar";
import { activeItem, NAVIGATION } from "./navigation";

/** The one menu of the app: Hub and Studio as headings, the account at the bottom. */
export function AppSidebar() {
  const active = activeItem(usePathname());
  const { user, signOut } = useSession();
  const { setOpenMobile } = useSidebar();
  const { waiting } = useWaiting();
  const [changingPassword, setChangingPassword] = useState(false);
  const name = user?.display_name || user?.username;

  return (
    <>
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center px-3 group-data-[collapsible=icon]:px-2">
        <Link href="/home" onClick={() => setOpenMobile(false)} className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <LogoMark className="text-sidebar-primary" />
          <span className="group-data-[collapsible=icon]:hidden">FustatAI</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main">
          {NAVIGATION.map((group) => (
            <SidebarGroup key={group.title ?? "home"} className="py-1">
              {group.title && <SidebarGroupLabel className="text-[0.8rem] font-normal">{group.title}</SidebarGroupLabel>}
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild tooltip={item.title} isActive={item === active} className="h-9 gap-3">
                      <Link href={item.url} aria-current={item === active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {item.url === "/hub" && waiting.length > 0 && (
                      <SidebarMenuBadge title="Waiting for your decision" className="top-2 rounded-full bg-waiting text-waiting-foreground peer-hover/menu-button:text-waiting-foreground peer-data-[active=true]/menu-button:text-waiting-foreground">
                        {waiting.length}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className="pb-3">
        {name && (
          <div className="flex items-center gap-2.5 px-1 py-1 group-data-[collapsible=icon]:px-0">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e9c48f] text-sm font-medium text-[#3a1a31]">
              {name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="block truncate text-sm">{name}</span>
              {user?.is_demo && <Badge className="mt-0.5 border-transparent bg-sidebar-accent text-sidebar-accent-foreground">Shared demo</Badge>}
            </span>
            <ThemeToggle className="ml-auto md:hidden" />
          </div>
        )}
        <SidebarMenu>
          {user && !user.is_demo && (
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Change password" onClick={() => { setOpenMobile(false); setChangingPassword(true); }} className="h-9 gap-3">
                <KeyRound />
                <span>Change password</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Sign out" onClick={signOut} className="h-9 gap-3">
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
    {changingPassword && <ChangePassword username={user!.username} onClose={() => setChangingPassword(false)} />}
    </>
  );
}

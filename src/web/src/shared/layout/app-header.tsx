"use client";

import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/shared/theme/theme-toggle";
import { SidebarTrigger } from "@/shared/ui/sidebar";
import { activeItem } from "./navigation";

export function AppHeader() {
  const active = activeItem(usePathname());
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-3">
      <SidebarTrigger className="size-9" />
      <span className="truncate text-sm font-medium">{active?.title}</span>
      <ThemeToggle className="ml-auto" />
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useWaiting } from "@/shared/data/waiting";
import { cn } from "@/shared/lib/utils";
import { useSidebar } from "@/shared/ui/sidebar";
import { activeItem, NAVIGATION } from "./navigation";

const SHOWN = ["/home", "/hub", "/studio/agents"];
const ITEM = "relative flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted-foreground outline-none focus-visible:bg-accent aria-[current]:font-medium aria-[current]:text-primary";

/** The menu on a phone: the three pages used most, and the rest behind More. */
export function BottomNav() {
  const active = activeItem(usePathname());
  const { toggleSidebar } = useSidebar();
  const { waiting } = useWaiting();
  const items = NAVIGATION.flatMap((group) => group.items).filter((item) => SHOWN.includes(item.url));
  return (
    <nav aria-label="Quick menu" className="flex shrink-0 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      {items.map((item) => (
        <Link key={item.url} href={item.url} aria-current={item === active ? "page" : undefined} className={ITEM}>
          <item.icon className="size-5" />
          {item.title}
          {item.url === "/hub" && waiting.length > 0 && (
            <span className="absolute top-1 left-1/2 ml-2 grid h-4 min-w-4 place-items-center rounded-full bg-waiting px-1 text-[0.65rem] font-medium text-waiting-foreground">
              {waiting.length}
            </span>
          )}
        </Link>
      ))}
      <button type="button" onClick={toggleSidebar} className={cn(ITEM, active && !SHOWN.includes(active.url) && "font-medium text-primary")}>
        <Menu className="size-5" />
        More
      </button>
    </nav>
  );
}

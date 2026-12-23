"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, MessagesSquare, Wrench } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { useSession } from "@/shared/auth/session";
import { Button } from "@/shared/ui/button";
import { Badge } from "@/shared/ui/badge";

const LINKS = [
  { href: "/hub", label: "Hub", icon: MessagesSquare },
  { href: "/studio", label: "Studio", icon: Wrench },
];

export function TopNav() {
  const pathname = usePathname();
  const { user, signOut } = useSession();

  return (
    <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-6 border-b bg-background px-4">
      <Link href="/hub" className="flex items-center gap-2 font-semibold">
        <img src="/logo.svg" alt="" className="h-6 w-6" />
        <span>FustatAI</span>
      </Link>
      <nav className="flex items-center gap-1">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="ml-auto flex items-center gap-3">
        {user && (
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            {user.display_name || user.username}
            {user.is_demo && <Badge variant="secondary">Shared demo</Badge>}
          </span>
        )}
        <Button variant="ghost" size="sm" onClick={signOut}>
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </header>
  );
}

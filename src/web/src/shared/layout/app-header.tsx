"use client";

import { createContext, MouseEvent, ReactNode, useContext, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ThemeToggle } from "@/shared/theme/theme-toggle";
import { Button } from "@/shared/ui/button";
import { SidebarTrigger } from "@/shared/ui/sidebar";
import { activeItem } from "./navigation";

type Slot = HTMLElement | null;
const HeaderContext = createContext<{ title: Slot; actions: Slot; setTitle: (el: Slot) => void; setActions: (el: Slot) => void }>({
  title: null, actions: null, setTitle: () => {}, setActions: () => {},
});

export function HeaderProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState<Slot>(null);
  const [actions, setActions] = useState<Slot>(null);
  return <HeaderContext.Provider value={{ title, actions, setTitle, setActions }}>{children}</HeaderContext.Provider>;
}

/**
 * Goes back like the browser's own button. `href` is for a page that was opened directly, with nothing of the app before it.
 * A link, so that unsaved changes ask before leaving, as they do for every link.
 */
function BackButton({ href }: { href: string }) {
  const router = useRouter();
  const goBack = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; // opens the list in a new tab or window
    // Counts only this app's pages, so it never leaves for another website. Older browsers don't have it and follow the link.
    if (!window.navigation?.canGoBack) return;
    event.preventDefault();
    router.back();
  };
  return (
    <Button asChild variant="ghost" size="icon" className="shrink-0">
      <Link href={href} onClick={goBack} aria-label="Back" title="Back"><ArrowLeft /></Link>
    </Button>
  );
}

/** The bar on top of every page, with a back button on the pages below a menu item. Pages put their own title and buttons in it with PageHeader. */
export function AppHeader() {
  const pathname = usePathname();
  const active = activeItem(pathname);
  const { setTitle, setActions } = useContext(HeaderContext);
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-background px-3 md:gap-3">
      <SidebarTrigger className="hidden size-9 md:inline-flex" />
      {active && pathname !== active.url && <BackButton href={active.url} />}
      <div ref={setTitle} className="peer flex min-w-0 items-center gap-3" />
      <span className="hidden truncate font-medium peer-empty:inline">{active?.title}</span>
      <div className="ml-auto flex shrink-0 items-center gap-2 md:gap-3">
        {/* On phones it is under More. */}
        <ThemeToggle className="max-md:hidden" />
        <div ref={setActions} className="flex items-center gap-2 empty:hidden" />
      </div>
    </header>
  );
}

/** Puts a page's title and main buttons in the top bar. */
export function PageHeader({ children, actions }: { children?: ReactNode; actions?: ReactNode }) {
  const slots = useContext(HeaderContext);
  return (
    <>
      {slots.title && children && createPortal(children, slots.title)}
      {slots.actions && actions && createPortal(actions, slots.actions)}
    </>
  );
}

export function HeaderTitle({ children }: { children: ReactNode }) {
  return <h1 className="truncate text-base font-medium md:text-lg">{children}</h1>;
}

"use client";

import { createContext, ReactNode, useContext, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/shared/theme/theme-toggle";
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

/** The bar on top of every page. Pages put their own title and buttons in it with PageHeader. */
export function AppHeader() {
  const active = activeItem(usePathname());
  const { setTitle, setActions } = useContext(HeaderContext);
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-background px-3 md:gap-3">
      <SidebarTrigger className="hidden size-9 md:inline-flex" />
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

"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/shared/lib/utils";

const noop = () => () => {};

/** Light and dark switch. The look follows the `dark` class, so it is right before React loads. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  // The server can't know the theme, so the checked state is only announced in the browser.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  const half = "grid h-7 w-9 place-items-center rounded-full transition-colors";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cn(
        "inline-flex shrink-0 cursor-pointer rounded-full border border-input bg-muted p-[3px] text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className={cn(half, "bg-card text-foreground shadow-sm dark:bg-transparent dark:text-muted-foreground dark:shadow-none")}>
        <Sun className="size-4" />
      </span>
      <span className={cn(half, "dark:bg-primary dark:text-primary-foreground")}>
        <Moon className="size-4" />
      </span>
    </button>
  );
}

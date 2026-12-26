import Link from "next/link";
import { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import type { View } from "./view-switch";

interface LibraryCardProps {
  view: View;
  media: ReactNode;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  actions: ReactNode;
  /** The whole card opens this, by address or by a click. */
  href?: string;
  onOpen?: () => void;
}

/** Something on a list page of the Studio: a tile, or a row with the same parts. */
export function LibraryCard({ view, media, title, description, footer, actions, href, onOpen }: LibraryCardProps) {
  const cover = "text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50";
  const className = cn(cover, view === "list" && "block max-w-full truncate");
  const name = href ? <Link href={href} className={className}>{title}</Link> : <button type="button" onClick={onOpen} className={className}>{title}</button>;

  if (view === "list") {
    return (
      <div className="relative flex items-center gap-3 px-3 py-2.5 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-accent/60 md:gap-4 md:px-4">
        <div className="shrink-0 *:size-9">{media}</div>
        <div className="min-w-0 flex-1 md:grid md:grid-cols-[minmax(0,4fr)_minmax(0,6fr)_minmax(0,4fr)] md:items-center md:gap-5">
          <h2 className="font-medium" title={title}>{name}</h2>
          <p className="truncate text-sm text-muted-foreground">{description}</p>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground max-md:mt-1">{footer}</div>
        </div>
        <div className="relative z-10 flex shrink-0">{actions}</div>
      </div>
    );
  }
  return (
    <div className="relative flex gap-4 rounded-xl border bg-card p-4 transition-colors focus-within:border-ring hover:border-ring">
      {media}
      <div className="min-w-0 flex-1">
        <h2 className="font-medium wrap-anywhere">{name}</h2>
        {description && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground wrap-anywhere">{description}</p>}
        {footer && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{footer}</div>}
      </div>
      <div className="relative z-10 -mt-1.5 -mr-1.5 flex shrink-0 items-start">{actions}</div>
    </div>
  );
}

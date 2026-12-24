import Link from "next/link";
import { ReactNode } from "react";

interface LibraryCardProps {
  media: ReactNode;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  actions: ReactNode;
  /** The whole card opens this, by address or by a click. */
  href?: string;
  onOpen?: () => void;
}

/** A skill, tool or model on its list page. */
export function LibraryCard({ media, title, description, footer, actions, href, onOpen }: LibraryCardProps) {
  const cover = "text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50";
  return (
    <div className="relative flex gap-4 rounded-xl border bg-card p-4 transition-colors focus-within:border-ring hover:border-ring">
      {media}
      <div className="min-w-0 flex-1">
        <h2 className="font-medium wrap-anywhere">
          {href ? <Link href={href} className={cover}>{title}</Link> : <button type="button" onClick={onOpen} className={cover}>{title}</button>}
        </h2>
        {description && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground wrap-anywhere">{description}</p>}
        {footer && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{footer}</div>}
      </div>
      <div className="relative z-10 -mt-1.5 -mr-1.5 flex shrink-0 items-start">{actions}</div>
    </div>
  );
}

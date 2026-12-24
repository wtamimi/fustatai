import Link from "next/link";
import { ReactNode } from "react";
import { Assistant, AssistantTile, kindLabel } from "@/shared/data/assistants";
import { cn } from "@/shared/lib/utils";

/** A card for an agent or a team. The whole card is the link; extra buttons sit on top of it. */
export function AssistantCard({ assistant, href, badge, actions }: { assistant: Assistant; href: string; badge?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="relative flex gap-4 rounded-xl border bg-card p-4 transition-colors focus-within:border-ring hover:border-ring">
      <AssistantTile assistant={assistant} className="size-13" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 font-medium wrap-anywhere">
            <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50">{assistant.name}</Link>
          </h3>
          {actions && <div className="relative z-10 -mt-1.5 -mr-1.5 flex shrink-0">{actions}</div>}
        </div>
        <p className="mt-0.5 line-clamp-2 text-sm wrap-anywhere text-muted-foreground">{assistant.description}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
          <span className={cn(assistant.kind === "standard" ? "text-primary" : "text-skill")}>{kindLabel(assistant)}</span>
          {badge}
        </p>
      </div>
    </div>
  );
}

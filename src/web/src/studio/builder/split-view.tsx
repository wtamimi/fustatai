"use client";

import { ReactNode, useState } from "react";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

interface SplitViewProps {
  main: ReactNode;
  mainLabel: string;
  side: ReactNode;
  sideTitle: string;
  sideNote?: ReactNode;
}

/** Settings on the left and a place to try them on the right. Small screens show one at a time. */
export function SplitView({ main, mainLabel, side, sideTitle, sideNote }: SplitViewProps) {
  const isLarge = useMediaQuery("(min-width: 1024px)");
  const [view, setView] = useState("main");
  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="border-b p-2 lg:hidden">
        <ToggleGroup type="single" variant="outline" value={view} onValueChange={(v) => v && setView(v)} className="w-full" aria-label="What to show">
          <ToggleGroupItem value="main">{mainLabel}</ToggleGroupItem>
          <ToggleGroupItem value="side">{sideTitle}</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {(isLarge || view === "main") && <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">{main}</div>}
      {(isLarge || view === "side") && (
        <section aria-label={sideTitle} className="flex min-h-0 flex-1 flex-col bg-muted lg:w-[38%] lg:max-w-2xl lg:flex-none lg:border-l">
          <div className="flex h-13 shrink-0 items-center gap-3 border-b px-4">
            <h2 className="font-medium max-lg:sr-only">{sideTitle}</h2>
            {sideNote && <span className="truncate text-sm text-muted-foreground">{sideNote}</span>}
          </div>
          <div className="min-h-0 flex-1">{side}</div>
        </section>
      )}
    </div>
  );
}

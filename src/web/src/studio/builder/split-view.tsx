"use client";

import { ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PanelRightOpen } from "lucide-react";
import { usePreference } from "@/shared/lib/use-preference";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";
import { TryPanel } from "./try-panel";

interface SplitViewProps {
  main: ReactNode;
  mainLabel: string;
  side: ReactNode;
  sideTitle: string;
  sideNote?: ReactNode;
}

/** Settings on the left and a place to try them on the right, which can be hidden. Small screens show one at a time. */
export function SplitView({ main, mainLabel, side, sideTitle, sideNote }: SplitViewProps) {
  const [view, setView] = useState("main");
  const [panel, setPanel] = usePreference("studio_try_panel", "shown");
  const showButton = useRef<HTMLButtonElement>(null);
  const hidden = panel === "hidden";

  const hide = () => {
    flushSync(() => setPanel("hidden"));
    showButton.current?.focus();
  };

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      <div className="border-b p-2 lg:hidden">
        <ToggleGroup type="single" variant="outline" value={view} onValueChange={(v) => v && setView(v)} className="w-full" aria-label="What to show">
          <ToggleGroupItem value="main">{mainLabel}</ToggleGroupItem>
          <ToggleGroupItem value="side">{sideTitle}</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className={cn("min-h-0 min-w-0 flex-1 overflow-y-auto", view !== "main" && "max-lg:hidden")}>{main}</div>
      <TryPanel title={sideTitle} note={sideNote} open={!hidden} onHide={hide} className={cn(view !== "side" && "max-lg:hidden")}>{side}</TryPanel>
      {hidden && (
        <div className="shrink-0 border-l bg-muted p-1.5 max-lg:hidden">
          <Button ref={showButton} variant="ghost" aria-label={`Show ${sideTitle}`} title="Show" onClick={() => setPanel("shown")} className="h-auto w-9 flex-col gap-2 px-0 py-2.5">
            <PanelRightOpen /><span className="[writing-mode:vertical-rl]">{sideTitle}</span>
          </Button>
        </div>
      )}
    </div>
  );
}

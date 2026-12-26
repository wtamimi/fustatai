"use client";

import { CSSProperties, KeyboardEvent, PointerEvent, ReactNode, useEffect, useRef, useState } from "react";
import { PanelRightClose } from "lucide-react";
import { usePreference } from "@/shared/lib/use-preference";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

// In pixels: the narrowest the panel gets, and what it always leaves for the page. The classes below repeat them.
const MIN = 320;
const REST = 352;
const STEP = 32;
/** Of the page's width, in percent, so that it still fits in another window. */
const DEFAULT_WIDTH = 38;

interface TryPanelProps {
  title: string;
  note?: ReactNode;
  open: boolean;
  onHide: () => void;
  /** Lies over the page instead of beside it. */
  overlay?: boolean;
  className?: string;
  children: ReactNode;
}

/** Where agents, teams and skills are tried. Its left edge resizes it, and it keeps its content while it is hidden. */
export function TryPanel({ title, note, open, onHide, overlay = false, className, children }: TryPanelProps) {
  const panel = useRef<HTMLElement>(null);
  const [saved, save] = usePreference("studio_try_width", String(DEFAULT_WIDTH));
  const [dragged, setDragged] = useState<number | null>(null);
  const width = dragged ?? (Number(saved) || DEFAULT_WIDTH);

  // Whoever opens it goes on in it, also from the keyboard. Beside a page that loads, it doesn't take the focus.
  const wasOpen = useRef(open && !overlay);
  useEffect(() => {
    if (open && !wasOpen.current) panel.current!.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  const toPercent = (pixels: number) => {
    const room = panel.current!.parentElement!.clientWidth;
    return Math.round((Math.max(MIN, Math.min(pixels, room - REST)) / room) * 1000) / 10;
  };
  const onPointerMove = (event: PointerEvent) => {
    if (dragged !== null) setDragged(toPercent(panel.current!.getBoundingClientRect().right - event.clientX));
  };
  const onDragEnd = () => {
    if (dragged !== null) save(String(dragged));
    setDragged(null);
  };
  const onResizeKey = (event: KeyboardEvent) => {
    const now = panel.current!.offsetWidth;
    const next = { ArrowLeft: now + STEP, ArrowRight: now - STEP, Home: Infinity, End: 0 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    save(String(toPercent(next)));
  };

  return (
    <section
      ref={panel}
      aria-label={title}
      tabIndex={-1}
      onKeyDown={(event) => overlay && event.key === "Escape" && !event.defaultPrevented && onHide()}
      style={{ "--try-width": `${width}%` } as CSSProperties}
      className={cn(
        "flex min-h-0 flex-col bg-muted outline-none lg:w-(--try-width) lg:min-w-80 lg:max-w-[calc(100%-22rem)] lg:border-l",
        overlay ? "absolute inset-0 z-20 lg:left-auto lg:shadow-xl" : "relative flex-1 lg:flex-none",
        !open && (overlay ? "hidden" : "lg:hidden"),
        className,
      )}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${title}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(width)}
        tabIndex={0}
        title="Drag to resize, double-click to reset"
        onPointerDown={(event) => {
          event.preventDefault(); // no text gets selected on the way
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragged(toPercent(panel.current!.offsetWidth));
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onDoubleClick={() => save("")}
        onKeyDown={onResizeKey}
        className="group absolute inset-y-0 -left-1.5 z-10 flex w-3 cursor-col-resize touch-none select-none items-center justify-center outline-none max-lg:hidden"
      >
        <span className="h-10 w-1.5 rounded-full bg-input transition-colors group-hover:bg-ring group-focus-visible:bg-ring group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50" />
      </div>
      <div className="flex h-13 shrink-0 items-center gap-3 border-b px-4">
        <h2 className={cn("truncate font-medium", !overlay && "shrink-0 max-lg:sr-only")}>{title}</h2>
        {note && <span className={cn("min-w-0 truncate text-sm text-muted-foreground", overlay && "max-sm:hidden")}>{note}</span>}
        <Button variant="ghost" size="icon-sm" aria-label={`Hide ${title}`} title="Hide" onClick={onHide} className={cn("-mr-1.5 ml-auto", !overlay && "max-lg:hidden")}>
          <PanelRightClose />
        </Button>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

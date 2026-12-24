"use client";

import { ReactNode, useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { cn } from "@/shared/lib/utils";
import { AgentTile, ICON_PRESETS, iconName, TeamTile } from "./tiles";

interface IconPickerProps {
  value: string | null;
  onChange: (icon: string | null) => void;
  /** For a team: offers going back to a tile made of its members'. */
  memberIcons?: string[];
  className?: string;
}

/** The tile itself is the button; it opens the preset tiles. */
export function IconPicker({ value, onChange, memberIcons, className }: IconPickerProps) {
  const [open, setOpen] = useState(false);
  const pick = (icon: string | null) => {
    onChange(icon);
    setOpen(false);
  };
  const group = (title: string, icons: string[]) => (
    <section>
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      <div role="radiogroup" aria-label={title} className="grid grid-cols-6 gap-2 sm:grid-cols-8">
        {icons.map((icon) => (
          <Choice key={icon} label={iconName(icon)} selected={icon === value} onClick={() => pick(icon)}>
            <AgentTile icon={icon} className="size-full" />
          </Choice>
        ))}
      </div>
    </section>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" aria-label="Change icon" title="Change icon" className="group relative shrink-0 rounded-[22%] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          {memberIcons ? <TeamTile icon={value} memberIcons={memberIcons} className={className} /> : <AgentTile icon={value ?? "teal-star"} className={className} />}
          <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border bg-background text-muted-foreground group-hover:text-foreground">
            <Pencil className="size-2.5" />
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[85svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pick an icon</DialogTitle>
          <DialogDescription>It stands for this {memberIcons ? "team" : "agent"} everywhere in the app.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {memberIcons && (
            <Button variant="outline" className="h-auto w-full justify-start gap-3 p-3" aria-pressed={!value} onClick={() => pick(null)}>
              <TeamTile memberIcons={memberIcons} className="size-9" />
              Use its agents&apos; tiles
            </Button>
          )}
          {group("Patterns", ICON_PRESETS.patterns)}
          {group("Symbols", ICON_PRESETS.symbols)}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Choice({ label, selected, onClick, children }: { label: string; selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "aspect-square rounded-[22%] ring-offset-2 ring-offset-background outline-none hover:ring-2 hover:ring-input focus-visible:ring-2 focus-visible:ring-ring",
        selected && "ring-2 ring-primary",
      )}
    >
      {children}
    </button>
  );
}

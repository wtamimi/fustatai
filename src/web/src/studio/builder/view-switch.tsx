"use client";

import { LayoutGrid, List } from "lucide-react";
import { usePreference } from "@/shared/lib/use-preference";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

export type StudioPage = "agents" | "teams" | "skills" | "knowledge" | "tools" | "models";
export type View = "tiles" | "list";

/** Tiles or a list. Each page of the Studio remembers its own. */
export function useView(page: StudioPage) {
  const [value, set] = usePreference(`studio_view_${page}`, "tiles");
  const view: View = value === "list" ? "list" : "tiles";
  return [view, set] as const;
}

export function ViewSwitch({ page }: { page: StudioPage }) {
  const [view, setView] = useView(page);
  return (
    <ToggleGroup type="single" variant="outline" value={view} onValueChange={(v) => v && setView(v)} aria-label="Show as">
      <ToggleGroupItem value="tiles" aria-label="Tiles" title="Tiles"><LayoutGrid /></ToggleGroupItem>
      <ToggleGroupItem value="list" aria-label="List" title="List"><List /></ToggleGroupItem>
    </ToggleGroup>
  );
}

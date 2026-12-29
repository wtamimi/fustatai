"use client";

import { ReactNode } from "react";
import { Skeleton } from "@/shared/ui/skeleton";
import { type StudioPage, useView, type View } from "./view-switch";

/** Lays out the cards of a Studio page, as tiles or as the rows of a list. */
export function Cards({ view, children }: { view: View; children: ReactNode }) {
  return <div className={view === "list" ? "divide-y rounded-xl border bg-card" : "grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3"}>{children}</div>;
}

export function CardsLoading({ view }: { view: View }) {
  if (view === "list") return <Skeleton className="h-44 rounded-xl" />;
  return <Cards view={view}>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</Cards>;
}

interface LibraryListProps<T> {
  page: StudioPage;
  items: T[] | null;
  error: string | null;
  empty: ReactNode;
  children: (item: T, view: View) => ReactNode;
}

/** What the Skills, Knowledge, Tools and Models pages list, with its loading, error and empty states. */
export function LibraryList<T>({ page, items, error, empty, children }: LibraryListProps<T>) {
  const [view] = useView(page);
  if (error) return <p className="text-destructive">{error}</p>;
  if (!items) return <CardsLoading view={view} />;
  if (!items.length) return empty;
  return <Cards view={view}>{items.map((item) => children(item, view))}</Cards>;
}

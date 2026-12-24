import { ReactNode } from "react";
import { Skeleton } from "@/shared/ui/skeleton";

/** The grid on the Skills, Tools and Models pages, with its loading, error and empty states. */
export function LibraryList<T>({ items, error, empty, children }: { items: T[] | null; error: string | null; empty: ReactNode; children: (item: T) => ReactNode }) {
  if (error) return <p className="text-destructive">{error}</p>;
  if (!items) return <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>;
  if (!items.length) return empty;
  return <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">{items.map(children)}</div>;
}

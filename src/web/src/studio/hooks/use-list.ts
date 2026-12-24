"use client";

import { useCallback, useEffect, useState } from "react";
import { apiErrorMessage } from "@/shared/api/client";

/** Loads a list once; reload() refreshes it after a change. */
export function useList<T>(fetchItems: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(
    () => fetchItems().then((found) => { setItems(found); setError(null); }).catch((err) => setError(apiErrorMessage(err, "Could not load this page"))),
    [fetchItems],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { items, error, reload };
}

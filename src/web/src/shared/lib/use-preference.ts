import { useCallback, useSyncExternalStore } from "react";

const YEAR = 60 * 60 * 24 * 365;
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

function read(name: string) {
  return document.cookie.split("; ").find((row) => row.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
}

/** A choice about how pages look, kept in a cookie of this browser. Everything that uses the same name changes together. */
export function usePreference(name: string, fallback: string) {
  const value = useSyncExternalStore(subscribe, () => read(name), () => "");
  const set = useCallback((next: string) => {
    document.cookie = `${name}=${next}; path=/; max-age=${YEAR}; samesite=lax`;
    listeners.forEach((listener) => listener());
  }, [name]);
  return [value || fallback, set] as const;
}

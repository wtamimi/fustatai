import { useEffect } from "react";

/** Asks before the page is left while `atRisk`: something on it would be lost. */
export function useLeaveGuard(atRisk: boolean) {
  useEffect(() => {
    if (!atRisk) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    // Links inside the app don't unload the page, so they need their own question.
    const onLink = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || event.ctrlKey || event.metaKey) return;
      if (!window.confirm("Leave without saving your changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onLink, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onLink, true);
    };
  }, [atRisk]);
}

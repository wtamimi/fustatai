import { cn } from "@/shared/lib/utils";
import { starPoints } from "./tiles";

/** The glazed star. It takes the text colour; the petals show whatever is behind it. */
export function LogoMark({ className }: { className?: string }) {
  const petal = "M24 24L18.5 14L24 6.5L29.5 14Z";
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("size-8 shrink-0 text-primary", className)}>
      <path
        fillRule="evenodd"
        fill="currentColor"
        d={`M${starPoints(24, 24, 23.5).split(" ").join("L")}Z${[petal, "M24 24L34 18.5L41.5 24L34 29.5Z", "M24 24L29.5 34L24 41.5L18.5 34Z", "M24 24L14 29.5L6.5 24L14 18.5Z"].join("")}`}
      />
      <circle cx="24" cy="24" r="3.4" fill="#c4763a" />
    </svg>
  );
}

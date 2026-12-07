import { ArrowRight } from "lucide-react";

/** Divider-separated link rows shared by the discovery pages (no card per item). */
export const ROW_LIST = "grid grid-cols-1 border-t border-border";
export const ROW_ITEM = "border-b border-border";
export const ROW_LINK =
  "group -mx-2 flex items-center gap-4 rounded-[var(--radius-sm)] px-2 py-4 transition-colors duration-[var(--motion-fast)] hover:bg-hover";

export function RowArrow() {
  return (
    <ArrowRight
      className="h-4 w-4 shrink-0 text-muted transition-[color,transform] duration-[var(--motion-fast)] group-hover:translate-x-0.5 group-hover:text-accent-text"
      strokeWidth={1.8}
      aria-hidden="true"
    />
  );
}

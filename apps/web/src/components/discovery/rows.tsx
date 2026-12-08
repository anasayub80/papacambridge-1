import { ChevronRight } from "lucide-react";

/** Divided link rows shared by the discovery pages (no card per item). */
export const ROW_LIST = "grid grid-cols-1 border-t border-line-2";
export const ROW_ITEM = "border-b border-line-2";
export const ROW_LINK =
  "group flex min-h-16 items-center gap-4 rounded-[6px] px-2 py-[18px] transition-colors duration-200 hover:bg-gray-50";

export function RowArrow() {
  return (
    <ChevronRight
      className="h-5 w-5 shrink-0 text-muted transition-[color,transform] duration-200 ease-[var(--ease)] group-hover:translate-x-[3px] group-hover:text-accent-text"
      strokeWidth={2}
      aria-hidden="true"
    />
  );
}

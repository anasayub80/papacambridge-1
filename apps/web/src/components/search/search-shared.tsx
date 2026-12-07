import type { SearchItemKind } from "@/data/synthetic-catalog";
import { BookOpen, FileText, GraduationCap, Layers, Library } from "lucide-react";

export type SearchFilterKind = SearchItemKind | "all";

/** Result categories shared by the search dialog and the /search page. */
export const FILTER_KINDS: ReadonlyArray<{ id: SearchFilterKind; label: string }> = [
  { id: "all", label: "All" },
  { id: "paper", label: "Papers" },
  { id: "subject", label: "Subjects" },
  { id: "course", label: "Courses" },
  { id: "resource", label: "Resources" },
  { id: "board", label: "Boards" },
];

export const FILTER_KIND_IDS = FILTER_KINDS.map((item) => item.id);

export function isSearchFilterKind(value: unknown): value is SearchFilterKind {
  return typeof value === "string" && (FILTER_KIND_IDS as readonly string[]).includes(value);
}

export const QUICK_EXAMPLES = [
  "0610",
  "0580/42/M/J/26",
  "9709",
  "Edexcel 4BI1",
  "Crash Course",
  "AQA Biology",
] as const;

export function KindIcon({ kind }: { kind: SearchItemKind }) {
  const cls = "h-[18px] w-[18px] shrink-0 text-muted";
  switch (kind) {
    case "paper":
      return <FileText className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "subject":
      return <BookOpen className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "course":
      return <GraduationCap className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case "resource":
      return <Library className={cls} strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <Layers className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
}

import type { ExamBoardCandidate } from "@/data/boards";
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
];

export const FILTER_KIND_IDS = FILTER_KINDS.map((item) => item.id);

export function isSearchFilterKind(value: unknown): value is SearchFilterKind {
  return typeof value === "string" && (FILTER_KIND_IDS as readonly string[]).includes(value);
}

/**
 * Example searches for the chosen board only (search never crosses boards): its own sample syllabus
 * codes, one of its paper identifiers where the sample set has them, and subject names. Each example
 * returns results on its board.
 */
export function searchExamples(board: ExamBoardCandidate): string[] {
  if (board.slug === "caie") return ["0610", "0580/42/M/J/26", "9709", "Crash Course", "Biology"];
  return [...board.sampleCodes.slice(0, 3), "Biology", "Physics"];
}

export function KindIcon({ kind }: { kind: SearchItemKind }) {
  const cls = "row-link__ic h-5 w-5 shrink-0";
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

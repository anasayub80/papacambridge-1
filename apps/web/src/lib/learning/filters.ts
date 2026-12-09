import type { QuestionKind } from "@/data/learning/model";
import type { QuestionFeature, QuestionSummary } from "@/data/learning/summary";
import type { QuestionStatus } from "./records";

/*
 * Topical question filters (Phase 1B.4). One definition for the topic workspace's question list
 * and the practice workspace, so "Start" practises exactly the list the student filtered. Filters
 * live in the URL (`type`, `paper`, `year`, `diff`, `status`; the subtopic is the workspace's `sub`).
 */

export type QuestionStatusFilter = "unattempted" | "attempted" | "incorrect" | "saved" | "flagged";

export interface QuestionFilters {
  readonly subtopicId: string | null;
  readonly type: QuestionKind | QuestionFeature | null;
  readonly paper: string | null;
  /** "2025-mj": a year and session. */
  readonly series: string | null;
  readonly difficulty: 1 | 2 | 3 | null;
  readonly status: QuestionStatusFilter | null;
}

export const NO_FILTERS: QuestionFilters = { subtopicId: null, type: null, paper: null, series: null, difficulty: null, status: null };

const KINDS: readonly string[] = ["mcq", "short", "structured", "calculation", "extended"];
const FEATURES: readonly string[] = ["multi-part", "diagram", "stimulus", "graph-table", "drawing"];
const STATUSES: readonly string[] = ["unattempted", "attempted", "incorrect", "saved", "flagged"];

export const seriesOf = (q: Pick<QuestionSummary, "year" | "session">) => `${q.year}-${q.session.id}`;

/** Reads filters from URL params, ignoring anything unknown. The subtopic is resolved by the caller. */
export function parseFilters(params: { get(name: string): string | null }, subtopicId: string | null): QuestionFilters {
  const type = params.get("type");
  const paper = params.get("paper");
  const series = params.get("series");
  const diff = Number(params.get("diff"));
  const status = params.get("status");
  return {
    subtopicId,
    type: type && (KINDS.includes(type) || FEATURES.includes(type)) ? (type as QuestionFilters["type"]) : null,
    paper: paper && /^\d{1,2}$/.test(paper) ? paper : null,
    series: series && /^\d{4}-[a-z]{2}$/.test(series) ? series : null,
    difficulty: diff === 1 || diff === 2 || diff === 3 ? diff : null,
    status: status && STATUSES.includes(status) ? (status as QuestionStatusFilter) : null,
  };
}

/** URL params for filters (the subtopic travels as the workspace's `sub` slug). */
export function filterParams(filters: QuestionFilters): Record<string, string | null> {
  return {
    type: filters.type,
    paper: filters.paper,
    series: filters.series,
    diff: filters.difficulty ? String(filters.difficulty) : null,
    status: filters.status,
  };
}

export interface StatusContext {
  readonly statuses: ReadonlyMap<string, QuestionStatus>;
  readonly saved: ReadonlySet<string>;
  readonly flagged: ReadonlySet<string>;
}

export function matches(q: QuestionSummary, filters: QuestionFilters, ctx: StatusContext): boolean {
  if (filters.subtopicId && q.subtopicId !== filters.subtopicId) return false;
  if (filters.type && q.kind !== filters.type && !q.features.includes(filters.type as QuestionFeature)) return false;
  if (filters.paper && q.paper.paper !== filters.paper) return false;
  if (filters.series && seriesOf(q) !== filters.series) return false;
  if (filters.difficulty && q.difficulty !== filters.difficulty) return false;
  const status = ctx.statuses.get(q.id);
  switch (filters.status) {
    case "unattempted":
      return !status?.attempted;
    case "attempted":
      return Boolean(status?.attempted);
    case "incorrect":
      return Boolean(status?.incorrect);
    case "saved":
      return ctx.saved.has(q.id);
    case "flagged":
      return ctx.flagged.has(q.id);
    default:
      return true;
  }
}

export function applyFilters(list: readonly QuestionSummary[], filters: QuestionFilters, ctx: StatusContext): QuestionSummary[] {
  return list.filter((q) => matches(q, filters, ctx));
}

export function activeFilterCount(filters: QuestionFilters): number {
  return [filters.type, filters.paper, filters.series, filters.difficulty, filters.status].filter((value) => value !== null).length;
}

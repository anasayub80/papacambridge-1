import type { Category } from "./aggregate";
import type { EvidenceOrigin, MarkingSource } from "./evidence";
import type { MistakeState } from "./mistakes";

/*
 * My Progress filters, kept in the URL (Phase 1B.9B/C) so Back, refresh and shared links keep the
 * view. Unknown values are ignored, never trusted.
 */

export type ProgressView = "overview" | "topics" | "mistakes";
export type RangeKey = "7d" | "30d" | "90d" | "all";
export type TypeKey = "mcq" | "topical" | "mock" | "custom" | "retry" | "paper";
export type SourceKey = "key" | "self";
export type TopicFilter = Category | "improving";
export type TopicSort = "weakest" | "strongest" | "recent" | "syllabus";
export type MistakeView = "active" | MistakeState | "unanswered";
export type KindKey = "mcq" | "written";

export interface ProgressParams {
  readonly view: ProgressView;
  readonly subject: string | null;
  readonly board: string | null;
  readonly qual: string | null;
  readonly range: RangeKey;
  readonly type: TypeKey | null;
  readonly source: SourceKey | null;
  readonly category: TopicFilter | null;
  readonly sort: TopicSort;
  readonly state: MistakeView;
  readonly kind: KindKey | null;
  readonly topic: string | null;
}

const VIEWS: readonly ProgressView[] = ["overview", "topics", "mistakes"];
export const RANGES: readonly { readonly value: RangeKey; readonly label: string; readonly days: number | null }[] = [
  { value: "7d", label: "Last 7 days", days: 7 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "90d", label: "Last 90 days", days: 90 },
  { value: "all", label: "All time", days: null },
];
export const TYPES: readonly { readonly value: TypeKey; readonly label: string; readonly origins: readonly EvidenceOrigin[] }[] = [
  { value: "mcq", label: "MCQ practice and exams", origins: ["mcq-practice", "mcq-exam"] },
  { value: "topical", label: "Topical questions", origins: ["topical"] },
  { value: "mock", label: "Mock exams", origins: ["mock"] },
  { value: "custom", label: "Custom tests", origins: ["custom"] },
  { value: "retry", label: "Practice retries", origins: ["retry"] },
  { value: "paper", label: "Past papers answered online", origins: ["paper"] },
];
export const SOURCES: readonly { readonly value: SourceKey; readonly label: string; readonly source: MarkingSource }[] = [
  { value: "key", label: "Answer key", source: "mcq-key" },
  { value: "self", label: "Your own marking", source: "self" },
];
export const TOPIC_FILTERS: readonly { readonly value: TopicFilter; readonly label: string }[] = [
  { value: "needs-practice", label: "Needs practice" },
  { value: "developing", label: "Developing" },
  { value: "stronger", label: "Stronger" },
  { value: "improving", label: "Improving" },
  { value: "insufficient", label: "Not enough practice yet" },
];
export const SORTS: readonly { readonly value: TopicSort; readonly label: string }[] = [
  { value: "weakest", label: "Lowest marks first" },
  { value: "strongest", label: "Highest marks first" },
  { value: "recent", label: "Most recently practised" },
  { value: "syllabus", label: "Syllabus order" },
];
export const MISTAKE_VIEWS: readonly { readonly value: MistakeView; readonly label: string }[] = [
  { value: "active", label: "To work on" },
  { value: "needs-review", label: "Needs review" },
  { value: "practising", label: "Practising" },
  { value: "improved", label: "Improved" },
  { value: "unanswered", label: "Unanswered" },
];

const pick = <T extends string>(value: string | null, allowed: readonly T[]): T | null => (value && (allowed as readonly string[]).includes(value) ? (value as T) : null);
const safe = (value: string | null, max = 120) => (value && value.length <= max && /^[a-z0-9./_-]+$/i.test(value) ? value : null);

export function parseProgressParams(params: URLSearchParams, fallbackView: ProgressView = "overview"): ProgressParams {
  return {
    view: pick(params.get("view"), VIEWS) ?? fallbackView,
    subject: safe(params.get("subject")),
    board: safe(params.get("board"), 40),
    qual: safe(params.get("qual"), 60),
    range: pick(params.get("range"), RANGES.map((r) => r.value)) ?? "all",
    type: pick(params.get("type"), TYPES.map((t) => t.value)),
    source: pick(params.get("source"), SOURCES.map((s) => s.value)),
    category: pick(params.get("category"), TOPIC_FILTERS.map((t) => t.value)),
    sort: pick(params.get("sort"), SORTS.map((s) => s.value)) ?? "weakest",
    state: pick(params.get("state"), MISTAKE_VIEWS.map((m) => m.value)) ?? "active",
    kind: pick(params.get("kind"), ["mcq", "written"] as const),
    topic: safe(params.get("topic")),
  };
}

const DEFAULTS: Partial<Record<keyof ProgressParams, string>> = { view: "overview", range: "all", sort: "weakest", state: "active" };

/** The query string for a set of params (defaults left out), with `change` applied. */
export function progressQuery(current: ProgressParams, change: Partial<Record<keyof ProgressParams, string | null>>): string {
  const next = { ...current, ...change } as Record<string, string | null>;
  // A narrower choice depends on the wider one: board → qualification → subject → topic.
  if ("board" in change) Object.assign(next, { qual: null, subject: null, topic: null });
  if ("qual" in change) Object.assign(next, { subject: null, topic: null });
  if ("subject" in change) Object.assign(next, { topic: null });
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) {
    if (value && value !== DEFAULTS[key as keyof ProgressParams]) query.set(key, value);
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

export function rangeStart(range: RangeKey, now: number): number | null {
  const days = RANGES.find((r) => r.value === range)?.days;
  return days ? now - days * 86_400_000 : null;
}

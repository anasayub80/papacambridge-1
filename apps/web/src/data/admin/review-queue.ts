import type { ContentState } from "./lifecycle";
import { STATE_ORDER } from "./lifecycle";
import { CONTENT_KINDS, isQuestion, KIND_ORDER, SAMPLE_SUBJECTS, type AdminReviewItem, type ContentKind } from "./review-items";

/*
 * The review and publishing queue's filters (admin prototype, Phase 1C.1D), shared by the list and
 * the dashboard: a dashboard count and the list it opens use the same predicates, so they agree.
 * Filters live in the address bar, so a link, refresh or Back keeps the same list.
 */

export type QueueTab = "review" | "changes" | "ready" | "published" | "drafts" | "all";

export const QUEUE_TABS: readonly { readonly value: QueueTab; readonly label: string; readonly states: readonly ContentState[] | null }[] = [
  { value: "review", label: "Needs review", states: ["in-review"] },
  { value: "changes", label: "Changes requested", states: ["changes-requested"] },
  { value: "ready", label: "Ready to publish", states: ["approved"] },
  { value: "published", label: "Published", states: ["published"] },
  { value: "drafts", label: "Drafts", states: ["draft"] },
  { value: "all", label: "All content", states: null },
];

export type TypeFilter = "all" | "questions" | ContentKind;
export const TYPE_OPTIONS: readonly { readonly value: TypeFilter; readonly label: string }[] = [
  { value: "all", label: "All types" },
  { value: "questions", label: "All questions" },
  ...KIND_ORDER.map((kind) => ({ value: kind, label: CONTENT_KINDS[kind].label })),
];

export type SubjectFilter = "all" | (typeof SAMPLE_SUBJECTS)[number];
export const SUBJECT_OPTIONS: readonly { readonly value: SubjectFilter; readonly label: string }[] = [
  { value: "all", label: "All subjects" },
  ...SAMPLE_SUBJECTS.map((subject) => ({ value: subject, label: subject })),
];

/** What blocks an item from going further. */
export type CheckFilter = "all" | "key" | "rights" | "metadata" | "chapters";
export const CHECK_OPTIONS: readonly { readonly value: CheckFilter; readonly label: string }[] = [
  { value: "all", label: "Any" },
  { value: "key", label: "Answer key not checked" },
  { value: "rights", label: "Rights not cleared" },
  { value: "metadata", label: "Metadata missing" },
  { value: "chapters", label: "Chapters not mapped" },
];

export type SortKey = "title" | "kind" | "state" | "updated";
export const SORT_LABELS: Readonly<Record<SortKey, string>> = { title: "title", kind: "type", state: "status", updated: "last updated" };
export const PAGE_SIZES = [10, 25, 50] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export interface QueueFilters {
  readonly tab: QueueTab;
  readonly q: string;
  readonly type: TypeFilter;
  readonly subject: SubjectFilter;
  readonly check: CheckFilter;
  readonly sort: SortKey;
  readonly dir: "asc" | "desc";
  readonly page: number;
  readonly per: PageSize;
}

export const DEFAULT_FILTERS: QueueFilters = { tab: "review", q: "", type: "all", subject: "all", check: "all", sort: "updated", dir: "desc", page: 1, per: 10 };

const pick = <T extends string>(value: string | null, options: readonly { value: T }[], fallback: T): T =>
  options.some((option) => option.value === value) ? (value as T) : fallback;

/** Filters from the address bar; anything unknown falls back to the default. */
export function readQueueFilters(params: { get(name: string): string | null }): QueueFilters {
  const raw = params.get("sort");
  const sort: SortKey = raw === "title" || raw === "kind" || raw === "state" || raw === "updated" ? raw : DEFAULT_FILTERS.sort;
  const per = Number(params.get("per"));
  const page = Number(params.get("page"));
  return {
    tab: pick(params.get("tab"), QUEUE_TABS, DEFAULT_FILTERS.tab),
    q: (params.get("q") ?? "").slice(0, 80),
    type: pick(params.get("type"), TYPE_OPTIONS, "all"),
    subject: pick(params.get("subject"), SUBJECT_OPTIONS, "all"),
    check: pick(params.get("check"), CHECK_OPTIONS, "all"),
    sort,
    dir: params.get("dir") === "asc" ? "asc" : params.get("dir") === "desc" ? "desc" : sort === "updated" ? "desc" : "asc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    per: (PAGE_SIZES as readonly number[]).includes(per) ? (per as PageSize) : DEFAULT_FILTERS.per,
  };
}

/** The address-bar form of the filters, leaving defaults out. */
export function queueParams(filters: Partial<QueueFilters>): Record<string, string | null> {
  const f = { ...DEFAULT_FILTERS, ...filters };
  const defaultDir = f.sort === "updated" ? "desc" : "asc";
  return {
    tab: f.tab === DEFAULT_FILTERS.tab ? null : f.tab,
    q: f.q.trim() || null,
    type: f.type === "all" ? null : f.type,
    subject: f.subject === "all" ? null : f.subject,
    check: f.check === "all" ? null : f.check,
    sort: f.sort === DEFAULT_FILTERS.sort ? null : f.sort,
    dir: f.dir === defaultDir ? null : f.dir,
    page: f.page > 1 ? String(f.page) : null,
    per: f.per === DEFAULT_FILTERS.per ? null : String(f.per),
  };
}

/** A link to the queue with these filters ("/admin/review?tab=all&check=rights"), and an item's details open. */
export function queueHref(filters: Partial<QueueFilters>, item?: string): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(queueParams(filters))) if (value) query.set(key, value);
  if (item) query.set("item", item);
  const text = query.toString();
  return text ? `/admin/review?${text}` : "/admin/review";
}

export function inTab(item: AdminReviewItem, tab: QueueTab): boolean {
  const states = QUEUE_TABS.find((entry) => entry.value === tab)?.states;
  return !states || states.includes(item.state);
}

export function ofType(item: AdminReviewItem, type: TypeFilter): boolean {
  return type === "all" || (type === "questions" ? isQuestion(item.kind) : item.kind === type);
}

const OPEN: readonly ContentState[] = ["draft", "in-review", "changes-requested", "approved"];

/** Blocked by a check: only versions still on their way to publishing. */
export function needsCheck(item: AdminReviewItem, check: CheckFilter): boolean {
  if (check === "all") return true;
  if (!OPEN.includes(item.state)) return false;
  if (check === "key") return item.keyVerified === false;
  if (check === "rights") return item.rights === "not-cleared";
  if (check === "metadata") return item.metadataComplete === false;
  return item.chaptersMapped === false;
}

function matchesText(item: AdminReviewItem, q: string): boolean {
  const text = q.trim().toLowerCase();
  return !text || `${item.title} ${item.id}`.toLowerCase().includes(text);
}

/** The filtered, sorted list (every page). */
export function filterQueue(items: readonly AdminReviewItem[], f: QueueFilters): AdminReviewItem[] {
  const rows = items.filter(
    (item) => inTab(item, f.tab) && ofType(item, f.type) && (f.subject === "all" || item.subject === f.subject) && needsCheck(item, f.check) && matchesText(item, f.q),
  );
  const sign = f.dir === "asc" ? 1 : -1;
  const key = (item: AdminReviewItem): string | number =>
    f.sort === "title" ? item.title.toLowerCase() : f.sort === "kind" ? KIND_ORDER.indexOf(item.kind) : f.sort === "state" ? STATE_ORDER.indexOf(item.state) : item.updated;
  return rows.sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    return (ka > kb ? 1 : ka < kb ? -1 : a.id.localeCompare(b.id)) * sign;
  });
}

/** How many items each tab holds under the current filters other than the tab. */
export function tabCounts(items: readonly AdminReviewItem[], f: QueueFilters): Record<QueueTab, number> {
  return Object.fromEntries(QUEUE_TABS.map((tab) => [tab.value, filterQueue(items, { ...f, tab: tab.value }).length])) as Record<QueueTab, number>;
}

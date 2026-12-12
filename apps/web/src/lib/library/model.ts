/*
 * My Library presentation model (Phase 1B.5). One typed shape for everything the library lists:
 * sample purchases, owned courses, saved items and study history. It is a read-only view built from
 * the stores that already own that data (the wishlist, MCQ attempts, topic learning records, course
 * progress and the sample ownership fixtures); it stores nothing of its own, so there is no second
 * bookmarks database and nothing to keep in sync.
 */

export { boardFirst } from "./order";

/* ---------- Sections (URL-held: `/learn/library?section=saved`) ---------- */

export const LIBRARY_SECTIONS = ["overview", "products", "courses", "saved", "history"] as const;
export type LibrarySection = (typeof LIBRARY_SECTIONS)[number];

export const SECTION_LABELS: Readonly<Record<LibrarySection, string>> = {
  overview: "Overview",
  products: "My products",
  courses: "My courses",
  saved: "Saved",
  history: "History",
};

/** Links from 1B.1–1B.4 used `#products`, `#courses`, `#saved` and `#recent`; they still land. */
export const LEGACY_HASHES: Readonly<Record<string, LibrarySection>> = {
  products: "products",
  courses: "courses",
  saved: "saved",
  recent: "history",
};

export function isLibrarySection(value: unknown): value is LibrarySection {
  return typeof value === "string" && (LIBRARY_SECTIONS as readonly string[]).includes(value);
}

/* ---------- Entries ---------- */

/** What an entry is, for icons, labels and the type filter. */
export type LibraryType = "product" | "course" | "note" | "mcq" | "topical" | "flashcards" | "lesson" | "paper" | "video" | "exam";

export const TYPE_LABELS: Readonly<Record<LibraryType, string>> = {
  product: "Study packs",
  course: "Courses",
  note: "Revision notes",
  mcq: "Multiple choice",
  topical: "Topical questions",
  flashcards: "Flashcards",
  lesson: "Course lessons",
  paper: "Past papers",
  video: "Videos",
  exam: "Mock exams and tests",
};

/**
 * Where access comes from: "free" (free for everyone), "purchase" (bought separately, sample),
 * "pro" (needs a running Pro pass), "separate" (sold separately, not owned), "undecided" (open
 * today; Free or Pro not decided).
 */
export type AccessSource = "free" | "purchase" | "pro" | "separate" | "undecided";
/** Whether it opens: "pro-locked" = needs Pro now (Free or ended pass); never hidden. */
export type AccessStatus = "open" | "pro-locked" | "expired" | "unavailable";

export interface EntryAccess {
  readonly source: AccessSource;
  readonly status: AccessStatus;
  /** The tag the entry shows ("Free", "Bought · sample", "Pro", "Pro ended", "No longer available"). */
  readonly label: string;
}

export interface EntryAction {
  readonly label: string;
  readonly href: string;
}

export interface LibraryEntry {
  /** `${type}:${resource id}`: the identity used to remove duplicates. */
  readonly key: string;
  readonly type: LibraryType;
  readonly title: string;
  /** "Topical Past Papers", "Revision note", "Exam · Full paper". */
  readonly kindLabel: string;
  readonly subjectKey: string | null;
  readonly topicId: string | null;
  readonly subtopicId: string | null;
  readonly access: EntryAccess;
  /** The content version the record or save was made against, when known. */
  readonly version: string | null;
  readonly savedAt: number | null;
  readonly activityAt: number | null;
  readonly progress: { readonly value: number | null; readonly text: string } | null;
  /** The main action (Open, Resume, Review…); null when there is nothing to open. */
  readonly action: EntryAction | null;
  /** A direct practice action (saved MCQs and flashcards), or the plan a locked entry needs. */
  readonly secondary: EntryAction | null;
  /** A finished round, a submitted attempt, a completed note or course. */
  readonly done: boolean;
  /** Synthetic: from the sample fixtures, never a record of this student. */
  readonly sample: boolean;
  /** The wishlist entry behind a saved item (for Remove). */
  readonly savedId: string | null;
  /** Lower-case text the search matches: title, kind, subject, code, board and topic. */
  readonly search: string;
}

/** Keeps the first entry of each key (callers pass newest first). */
export function dedupeEntries<T extends { readonly key: string }>(entries: readonly T[]): T[] {
  const seen = new Set<string>();
  return entries.filter((entry) => (seen.has(entry.key) ? false : (seen.add(entry.key), true)));
}

/* ---------- Filters (URL-held) ---------- */

export interface LibraryFilters {
  readonly q: string;
  /** A LibraryType (saved, history) or a product type (products). */
  readonly type: string;
  readonly board: string;
  readonly qual: string;
  /** A subject key ("caie/igcse/physics-0625"). */
  readonly subject: string;
  readonly topic: string;
  readonly access: string;
  /** History: "today", "7d" or "30d". */
  readonly when: string;
  /** Courses: "in-progress", "not-started", "completed". History: "unfinished", "finished". */
  readonly status: string;
}

export const FILTER_KEYS = ["q", "type", "board", "qual", "subject", "topic", "access", "when", "status"] as const;
export const NO_FILTERS: LibraryFilters = { q: "", type: "", board: "", qual: "", subject: "", topic: "", access: "", when: "", status: "" };

const SAFE_VALUE = /^[a-z0-9][a-z0-9/._-]{0,119}$/;

/** Filters from the address bar. Anything malformed is dropped (the filter shows "All"). */
export function readFilters(params: { get(name: string): string | null }): LibraryFilters {
  const value = (key: string) => {
    const raw = params.get(key)?.trim() ?? "";
    return SAFE_VALUE.test(raw) ? raw : "";
  };
  return {
    q: (params.get("q") ?? "").slice(0, 80),
    type: value("type"),
    board: value("board"),
    qual: value("qual"),
    subject: value("subject"),
    topic: value("topic"),
    access: value("access"),
    when: value("when"),
    status: value("status"),
  };
}

export function readSection(params: { get(name: string): string | null }): LibrarySection {
  const raw = params.get("section");
  return isLibrarySection(raw) ? raw : "overview";
}

export function activeFilterCount(filters: LibraryFilters): number {
  return FILTER_KEYS.filter((key) => key !== "q" && filters[key]).length;
}

const DAY_MS = 86_400_000;

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Access filter values and what they keep. */
export const ACCESS_FILTERS: readonly { readonly value: string; readonly label: string; readonly test: (entry: LibraryEntry) => boolean }[] = [
  { value: "open", label: "Ready to open", test: (e) => e.access.status === "open" },
  { value: "purchase", label: "Bought separately", test: (e) => e.access.source === "purchase" },
  { value: "free", label: "Free", test: (e) => e.access.source === "free" || e.access.source === "undecided" },
  { value: "pro", label: "Needs a plan", test: (e) => e.access.source === "pro" },
  { value: "unavailable", label: "Expired or unavailable", test: (e) => e.access.status === "expired" || e.access.status === "unavailable" },
];

export const WHEN_FILTERS: readonly { readonly value: string; readonly label: string; readonly days: number }[] = [
  { value: "today", label: "Today", days: 0 },
  { value: "7d", label: "Last 7 days", days: 6 },
  { value: "30d", label: "Last 30 days", days: 29 },
];

export interface FilterOptions {
  /** How an entry's type is read for the type filter (products use the product type). */
  readonly typeOf?: (entry: LibraryEntry) => string;
  /** How an entry's status is read for the status filter. */
  readonly statusOf?: (entry: LibraryEntry) => string;
}

export function filterEntries(entries: readonly LibraryEntry[], filters: LibraryFilters, now: number, options: FilterOptions = {}): LibraryEntry[] {
  const q = filters.q.trim().toLowerCase();
  const words = q ? q.split(/\s+/) : [];
  const access = ACCESS_FILTERS.find((f) => f.value === filters.access);
  const when = WHEN_FILTERS.find((f) => f.value === filters.when);
  const since = when ? startOfDay(now) - when.days * DAY_MS : null;
  const typeOf = options.typeOf ?? ((entry: LibraryEntry) => entry.type);
  return entries.filter((entry) => {
    const [board, qual] = entry.subjectKey?.split("/") ?? [];
    if (filters.type && typeOf(entry) !== filters.type) return false;
    if (filters.board && board !== filters.board) return false;
    if (filters.qual && qual !== filters.qual) return false;
    if (filters.subject && entry.subjectKey !== filters.subject) return false;
    if (filters.topic && entry.topicId !== filters.topic) return false;
    if (access && !access.test(entry)) return false;
    if (since !== null && (entry.activityAt === null || entry.activityAt < since)) return false;
    if (filters.status && options.statusOf && options.statusOf(entry) !== filters.status) return false;
    return words.every((word) => entry.search.includes(word));
  });
}

/** Newest first by a timestamp; entries without one keep their order, after the rest. */
export function newestFirst<T>(entries: readonly T[], time: (entry: T) => number | null): T[] {
  return entries
    .map((entry, index) => ({ entry, index, at: time(entry) }))
    .sort((a, b) => (b.at ?? -Infinity) - (a.at ?? -Infinity) || a.index - b.index)
    .map(({ entry }) => entry);
}

/* ---------- Grouping history by day ---------- */

export interface DayGroup<T> {
  readonly id: string;
  readonly label: string;
  readonly items: readonly T[];
}

/** Today, Yesterday, Earlier this week (2–6 days), Earlier: by the device's calendar days. */
export function groupByDay<T extends { readonly activityAt: number | null }>(entries: readonly T[], now: number): DayGroup<T>[] {
  const today = startOfDay(now);
  const groups: { id: string; label: string; items: T[] }[] = [
    { id: "today", label: "Today", items: [] },
    { id: "yesterday", label: "Yesterday", items: [] },
    { id: "week", label: "Earlier this week", items: [] },
    { id: "earlier", label: "Earlier", items: [] },
  ];
  for (const entry of entries) {
    const at = entry.activityAt;
    const days = at === null ? Infinity : Math.round((today - startOfDay(at)) / DAY_MS);
    const index = days <= 0 ? 0 : days === 1 ? 1 : days < 7 ? 2 : 3;
    groups[index]!.items.push(entry);
  }
  return groups.filter((group) => group.items.length > 0);
}

/** "Just now", "12 min ago", "3 h ago", "Yesterday", "4 Dec". */
export function whenText(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS);
  if (days <= 0) return `${Math.floor(minutes / 60)} h ago`;
  if (days === 1) return "Yesterday";
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/*
 * PapaCambridge Pro prototype fixtures (Phase 1A.6). Everything here is a SAMPLE for design review.
 *
 * Confirmed (docs/PRODUCT.md §2): Pro is a one-time payment for a fixed period, the end date is
 * visible, nothing renews automatically, and students extend or buy again themselves.
 * Not decided: the durations, every price and currency, what Pro includes, board coverage, when
 * access starts, how an extension adds time, refunds, and the study assistant. The values below
 * only make the interface reviewable; none of them is a commercial or entitlement decision, and
 * nothing in the app reads them to allow or block anything.
 */

import { routes } from "@/lib/routes";

/* ---------- Durations (sample) ---------- */

export type DurationId = "1m" | "3m" | "12m";

export interface ProDuration {
  readonly id: DurationId;
  readonly months: number;
  /** "3 months". */
  readonly label: string;
  /** "Termly access". */
  readonly eyebrow: string;
  readonly summary: string;
  /** Always null: no price or currency is decided. A real price would come from the server. */
  readonly price: null;
}

/** Sample durations for the interface: monthly, a term-length one and annual (owner brief 1A.6). */
export const PRO_DURATIONS: readonly ProDuration[] = [
  {
    id: "1m",
    months: 1,
    label: "1 month",
    eyebrow: "Monthly access",
    summary: "Pro for one month from the day your access starts.",
    price: null,
  },
  {
    id: "3m",
    months: 3,
    label: "3 months",
    eyebrow: "Termly access",
    summary: "Pro for three months from the day your access starts.",
    price: null,
  },
  {
    id: "12m",
    months: 12,
    label: "12 months",
    eyebrow: "Annual access",
    summary: "Pro for twelve months from the day your access starts.",
    price: null,
  },
];

/** The first duration is selected by default: no option is promoted over another. */
export const DEFAULT_DURATION: DurationId = PRO_DURATIONS[0]!.id;

export function isDurationId(value: unknown): value is DurationId {
  return PRO_DURATIONS.some((duration) => duration.id === value);
}

export function getDuration(id: DurationId): ProDuration {
  return PRO_DURATIONS.find((duration) => duration.id === id) ?? PRO_DURATIONS[0]!;
}

/* ---------- Dates (deterministic) ---------- */

/** The prototype's "today". Sample dates never depend on the device clock, so every screen and
 *  screenshot shows the same days. Real expiry would come from the server's clock (BLUEPRINT). */
export const SAMPLE_TODAY = "2026-12-08";

const DAY_MS = 86_400_000;
const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Calendar months later, clamped to the month's last day (31 Jan + 1 month = 28 Feb). */
export function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return toIso(target.getTime());
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "8 December 2026": fixed locale and time zone, so server and browser always agree. */
export function formatDay(iso: string): string {
  return DAY_FORMAT.format(new Date(toUtc(iso)));
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/* ---------- Access states (sample) ---------- */

export type AccessStateId = "free" | "active" | "expiring" | "expired";

export interface SampleAccess {
  readonly duration: DurationId;
  /** First day of access. */
  readonly start: string;
  /** Access ends at the start of this day. */
  readonly end: string;
}

/** Proposed, not decided: how many days before the end the "ends soon" notice appears. */
export const EXPIRY_NOTICE_DAYS = 7;

/** Deterministic sample passes, relative to SAMPLE_TODAY. */
export const SAMPLE_ACCESS: Readonly<Record<AccessStateId, SampleAccess | null>> = {
  free: null,
  active: { duration: "12m", start: "2026-09-01", end: addMonths("2026-09-01", 12) },
  expiring: { duration: "1m", start: "2026-11-13", end: addMonths("2026-11-13", 1) },
  expired: { duration: "3m", start: "2026-08-01", end: addMonths("2026-08-01", 3) },
};

export const ACCESS_STATE_LABELS: Readonly<Record<AccessStateId, string>> = {
  free: "Free",
  active: "Active Pro",
  expiring: "Ending soon",
  expired: "Expired",
};

/** What a sample pass looks like on a given day. Display only: it grants and blocks nothing. */
export function describeAccess(access: SampleAccess | null, today = SAMPLE_TODAY) {
  if (!access) return { state: "free" as const, daysLeft: 0, daysSinceEnd: 0, elapsed: 0, total: 0 };
  const total = daysBetween(access.start, access.end);
  const daysLeft = Math.max(0, daysBetween(today, access.end));
  const elapsed = Math.min(1, Math.max(0, daysBetween(access.start, today) / total));
  const state: AccessStateId = daysLeft === 0 ? "expired" : daysLeft <= EXPIRY_NOTICE_DAYS ? "expiring" : "active";
  return { state, daysLeft, daysSinceEnd: Math.max(0, daysBetween(access.end, today)), elapsed, total };
}

/**
 * Proposed, not decided: an extension bought before the end date adds its time after the current
 * end; buying again after the end starts a new period today. Labelled "proposed" wherever shown.
 */
export function proposedNewEnd(access: SampleAccess | null, duration: DurationId, today = SAMPLE_TODAY): { start: string; end: string } {
  const months = getDuration(duration).months;
  const running = access && daysBetween(today, access.end) > 0;
  const start = running ? access.end : today;
  return { start, end: addMonths(start, months) };
}

/* ---------- Free and Pro comparison (proposed rules) ---------- */

export type CellStatus = "available" | "proposed" | "undecided" | "excluded";

export interface CompareCell {
  readonly status: CellStatus;
  /** Short qualifier under the status, e.g. "Kept in this tab". */
  readonly note?: string;
}

export type FeatureId =
  | "papers"
  | "topical"
  | "resources"
  | "reader"
  | "split-view"
  | "annotations"
  | "study-tools"
  | "assistant"
  | "course-previews"
  | "courses"
  | "packs";

export interface CompareRow {
  readonly id: FeatureId;
  readonly label: string;
  readonly free: CompareCell;
  readonly pro: CompareCell;
}

export interface CompareGroup {
  readonly title: string;
  readonly rows: readonly CompareRow[];
}

export const CELL_LABELS: Readonly<Record<CellStatus, string>> = {
  available: "Available now",
  proposed: "Proposed",
  undecided: "Not decided",
  excluded: "Not included",
};

const now: CompareCell = { status: "available" };
const proposed: CompareCell = { status: "proposed" };
const open: CompareCell = { status: "undecided" };

/**
 * The comparison's rows, by group. "Available now" states what this prototype lets everyone use
 * today; "Proposed" is a suggestion for the owner's decision; "Not decided" is open. Change a cell
 * here and the table, the phone layout and the feature dialogs follow.
 */
export const COMPARISON: readonly CompareGroup[] = [
  {
    title: "Past papers",
    rows: [
      { id: "papers", label: "Yearly past papers, mark schemes and reports", free: now, pro: proposed },
      { id: "topical", label: "Topical past papers", free: now, pro: proposed },
    ],
  },
  {
    title: "Study resources",
    rows: [{ id: "resources", label: "Revision notes, syllabuses and timetables", free: now, pro: proposed }],
  },
  {
    title: "Paper workspace",
    rows: [
      { id: "reader", label: "Reader with find, zoom and full screen", free: now, pro: proposed },
      { id: "split-view", label: "Split view: paper beside its mark scheme", free: now, pro: proposed },
      {
        id: "annotations",
        label: "Pen, highlighter and notes on papers",
        free: { status: "available", note: "Kept in this tab" },
        pro: { status: "undecided", note: "Saving to an account" },
      },
    ],
  },
  {
    title: "Study tools",
    rows: [
      { id: "study-tools", label: "Flashcards and practice questions", free: open, pro: proposed },
      { id: "assistant", label: "Study assistant beside the paper", free: open, pro: { status: "proposed", note: "Prototype only" } },
    ],
  },
  {
    title: "Courses and study packs",
    rows: [
      { id: "course-previews", label: "Course previews", free: now, pro: proposed },
      { id: "courses", label: "Full course lessons", free: open, pro: open },
      { id: "packs", label: "Study packs", free: { status: "undecided", note: "Sold separately" }, pro: open },
    ],
  },
];

/* ---------- Features (benefit explorer and the feature dialog) ---------- */

export interface ProFeature {
  readonly id: FeatureId;
  readonly title: string;
  readonly body: string;
  /** Where to try the sample, when the prototype has one. */
  readonly sample?: { readonly href: string; readonly label: string };
}

const SAMPLE_PAPER = ["caie", "igcse", "mathematics-0580", "2025-mj-42"] as const;

export const PRO_FEATURES: Readonly<Partial<Record<FeatureId, ProFeature>>> = {
  papers: {
    id: "papers",
    title: "Find the paper you need",
    body: "Filter a subject's past papers by year, session and paper, or paste a paper code to open it directly.",
    sample: { href: routes.pastPapers("caie", "igcse", "mathematics-0580"), label: "Try the paper finder" },
  },
  "split-view": {
    id: "split-view",
    title: "Paper beside its mark scheme",
    body: "Read a question paper and its mark scheme side by side, each at its own page and zoom.",
    sample: { href: routes.paper(...SAMPLE_PAPER, { view: "split" }), label: "Open a sample in split view" },
  },
  assistant: {
    id: "assistant",
    title: "Ask about the paper you're reading",
    body: "A study assistant beside the paper, aware of the subject and paper you have open. Only a design prototype exists: replies are written in advance and nothing you type is sent anywhere.",
    sample: { href: routes.paper(...SAMPLE_PAPER), label: "See the prototype in the reader" },
  },
  "study-tools": {
    id: "study-tools",
    title: "Flashcards and practice",
    body: "Study tools such as flashcards and practice questions are being considered. Which tools exist, and who can use them, is not decided.",
  },
  "course-previews": {
    id: "course-previews",
    title: "Past-paper solving courses",
    body: "Video courses that work through past papers question by question. Free previews are open in this prototype.",
    sample: { href: routes.courses(), label: "Browse sample courses" },
  },
  resources: {
    id: "resources",
    title: "Notes and syllabuses by topic",
    body: "Revision notes, syllabus outlines and timetables organised by board, qualification and subject.",
    sample: { href: routes.notes("caie", "igcse", "mathematics-0580"), label: "Open sample notes" },
  },
};

export function getFeature(id: FeatureId): ProFeature | null {
  return PRO_FEATURES[id] ?? null;
}

/** The comparison row for a feature, so a dialog states the same proposed rule as the table. */
export function featureRule(id: FeatureId): CompareRow | null {
  for (const group of COMPARISON) for (const row of group.rows) if (row.id === id) return row;
  return null;
}

/* ---------- Questions ---------- */

/** Only answers PRODUCT.md settles; the open ones say they are open. */
export const PRO_FAQ: ReadonlyArray<{ id: string; q: string; a: string }> = [
  {
    id: "renew",
    q: "Does Pro renew automatically?",
    a: "No. Pro is a one-time payment for a fixed period. Nothing renews or charges you again by itself.",
  },
  {
    id: "end",
    q: "How do I know when my access ends?",
    a: "Your end date and the time left are shown while you have Pro, so you can decide in good time whether to extend.",
  },
  {
    id: "start",
    q: "When does my access start?",
    a: "The proposal is that it starts when your payment is confirmed. This is not decided yet.",
  },
  {
    id: "extend",
    q: "Can I extend Pro?",
    a: "Yes, but only when you choose to: extend before your end date, or buy again after it. How extra time is added is not decided yet.",
  },
  {
    id: "price",
    q: "How much does Pro cost?",
    a: "Not decided yet. The durations on this page are samples, and no price or currency is set.",
  },
  {
    id: "include",
    q: "What does Pro include?",
    a: "Not decided yet. The comparison on this page shows proposals for review, not commitments, and board coverage is still open.",
  },
  {
    id: "free",
    q: "Do I need Pro to use past papers?",
    a: "No. In this prototype, past papers, the reader, split view and annotations are open to everyone. Which features stay free is not decided.",
  },
  {
    id: "assistant",
    q: "Is the study assistant real AI?",
    a: "No. The assistant in the reader is a design prototype with replies written in advance. Nothing you type is sent anywhere. Whether it will use AI, people or both, and how it keeps students safe, is not decided.",
  },
  {
    id: "refund",
    q: "Can I get a refund?",
    a: "The refund rules are not decided yet.",
  },
];

/* ---------- Returning to study ---------- */

/**
 * A `from` path for "Back to your paper", only if it is one of this site's study pages: never
 * another origin, a protocol-relative URL or anything outside the known study routes.
 */
export function safeReturnPath(value: string | null | undefined): string | null {
  if (!value || value.length > 600) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if (!/^\/(boards|courses|products|learn|prototype\/course-player)(\/|\?|$)/.test(value)) return null;
  if (/^\/learn\/welcome(\/|\?|$)/.test(value)) return null;
  try {
    const url = new URL(value, "https://papacambridge.invalid");
    return url.origin === "https://papacambridge.invalid" ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}

export function returnLabel(path: string): string {
  if (/\/past-papers\/[^/?]+/.test(path)) return "Back to your paper";
  if (path.startsWith("/prototype/course-player/") || path.startsWith("/courses/")) return "Back to your course";
  if (path.startsWith("/products")) return "Back to study packs";
  if (path === "/learn" || path.startsWith("/learn?")) return "Back to your dashboard";
  if (path.startsWith("/learn/")) return "Back to your learner area";
  return "Back to where you were";
}

export function proHref(from?: string | null, hash?: string): string {
  const safe = safeReturnPath(from);
  return `${routes.pro()}${safe ? `?from=${encodeURIComponent(safe)}` : ""}${hash ? `#${hash}` : ""}`;
}

/*
 * The MCQ attempt model (Phase 1B.3): one shape for paper, topical, mistakes, saved and retry
 * attempts, in practice or exam mode. Pure functions only; storage is in `attempt-store.ts`.
 *
 * Prototype rules (documented in PRODUCT and DEVELOPMENT_PLAN; production enforces them on the
 * server with the server clock):
 * - Timing is timestamp-based: elapsed = accumulated + (now − runningSince). Intervals only redraw.
 * - Exam mode counts down from the start on the wall clock. Hiding the tab, refreshing or leaving
 *   does not stop it; at the cutoff answers lock and the attempt is submitted as it stands.
 * - Practice mode counts up, pauses on request, and pauses by itself while the page is closed
 *   (resuming on return), so time away is not counted. Hidden tabs keep counting.
 * - A submitted attempt never changes. Retrying always creates a new attempt.
 */

export type McqMode = "practice" | "exam";

export type AttemptSource =
  | { readonly kind: "paper"; readonly paperId: string }
  | { readonly kind: "topic"; readonly topicId: string; readonly subtopicId: string | null }
  | { readonly kind: "mistakes" }
  | { readonly kind: "saved" }
  | { readonly kind: "retry"; readonly of: string; readonly which: "incorrect" | "unanswered" };

export interface CheckRecord {
  /** The first checked answer decides the practice mark. */
  readonly first: string;
  readonly firstCorrect: boolean;
  readonly last: string;
  readonly lastCorrect: boolean;
  readonly tries: number;
}

export interface TimerState {
  readonly kind: "up" | "down";
  readonly limitMs: number | null;
  readonly accumulatedMs: number;
  /** Wall-clock start of the current running stretch; null while paused. */
  readonly runningSince: number | null;
  /** Practice: paused because the page was closed or reloaded; resumes on return. */
  readonly away: boolean;
  /** Warning thresholds (seconds remaining) already announced. */
  readonly warned: readonly number[];
}

export type Outcome = "correct" | "incorrect" | "unanswered" | "revealed";

export interface QuestionOutcome {
  readonly outcome: Outcome;
  readonly selected: string | null;
  readonly correct: string;
  readonly marks: number;
  readonly max: number;
  readonly topicId: string;
  /** Practice: right only after a wrong check (no mark). */
  readonly retried: boolean;
}

export interface TopicScore {
  readonly topicId: string;
  readonly correct: number;
  readonly total: number;
}

export interface AttemptResult {
  readonly marks: number;
  readonly maxMarks: number;
  readonly correct: number;
  readonly incorrect: number;
  readonly unanswered: number;
  readonly revealed: number;
  readonly answered: number;
  readonly timeMs: number;
  readonly perQuestion: Readonly<Record<string, QuestionOutcome>>;
  readonly topics: readonly TopicScore[];
  readonly markedAt: number;
}

export interface McqAttempt {
  readonly v: 1;
  readonly id: string;
  /** "guest" or "acct:<hash>" (never the address itself). */
  readonly owner: string;
  readonly subjectKey: string;
  /** "0625/22/M/J/25" or "Topic practice: Motion". */
  readonly title: string;
  readonly source: AttemptSource;
  /** The paper for paper attempts and their retries; null for mixed sets. */
  readonly paperId: string | null;
  readonly contentVersion: string;
  readonly questionIds: readonly string[];
  readonly mode: McqMode;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly status: "in-progress" | "submitted";
  readonly answers: Readonly<Record<string, string>>;
  readonly checked: Readonly<Record<string, CheckRecord>>;
  readonly revealed: readonly string[];
  readonly flags: readonly string[];
  readonly skipped: readonly string[];
  /** Options a student crossed out (a reading aid, separate from the answer). */
  readonly struck: Readonly<Record<string, readonly string[]>>;
  /** Typed rough work per question. */
  readonly notes: Readonly<Record<string, string>>;
  /** Questions with handwritten ink (annotation or rough work), stored per question elsewhere. */
  readonly ink: readonly string[];
  readonly current: number;
  readonly timer: TimerState;
  readonly submittedAt: number | null;
  readonly submitReason: "manual" | "time" | null;
  readonly result: AttemptResult | null;
}

export const MAX_NOTE = 2000;

/* ---------- Owners ---------- */

export const GUEST = "guest";

/** A stable owner id for a demo account without storing its address. */
export function ownerForEmail(email: string | null | undefined): string {
  if (!email) return GUEST;
  let h = 2166136261;
  const value = email.trim().toLowerCase();
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `acct:${(h >>> 0).toString(36)}`;
}

/* ---------- Creation ---------- */

let counter = 0;
export function newAttemptId(now: number): string {
  counter += 1;
  return `a${now.toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export interface NewAttempt {
  readonly owner: string;
  readonly subjectKey: string;
  readonly title: string;
  readonly source: AttemptSource;
  readonly paperId: string | null;
  readonly contentVersion: string;
  readonly questionIds: readonly string[];
  readonly mode: McqMode;
  /** Exam mode: the time limit in minutes (practice counts up). */
  readonly minutes?: number;
}

export function createAttempt(input: NewAttempt, now: number): McqAttempt {
  return {
    v: 1,
    id: newAttemptId(now),
    owner: input.owner,
    subjectKey: input.subjectKey,
    title: input.title,
    source: input.source,
    paperId: input.paperId,
    contentVersion: input.contentVersion,
    questionIds: [...input.questionIds],
    mode: input.mode,
    createdAt: now,
    updatedAt: now,
    status: "in-progress",
    answers: {},
    checked: {},
    revealed: [],
    flags: [],
    skipped: [],
    struck: {},
    notes: {},
    ink: [],
    current: 0,
    timer: {
      kind: input.mode === "exam" ? "down" : "up",
      limitMs: input.mode === "exam" && input.minutes ? Math.round(input.minutes * 60_000) : null,
      accumulatedMs: 0,
      runningSince: now,
      away: false,
      warned: [],
    },
    submittedAt: null,
    submitReason: null,
    result: null,
  };
}

/* ---------- Timing ---------- */

export function elapsedMs(timer: TimerState, now: number): number {
  return Math.max(0, timer.accumulatedMs + (timer.runningSince !== null ? Math.max(0, now - timer.runningSince) : 0));
}

export function remainingMs(timer: TimerState, now: number): number | null {
  return timer.limitMs === null ? null : Math.max(0, timer.limitMs - elapsedMs(timer, now));
}

export function isExpired(attempt: McqAttempt, now: number): boolean {
  return attempt.mode === "exam" && attempt.timer.limitMs !== null && remainingMs(attempt.timer, now) === 0;
}

export function pauseTimer(timer: TimerState, now: number, away = false): TimerState {
  if (timer.kind === "down") return timer; // exam time never pauses
  if (timer.runningSince === null) return timer;
  return { ...timer, accumulatedMs: elapsedMs(timer, now), runningSince: null, away };
}

export function resumeTimer(timer: TimerState, now: number): TimerState {
  return timer.runningSince !== null ? timer : { ...timer, runningSince: now, away: false };
}

/** "12:05" or "1:02:05". */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** "12 minutes 5 seconds", for screen readers and summaries. */
export function spokenDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? "" : "s"}` : "");
  return [part(h, "hour"), part(m, "minute"), h ? "" : part(s, "second")].filter(Boolean).join(" ") || "0 seconds";
}

/* ---------- Derived question state ---------- */

export function answeredCount(attempt: McqAttempt): number {
  return attempt.questionIds.filter((id) => attempt.answers[id]).length;
}

/** Can the student still change answers? Not after submission or the exam cutoff. */
export function isLocked(attempt: McqAttempt, now: number): boolean {
  return attempt.status === "submitted" || isExpired(attempt, now);
}

export function nextUnanswered(attempt: McqAttempt, from: number): number | null {
  const n = attempt.questionIds.length;
  for (let step = 1; step <= n; step++) {
    const index = (from + step) % n;
    const id = attempt.questionIds[index]!;
    if (!attempt.answers[id] && !attempt.revealed.includes(id)) return index;
  }
  return null;
}

export function sourceLabel(source: AttemptSource): string {
  switch (source.kind) {
    case "paper":
      return "Full paper";
    case "topic":
      return "Topic practice";
    case "mistakes":
      return "Mistakes practice";
    case "saved":
      return "Saved questions";
    case "retry":
      return source.which === "incorrect" ? "Retry incorrect" : "Retry unanswered";
  }
}

export function modeLabel(mode: McqMode): string {
  return mode === "exam" ? "Exam" : "Practice";
}

/* ---------- Validation of stored attempts ---------- */

const isString = (value: unknown, max = 400): value is string => typeof value === "string" && value.length <= max;
const isStringList = (value: unknown, max = 400): value is string[] => Array.isArray(value) && value.length <= max && value.every((item) => isString(item));
const isRecordOf = <T,>(value: unknown, check: (item: unknown) => item is T): value is Record<string, T> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value) && Object.values(value as object).every(check);
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function isSource(value: unknown): value is AttemptSource {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  switch (s.kind) {
    case "paper":
      return isString(s.paperId);
    case "topic":
      return isString(s.topicId) && (s.subtopicId === null || isString(s.subtopicId));
    case "mistakes":
    case "saved":
      return true;
    case "retry":
      return isString(s.of) && (s.which === "incorrect" || s.which === "unanswered");
    default:
      return false;
  }
}

function isTimer(value: unknown): value is TimerState {
  if (!value || typeof value !== "object") return false;
  const t = value as Record<string, unknown>;
  return (
    (t.kind === "up" || t.kind === "down") &&
    (t.limitMs === null || isNumber(t.limitMs)) &&
    isNumber(t.accumulatedMs) &&
    (t.runningSince === null || isNumber(t.runningSince)) &&
    typeof t.away === "boolean" &&
    Array.isArray(t.warned) &&
    t.warned.every(isNumber)
  );
}

const isCheck = (value: unknown): value is CheckRecord => {
  if (!value || typeof value !== "object") return false;
  const c = value as Record<string, unknown>;
  return isString(c.first, 4) && typeof c.firstCorrect === "boolean" && isString(c.last, 4) && typeof c.lastCorrect === "boolean" && isNumber(c.tries);
};

/** Never trust stored data: anything malformed is dropped, never repaired into a different attempt. */
export function isAttempt(value: unknown): value is McqAttempt {
  if (!value || typeof value !== "object") return false;
  const a = value as Record<string, unknown>;
  return (
    a.v === 1 &&
    isString(a.id, 40) &&
    isString(a.owner, 40) &&
    isString(a.subjectKey, 120) &&
    isString(a.title, 160) &&
    isSource(a.source) &&
    (a.paperId === null || isString(a.paperId, 160)) &&
    isString(a.contentVersion, 40) &&
    isStringList(a.questionIds, 200) &&
    (a.mode === "practice" || a.mode === "exam") &&
    isNumber(a.createdAt) &&
    isNumber(a.updatedAt) &&
    (a.status === "in-progress" || a.status === "submitted") &&
    isRecordOf(a.answers, (item): item is string => isString(item, 4)) &&
    isRecordOf(a.checked, isCheck) &&
    isStringList(a.revealed, 200) &&
    isStringList(a.flags, 200) &&
    isStringList(a.skipped, 200) &&
    isRecordOf(a.struck, (item): item is string[] => isStringList(item, 8)) &&
    isRecordOf(a.notes, (item): item is string => isString(item, MAX_NOTE)) &&
    isStringList(a.ink, 200) &&
    isNumber(a.current) &&
    isTimer(a.timer) &&
    (a.submittedAt === null || isNumber(a.submittedAt)) &&
    (a.submitReason === null || a.submitReason === "manual" || a.submitReason === "time") &&
    (a.result === null || (typeof a.result === "object" && isNumber((a.result as Record<string, unknown>).marks)))
  );
}

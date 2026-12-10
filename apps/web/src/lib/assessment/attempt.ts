import type { AssessmentDefinition, AssessmentQuestionRef, AssessmentType } from "@/data/assessment/model";
import type { PartAnswer } from "@/lib/learning/records";
import { elapsedMs, remainingMs, type TimerState } from "@/lib/mcq/attempt";
import { isSitePath } from "@/lib/tab-store";

/*
 * Assessment attempts (Phase 1B.8): one record per sitting of a mock exam, a custom test or a
 * practice retry, kept apart from the definition it sits. Pure functions only; storage is in
 * `store.ts`.
 *
 * Rules (prototype defaults, documented in PRODUCT; production enforces them on the server with the
 * server clock, BLUEPRINT §3):
 * - An attempt keeps the exact question ids, versions, parts and order it started with, so a
 *   refresh, a layout change or a resume never produces a different paper.
 * - The timer starts only when the student starts (the cover page never creates an attempt). Time
 *   is timestamp-based, as in the MCQ solver: a timed attempt counts down on the wall clock and keeps
 *   running while the tab is hidden, refreshed or closed; there is no pause. An untimed test counts
 *   up and stops counting while the page is closed. Browser timing is not secure enforcement.
 * - At the time limit the answers lock and the attempt is submitted as it stands.
 * - Submission freezes the answers, flags, rough work and ink. Marking happens afterwards and only
 *   adds marks: the multiple-choice key's marks and the student's own marks, each kept as its own
 *   source. A resit or a retry is always a new attempt.
 */

export type AttemptStatus = "in-progress" | "submitted";
export type ExamLayout = "paper" | "single";
export type QuestionProgress = "unanswered" | "partial" | "answered";
export type RetryWhich = "lost" | "unanswered" | "question";

/** The key's marks for a multiple-choice question, added after submission. */
export interface AutoMark {
  readonly score: number;
  readonly max: number;
  readonly chosen: string | null;
  readonly correct: string;
}

/** The student's own marks for a written question (mark-point ids per part), added after submission. */
export interface SelfMark {
  readonly awarded: Readonly<Record<string, readonly string[]>>;
  /** Saved marks, never above `max`; null while the student is still ticking points. */
  readonly score: number | null;
  readonly max: number;
  readonly markedAt: number | null;
}

export interface ExamAttempt {
  readonly v: 1;
  readonly id: string;
  /** "guest" or "acct:<hash>" (never the address itself). */
  readonly owner: string;
  readonly subjectKey: string;
  /** What was sat: the definition's id and version, as it was. */
  readonly assessment: {
    readonly id: string;
    readonly version: string;
    readonly type: AssessmentType;
    readonly title: string;
  };
  /** The exact questions, in order (copied from the definition when the attempt starts). */
  readonly questions: readonly AssessmentQuestionRef[];
  readonly totalMarks: number;
  /** The sample time limit in minutes; null when untimed. */
  readonly minutes: number | null;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly status: AttemptStatus;
  readonly submittedAt: number | null;
  readonly submitReason: "manual" | "time" | null;
  /** Where the student is (0-based question index). */
  readonly current: number;
  readonly layout: ExamLayout;
  /** The timer display is hidden; the timer keeps running. */
  readonly timerHidden: boolean;
  readonly timer: TimerState;
  /** Question id → part id → answer. */
  readonly answers: Readonly<Record<string, Readonly<Record<string, PartAnswer>>>>;
  /** Drawing parts with ink, as "questionId#partId" (the strokes live in the annotation store). */
  readonly inked: readonly string[];
  readonly flags: readonly string[];
  /** Typed rough work per question (handwritten rough work is ink). */
  readonly rough: Readonly<Record<string, string>>;
  /** Multiple-choice marks by the key, added after submission; null until then. */
  readonly auto: Readonly<Record<string, AutoMark>> | null;
  /** Written questions' self-marking, added after submission. */
  readonly self: Readonly<Record<string, SelfMark>>;
  /** Questions opened in the review after submission. */
  readonly reviewed: readonly string[];
  /** A practice retry names the attempt it came from. */
  readonly retryOf: { readonly attemptId: string; readonly which: RetryWhich } | null;
  /** Where the attempt was started from (a same-site path), for the way back. */
  readonly from: string | null;
}

export const MAX_ROUGH = 4000;

/* ---------- Creation ---------- */

let counter = 0;
export function newExamAttemptId(now: number): string {
  counter += 1;
  return `x${now.toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export interface StartOptions {
  readonly owner: string;
  /** Untimed tests count up with no limit; mocks are always timed. */
  readonly timed: boolean;
  readonly retryOf?: ExamAttempt["retryOf"];
  readonly from?: string | null;
}

export function createExamAttempt(definition: AssessmentDefinition, options: StartOptions, now: number): ExamAttempt {
  const timed = options.timed && definition.minutes !== null;
  return {
    v: 1,
    id: newExamAttemptId(now),
    owner: options.owner,
    subjectKey: definition.subjectKey,
    assessment: { id: definition.id, version: definition.version, type: definition.type, title: definition.title },
    questions: definition.questions.map((q) => ({ ...q, parts: q.parts.map((part) => ({ ...part })) })),
    totalMarks: definition.totalMarks,
    minutes: timed ? definition.minutes : null,
    createdAt: now,
    updatedAt: now,
    status: "in-progress",
    submittedAt: null,
    submitReason: null,
    current: 0,
    layout: "paper",
    timerHidden: false,
    timer: {
      kind: timed ? "down" : "up",
      limitMs: timed && definition.minutes ? Math.round(definition.minutes * 60_000) : null,
      accumulatedMs: 0,
      runningSince: now,
      away: false,
      warned: [],
    },
    answers: {},
    inked: [],
    flags: [],
    rough: {},
    auto: null,
    self: {},
    reviewed: [],
    retryOf: options.retryOf ?? null,
    from: options.from && isSitePath(options.from) ? options.from : null,
  };
}

/* ---------- Timing ---------- */

export const timed = (attempt: Pick<ExamAttempt, "timer">) => attempt.timer.kind === "down" && attempt.timer.limitMs !== null;

export function isExpired(attempt: ExamAttempt, now: number): boolean {
  return attempt.status === "in-progress" && timed(attempt) && remainingMs(attempt.timer, now) === 0;
}

/** Answers can change only while the attempt is in progress and inside its time. */
export function isLocked(attempt: ExamAttempt, now: number): boolean {
  return attempt.status === "submitted" || isExpired(attempt, now);
}

/** Time used: capped at the limit for a timed attempt. */
export function timeUsedMs(attempt: ExamAttempt, now: number): number {
  const used = elapsedMs(attempt.timer, attempt.status === "submitted" ? (attempt.submittedAt ?? now) : now);
  return attempt.timer.limitMs !== null ? Math.min(used, attempt.timer.limitMs) : used;
}

/** Untimed tests stop counting while the page is closed (timed exams never pause). */
export function leavePage(attempt: ExamAttempt, now: number): ExamAttempt {
  if (attempt.status !== "in-progress" || attempt.timer.kind === "down" || attempt.timer.runningSince === null) return attempt;
  return { ...attempt, timer: { ...attempt.timer, accumulatedMs: elapsedMs(attempt.timer, now), runningSince: null, away: true }, updatedAt: now };
}

export function returnToPage(attempt: ExamAttempt, now: number): ExamAttempt {
  if (attempt.status !== "in-progress" || attempt.timer.runningSince !== null) return attempt;
  return { ...attempt, timer: { ...attempt.timer, runningSince: now, away: false }, updatedAt: now };
}

export function noteWarning(attempt: ExamAttempt, seconds: number, now: number): ExamAttempt {
  if (attempt.timer.warned.includes(seconds)) return attempt;
  return { ...attempt, timer: { ...attempt.timer, warned: [...attempt.timer.warned, seconds] }, updatedAt: now };
}

export { remainingMs, elapsedMs };

/* ---------- Answers and question state ---------- */

const inkId = (questionId: string, partId: string) => `${questionId}#${partId}`;

/** Whether one part has an answer: an option, typed text, or ink on a drawing part. Opening it is not answering. */
export function partAnswered(attempt: Pick<ExamAttempt, "answers" | "inked">, questionId: string, part: AssessmentQuestionRef["parts"][number]): boolean {
  if (part.response === "drawing") return attempt.inked.includes(inkId(questionId, part.id));
  const answer = attempt.answers[questionId]?.[part.id];
  return part.response === "choice" ? Boolean(answer?.choice) : Boolean(answer?.text?.trim());
}

/** Unanswered, partly answered (some parts of a multi-part question) or answered (every part). */
export function questionProgress(attempt: Pick<ExamAttempt, "answers" | "inked">, question: AssessmentQuestionRef): QuestionProgress {
  const done = question.parts.filter((part) => partAnswered(attempt, question.id, part)).length;
  return done === 0 ? "unanswered" : done === question.parts.length ? "answered" : "partial";
}

export interface ProgressCounts {
  readonly total: number;
  readonly answered: number;
  readonly partial: number;
  readonly unanswered: number;
  readonly flagged: number;
}

export function progressCounts(attempt: ExamAttempt): ProgressCounts {
  const states = attempt.questions.map((q) => questionProgress(attempt, q));
  return {
    total: states.length,
    answered: states.filter((s) => s === "answered").length,
    partial: states.filter((s) => s === "partial").length,
    unanswered: states.filter((s) => s === "unanswered").length,
    flagged: attempt.flags.filter((id) => attempt.questions.some((q) => q.id === id)).length,
  };
}

/** The next question (after `from`, wrapping) that matches, or null. */
export function nextWhere(attempt: ExamAttempt, from: number, match: (question: AssessmentQuestionRef, index: number) => boolean): number | null {
  const n = attempt.questions.length;
  for (let step = 1; step <= n; step++) {
    const index = (from + step) % n;
    if (match(attempt.questions[index]!, index)) return index;
  }
  return null;
}

/* ---------- Changes while answering (ignored once locked) ---------- */

function editable(attempt: ExamAttempt, now: number): boolean {
  return !isLocked(attempt, now);
}

export function setAnswer(attempt: ExamAttempt, questionId: string, partId: string, answer: PartAnswer, now: number): ExamAttempt {
  if (!editable(attempt, now)) return attempt;
  const question = attempt.questions.find((q) => q.id === questionId);
  if (!question?.parts.some((part) => part.id === partId)) return attempt;
  const current = attempt.answers[questionId]?.[partId];
  const text = answer.text?.slice(0, MAX_ROUGH);
  if (current?.choice === answer.choice && current?.text === text) return attempt;
  const next: PartAnswer = { ...(answer.choice !== undefined ? { choice: answer.choice } : {}), ...(text !== undefined ? { text } : {}) };
  return { ...attempt, answers: { ...attempt.answers, [questionId]: { ...(attempt.answers[questionId] ?? {}), [partId]: next } }, updatedAt: now };
}

export function clearChoice(attempt: ExamAttempt, questionId: string, partId: string, now: number): ExamAttempt {
  if (!editable(attempt, now) || !attempt.answers[questionId]?.[partId]) return attempt;
  const { [partId]: _removed, ...rest } = attempt.answers[questionId]!;
  void _removed;
  return { ...attempt, answers: { ...attempt.answers, [questionId]: rest }, updatedAt: now };
}

export function setInked(attempt: ExamAttempt, questionId: string, partId: string, has: boolean, now: number): ExamAttempt {
  if (!editable(attempt, now)) return attempt;
  const id = inkId(questionId, partId);
  if (attempt.inked.includes(id) === has) return attempt;
  return { ...attempt, inked: has ? [...attempt.inked, id] : attempt.inked.filter((entry) => entry !== id), updatedAt: now };
}

export function toggleFlag(attempt: ExamAttempt, questionId: string, now: number): ExamAttempt {
  if (!editable(attempt, now)) return attempt;
  const flagged = attempt.flags.includes(questionId);
  return { ...attempt, flags: flagged ? attempt.flags.filter((id) => id !== questionId) : [...attempt.flags, questionId], updatedAt: now };
}

export function setRough(attempt: ExamAttempt, questionId: string, text: string, now: number): ExamAttempt {
  if (!editable(attempt, now)) return attempt;
  const value = text.slice(0, MAX_ROUGH);
  if ((attempt.rough[questionId] ?? "") === value) return attempt;
  return { ...attempt, rough: { ...attempt.rough, [questionId]: value }, updatedAt: now };
}

/** Position and view are kept even after submission (they change nothing the student answered). */
export function moveTo(attempt: ExamAttempt, index: number, now: number): ExamAttempt {
  const target = Math.min(Math.max(0, index), attempt.questions.length - 1);
  return target === attempt.current ? attempt : { ...attempt, current: target, updatedAt: now };
}

export function setView(attempt: ExamAttempt, change: Partial<Pick<ExamAttempt, "layout" | "timerHidden">>, now: number): ExamAttempt {
  const layout = change.layout ?? attempt.layout;
  const timerHidden = change.timerHidden ?? attempt.timerHidden;
  return layout === attempt.layout && timerHidden === attempt.timerHidden ? attempt : { ...attempt, layout, timerHidden, updatedAt: now };
}

/* ---------- Submission and marking ---------- */

/**
 * Submits once: the answers freeze as they stand and the clock stops (at the limit for a timed
 * attempt). Submitting a submitted attempt changes nothing, so a second click or a timeout racing a
 * click cannot submit twice.
 */
export function submit(attempt: ExamAttempt, reason: "manual" | "time", now: number): ExamAttempt {
  if (attempt.status !== "in-progress") return attempt;
  const used = elapsedMs(attempt.timer, now);
  const accumulatedMs = attempt.timer.limitMs !== null ? Math.min(used, attempt.timer.limitMs) : used;
  const at = attempt.timer.limitMs !== null && reason === "time" && attempt.timer.runningSince !== null
    ? Math.min(now, attempt.timer.runningSince + attempt.timer.limitMs - attempt.timer.accumulatedMs)
    : now;
  return {
    ...attempt,
    status: "submitted",
    submittedAt: Math.max(attempt.createdAt, at),
    submitReason: reason,
    timer: { ...attempt.timer, accumulatedMs, runningSince: null, away: false },
    updatedAt: now,
  };
}

/** The key's marks, added once after submission. */
export function withAutoMarks(attempt: ExamAttempt, auto: Readonly<Record<string, AutoMark>>, now: number): ExamAttempt {
  if (attempt.status !== "submitted" || attempt.auto) return attempt;
  const clean: Record<string, AutoMark> = {};
  for (const question of attempt.questions) {
    const mark = auto[question.id];
    if (question.marking !== "auto" || !mark) continue;
    clean[question.id] = { ...mark, max: question.marks, score: Math.max(0, Math.min(mark.score, question.marks)) };
  }
  return { ...attempt, auto: clean, updatedAt: now };
}

/**
 * The student's own marks for one written question. The score is validated against the question's
 * real maximum (never above it, never negative); the submitted answer is untouched.
 */
export function withSelfMark(
  attempt: ExamAttempt,
  questionId: string,
  change: { readonly awarded: Readonly<Record<string, readonly string[]>>; readonly score: number | null },
  now: number,
): ExamAttempt {
  if (attempt.status !== "submitted") return attempt;
  const question = attempt.questions.find((q) => q.id === questionId);
  if (!question || question.marking !== "self") return attempt;
  const score = change.score === null || !Number.isFinite(change.score) ? null : Math.max(0, Math.min(Math.round(change.score), question.marks));
  return {
    ...attempt,
    self: { ...attempt.self, [questionId]: { awarded: change.awarded, score, max: question.marks, markedAt: score === null ? null : now } },
    updatedAt: now,
  };
}

export function markReviewed(attempt: ExamAttempt, questionId: string, now: number): ExamAttempt {
  if (attempt.status !== "submitted" || attempt.reviewed.includes(questionId)) return attempt;
  return { ...attempt, reviewed: [...attempt.reviewed, questionId], updatedAt: now };
}

/* ---------- Validation of stored attempts ---------- */

const isString = (value: unknown, max = 200): value is string => typeof value === "string" && value.length <= max;
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isStringList = (value: unknown, max = 200): value is string[] => Array.isArray(value) && value.length <= max && value.every((item) => isString(item));
const RESPONSES = new Set(["choice", "text", "long-text", "numeric", "drawing"]);
const KINDS = new Set(["mcq", "short", "structured", "calculation", "extended"]);

export function isQuestionRef(value: unknown): value is AssessmentQuestionRef {
  if (!isObject(value)) return false;
  return (
    isString(value.id) &&
    isString(value.version, 40) &&
    KINDS.has(value.kind as string) &&
    (value.marking === "auto" || value.marking === "self") &&
    isNumber(value.marks) &&
    value.marks >= 0 &&
    value.marks <= 100 &&
    isString(value.topicId) &&
    isString(value.subtopicId) &&
    (value.stimulusId === undefined || isString(value.stimulusId)) &&
    Array.isArray(value.parts) &&
    value.parts.length > 0 &&
    value.parts.length <= 12 &&
    value.parts.every((part) => isObject(part) && isString(part.id, 20) && RESPONSES.has(part.response as string) && isNumber(part.marks))
  );
}

function isTimer(value: unknown): value is TimerState {
  if (!isObject(value)) return false;
  return (
    (value.kind === "up" || value.kind === "down") &&
    (value.limitMs === null || isNumber(value.limitMs)) &&
    isNumber(value.accumulatedMs) &&
    (value.runningSince === null || isNumber(value.runningSince)) &&
    typeof value.away === "boolean" &&
    Array.isArray(value.warned) &&
    value.warned.every(isNumber)
  );
}

const isPartAnswer = (value: unknown): value is PartAnswer =>
  isObject(value) && (value.text === undefined || isString(value.text, MAX_ROUGH)) && (value.choice === undefined || isString(value.choice, 4));

function isAnswers(value: unknown): boolean {
  return isObject(value) && Object.keys(value).length <= 200 && Object.values(value).every((parts) => isObject(parts) && Object.values(parts).every(isPartAnswer));
}

function isAutoMark(value: unknown): value is AutoMark {
  return isObject(value) && isNumber(value.score) && isNumber(value.max) && (value.chosen === null || isString(value.chosen, 4)) && isString(value.correct, 4);
}

function isSelfMark(value: unknown): value is SelfMark {
  return (
    isObject(value) &&
    isObject(value.awarded) &&
    Object.values(value.awarded).every((ids) => isStringList(ids, 40)) &&
    (value.score === null || (isNumber(value.score) && isNumber(value.max) && value.score >= 0 && value.score <= value.max)) &&
    isNumber(value.max) &&
    (value.markedAt === null || isNumber(value.markedAt))
  );
}

/** Never trust stored data: anything malformed is dropped, never repaired into a different attempt. */
export function isExamAttempt(value: unknown): value is ExamAttempt {
  if (!isObject(value)) return false;
  const a = value;
  const assessment = a.assessment;
  return (
    a.v === 1 &&
    isString(a.id, 40) &&
    isString(a.owner, 60) &&
    isString(a.subjectKey, 120) &&
    isObject(assessment) &&
    isString(assessment.id, 200) &&
    isString(assessment.version, 40) &&
    (assessment.type === "mock" || assessment.type === "custom" || assessment.type === "retry") &&
    isString(assessment.title, 200) &&
    Array.isArray(a.questions) &&
    a.questions.length > 0 &&
    a.questions.length <= 120 &&
    a.questions.every(isQuestionRef) &&
    isNumber(a.totalMarks) &&
    (a.minutes === null || isNumber(a.minutes)) &&
    isNumber(a.createdAt) &&
    isNumber(a.updatedAt) &&
    (a.status === "in-progress" || a.status === "submitted") &&
    (a.submittedAt === null || isNumber(a.submittedAt)) &&
    (a.submitReason === null || a.submitReason === "manual" || a.submitReason === "time") &&
    isNumber(a.current) &&
    (a.layout === "paper" || a.layout === "single") &&
    typeof a.timerHidden === "boolean" &&
    isTimer(a.timer) &&
    isAnswers(a.answers) &&
    isStringList(a.inked, 400) &&
    isStringList(a.flags, 200) &&
    isObject(a.rough) &&
    Object.values(a.rough).every((text) => isString(text, MAX_ROUGH)) &&
    (a.auto === null || (isObject(a.auto) && Object.values(a.auto).every(isAutoMark))) &&
    isObject(a.self) &&
    Object.values(a.self).every(isSelfMark) &&
    isStringList(a.reviewed, 200) &&
    (a.retryOf === null ||
      (isObject(a.retryOf) && isString(a.retryOf.attemptId, 40) && ["lost", "unanswered", "question"].includes(a.retryOf.which as string))) &&
    (a.from === null || isSitePath(a.from))
  );
}

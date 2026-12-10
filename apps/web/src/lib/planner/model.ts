import { parseIsoDate, type IsoDate } from "@/lib/calendar-date";
import { createRecordStore, type Owned } from "@/lib/learning/records";

/*
 * The study plan (Phase 1B.9E), kept in this browser tab only (`pc_study_plan_v1`, sessionStorage),
 * one plan per owner, like every other prototype record. It stores only what the student chose and
 * what was scheduled: subjects, exam goals, weekly free time, tasks with their resource references,
 * and ticks the student made themselves. Whether a task was done according to the learning records
 * is worked out when the plan is shown (lib/planner/verify), never stored. A pass ending changes
 * nothing here: plans are kept, and Pro-only tasks say they need a pass.
 */

export const STUDY_PLAN_KEY = "pc_study_plan_v1";
/** The record's shape; a change bumps it and old records are ignored, never misread. */
export const PLAN_VERSION = 1;

export const MAX_GOALS = 12;
export const MAX_TASKS = 600;
export const MAX_UNAVAILABLE = 120;
export const TITLE_MAX = 120;
export const NOTE_MAX = 160;
/** A day's free time is chosen in steps of 15 minutes, up to 8 hours. */
export const DAY_MINUTES_MAX = 480;
export const SESSION_LENGTHS = [20, 30, 45, 60] as const;
export const TASK_MINUTES = [10, 15, 20, 25, 30, 45, 60, 75, 90, 120, 150, 180] as const;

export type TaskKind = "notes" | "video" | "mcq" | "questions" | "papers" | "flashcards" | "mistakes" | "test" | "mock" | "results" | "own";

export const TASK_KIND_LABELS: Readonly<Record<TaskKind, string>> = {
  notes: "Revision notes",
  video: "Topic video",
  mcq: "MCQ practice",
  questions: "Topical questions",
  papers: "Topical past papers",
  flashcards: "Flashcards",
  mistakes: "Retry mistakes",
  test: "Custom test",
  mock: "Mock exam",
  results: "Mark your answers",
  own: "Your own task",
};

/** What the student can add by hand (the rest come from the plan or name a specific attempt). */
export const MANUAL_KINDS: readonly TaskKind[] = ["notes", "video", "mcq", "questions", "papers", "flashcards", "mistakes", "test", "own"];

/** Why the plan chose a task (shown on the task; the rules are in docs). */
export type TaskReason = "marking" | "mistakes" | "needs-practice" | "developing" | "unstudied" | "insufficient" | "review" | "mock";

export const REASON_LABELS: Readonly<Record<TaskReason, string>> = {
  marking: "Answers waiting for your marking",
  mistakes: "Mistakes to work on",
  "needs-practice": "Needs practice",
  developing: "Developing",
  unstudied: "Not studied yet",
  insufficient: "Not enough practice yet",
  review: "Keep it fresh",
  mock: "Full mock before your exam",
};

export interface PlanTask {
  readonly id: string;
  /** The local calendar day it is planned for. */
  readonly day: IsoDate;
  readonly subjectKey: string;
  readonly topicId: string | null;
  readonly kind: TaskKind;
  /** The note, deck, video, mock or attempt id it points at, when it points at one. */
  readonly resourceId: string | null;
  readonly title: string;
  readonly minutes: number;
  /** "plan": suggested by the plan (replanning may move it); "manual": added or changed by the student. */
  readonly origin: "plan" | "manual";
  readonly reason: TaskReason | null;
  readonly addedAt: number;
  /** The student ticked it themselves (records may also show it done: see verify). */
  readonly doneAt: number | null;
}

export interface ExamGoal {
  readonly id: string;
  readonly subjectKey: string;
  /** "May/June 2027": the student's choice; never an official timetable. */
  readonly session: string;
  /** The exam day the student entered. Not their Pro pass's end date. */
  readonly examDate: IsoDate;
  /** When preparation starts. */
  readonly startDate: IsoDate;
  readonly note: string;
}

export interface Availability {
  /** Minutes free on each weekday, Monday first. 0 is a rest day. */
  readonly week: readonly number[];
  /** Preferred length of one study session. */
  readonly sessionMinutes: number;
  /** Days off (holidays, events): nothing is planned on them. */
  readonly unavailable: readonly IsoDate[];
}

export interface PlanSettings {
  readonly subjects: readonly string[];
  readonly goals: readonly ExamGoal[];
  readonly availability: Availability;
}

export interface StudyPlan extends Owned, PlanSettings {
  readonly version: typeof PLAN_VERSION;
  /** Bumped on every change: a stable reference for "which plan was this". */
  readonly revision: number;
  readonly createdAt: number;
  /** When tasks were last generated (null while the plan is being set up). */
  readonly generatedAt: number | null;
  /** The first and last day the last generation covered. */
  readonly span: { readonly from: IsoDate; readonly to: IsoDate } | null;
  /** Suggested tasks that did not fit the free time at the last generation, per subject. */
  readonly unplaced: readonly { readonly subjectKey: string; readonly count: number }[];
  readonly tasks: readonly PlanTask[];
}

export const DEFAULT_AVAILABILITY: Availability = { week: [60, 60, 60, 60, 60, 0, 0], sessionMinutes: 30, unavailable: [] };

/* ---------- Validation (records come from storage, so every field is checked) ---------- */

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const id = (value: unknown): value is string => typeof value === "string" && /^[\w:./#@~-]{1,160}$/.test(value);
const whole = (value: unknown, min: number, max: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const instant = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const KINDS = new Set<string>(Object.keys(TASK_KIND_LABELS));
const REASONS = new Set<string>(Object.keys(REASON_LABELS));

export function isTask(value: unknown): value is PlanTask {
  if (!isObject(value)) return false;
  return (
    id(value.id) &&
    parseIsoDate(value.day) !== null &&
    id(value.subjectKey) &&
    (value.topicId === null || id(value.topicId)) &&
    typeof value.kind === "string" &&
    KINDS.has(value.kind) &&
    (value.resourceId === null || id(value.resourceId)) &&
    text(value.title, TITLE_MAX) &&
    (value.title as string).trim().length > 0 &&
    whole(value.minutes, 5, DAY_MINUTES_MAX) &&
    (value.origin === "plan" || value.origin === "manual") &&
    (value.reason === null || (typeof value.reason === "string" && REASONS.has(value.reason))) &&
    instant(value.addedAt) &&
    (value.doneAt === null || instant(value.doneAt))
  );
}

export function isGoal(value: unknown): value is ExamGoal {
  if (!isObject(value)) return false;
  const exam = parseIsoDate(value.examDate);
  const start = parseIsoDate(value.startDate);
  return id(value.id) && id(value.subjectKey) && text(value.session, 60) && exam !== null && start !== null && start <= exam && text(value.note, NOTE_MAX);
}

export function isAvailability(value: unknown): value is Availability {
  if (!isObject(value)) return false;
  const { week, unavailable } = value;
  return (
    Array.isArray(week) &&
    week.length === 7 &&
    week.every((minutes) => whole(minutes, 0, DAY_MINUTES_MAX)) &&
    whole(value.sessionMinutes, 10, 120) &&
    Array.isArray(unavailable) &&
    unavailable.length <= MAX_UNAVAILABLE &&
    unavailable.every((day) => parseIsoDate(day) !== null)
  );
}

function isPlan(value: unknown): value is StudyPlan {
  if (!isObject(value)) return false;
  const span = value.span;
  return (
    value.version === PLAN_VERSION &&
    text(value.owner, 60) &&
    value.id === "plan" &&
    instant(value.updatedAt) &&
    whole(value.revision, 0, 1_000_000) &&
    instant(value.createdAt) &&
    (value.generatedAt === null || instant(value.generatedAt)) &&
    (span === null || (isObject(span) && parseIsoDate(span.from) !== null && parseIsoDate(span.to) !== null)) &&
    Array.isArray(value.subjects) &&
    value.subjects.length <= 40 &&
    value.subjects.every(id) &&
    Array.isArray(value.goals) &&
    value.goals.length <= MAX_GOALS &&
    value.goals.every(isGoal) &&
    isAvailability(value.availability) &&
    Array.isArray(value.unplaced) &&
    value.unplaced.every((entry) => isObject(entry) && id(entry.subjectKey) && whole(entry.count, 0, 10_000)) &&
    Array.isArray(value.tasks) &&
    value.tasks.length <= MAX_TASKS &&
    value.tasks.every(isTask)
  );
}

/** One record per owner (id "plan"); a few owners fit (guest, an account, the sample view). */
export const planRecords = createRecordStore<StudyPlan>(STUDY_PLAN_KEY, isPlan, 6);

let counter = 0;
/** A short id that is unique in this tab. */
/**
 * Whose plan to show: the student's own, or a separate one per sample progress scenario
 * ("owner~sample", "owner~early") so sample plans never mix with real ones or with each other.
 */
export function planOwner(owner: string, sample: string | null): string {
  return sample ? `${owner}~${sample}` : owner;
}

export function newId(prefix: string, now: number): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}${now.toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function emptyPlan(owner: string, settings: PlanSettings, now: number): StudyPlan {
  return {
    owner,
    id: "plan",
    version: PLAN_VERSION,
    revision: 0,
    createdAt: now,
    updatedAt: now,
    generatedAt: null,
    span: null,
    unplaced: [],
    tasks: [],
    ...settings,
  };
}

/** Saves a change to the owner's plan (null deletes it). */
export function savePlan(owner: string, change: (plan: StudyPlan | null) => StudyPlan | null, now: number = Date.now()): void {
  planRecords.update(owner, "plan", (current) => {
    const next = change(current);
    return next ? { ...next, owner, revision: (current?.revision ?? 0) + 1, updatedAt: now } : null;
  });
}

/** Tasks sorted for showing: by day, then the plan's order. */
export function byDay(tasks: readonly PlanTask[]): Map<string, PlanTask[]> {
  const days = new Map<string, PlanTask[]>();
  for (const task of tasks) days.set(task.day, [...(days.get(task.day) ?? []), task]);
  return days;
}

export function isRestDay(availability: Availability, weekday: number, day: string): boolean {
  return (availability.week[weekday] ?? 0) === 0 || availability.unavailable.includes(day as IsoDate);
}

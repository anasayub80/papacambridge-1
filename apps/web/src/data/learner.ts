import { routes } from "@/lib/routes";
import { getBoardBySlug, isBoardSlug, type BoardSlug } from "./boards";
import { getBoardTerms, getQualification, getSubject, type Qualification, type Subject } from "./curriculum";
import { SAMPLE_TODAY } from "./pro-sessions";

/*
 * Learner portal fixtures (Phase 1B.1). Everything here is synthetic and labelled "Sample" wherever
 * it shows: the sample student's subjects, the sample activity used to demonstrate "Continue
 * studying" and "Recent", and the sample purchases. Nothing describes a real student, real
 * progress or a real order. Kept light (no past-paper or course curricula) so the dashboard bundle
 * stays small; tests check every link below against the real fixtures.
 */

/* ---------- Subjects ---------- */

/** "caie/igcse/mathematics-0580": one subject in one board and qualification. */
export type SubjectKey = string;

export function subjectKey(board: BoardSlug, qualification: string, subject: string): SubjectKey {
  return `${board}/${qualification}/${subject}`;
}

export interface LearnerSubject {
  readonly key: SubjectKey;
  readonly board: BoardSlug;
  readonly boardCode: string;
  readonly qualification: Qualification;
  readonly subject: Subject;
}

/** A subject key resolved against the curriculum fixtures, or null for anything unknown. */
export function resolveSubject(key: string): LearnerSubject | null {
  const [board, qualification, slug, extra] = key.split("/");
  if (extra !== undefined || !isBoardSlug(board) || !qualification || !slug) return null;
  const qual = getQualification(board, qualification);
  const subject = qual ? getSubject(board, qualification, slug) : undefined;
  if (!qual || !subject) return null;
  return { key, board, boardCode: getBoardBySlug(board).code, qualification: qual, subject };
}

/** "Mathematics 0580" or just "Physics" where the board shows no code. */
export function subjectLabel(subject: Subject): string {
  return subject.code ? `${subject.name} ${subject.code}` : subject.name;
}

/** "CAIE · IGCSE": the board and qualification context of a subject or a study context. */
export function contextLabel(board: BoardSlug, qualification: string): string {
  const qual = getQualification(board, qualification);
  return [getBoardBySlug(board).code, qual?.name].filter(Boolean).join(" · ");
}

/** What the board calls its subject codes ("Syllabus code", "Specification code"), for labels. */
export function codeTerm(board: BoardSlug): string {
  return getBoardTerms(board).codeTerm ?? "Code";
}

export function learnerSubjectHref(key: SubjectKey): string {
  return `/learn/subjects/${key}`;
}

/* ---------- The sample student ---------- */

/** The synthetic returning student behind "Use the demo account" and student@example.com. */
export const SAMPLE_STUDENT_CONTEXT = { board: "caie" as BoardSlug, qualification: "igcse" };
export const SAMPLE_STUDENT_SUBJECTS: readonly SubjectKey[] = [
  "caie/igcse/mathematics-0580",
  "caie/igcse/physics-0625",
  "caie/igcse/biology-0610",
];

/** The prototype's fixed "today" (shared with the Pro access samples), never the device clock. */
export const LEARNER_TODAY = SAMPLE_TODAY;

/* ---------- Sample activity ---------- */

export type ActivityKind = "paper" | "note" | "mcq" | "lesson" | "topical" | "pack";

export const ACTIVITY_LABELS: Readonly<Record<ActivityKind, string>> = {
  paper: "Past paper",
  note: "Revision notes",
  mcq: "MCQ practice",
  lesson: "Course lesson",
  topical: "Topical questions",
  pack: "Study pack",
};

export interface ActivityItem {
  readonly id: string;
  readonly kind: ActivityKind;
  readonly title: string;
  readonly subjectKey: SubjectKey;
  /** Where the student stopped, e.g. "Page 6 of 20". Sample data. */
  readonly detail: string;
  /** Share done, 0–1, or null when there is no meaningful measure. Sample data. */
  readonly progress: number | null;
  /** The existing page this resumes, or null when the feature is not built yet. */
  readonly href: string | null;
  /** For a feature that is not built: the phase it is planned for and where to go instead. */
  readonly planned?: { readonly phase: string; readonly fallbackLabel: string; readonly fallbackHref: string };
  /** Sample date of the last visit (ISO day). */
  readonly when: string;
}

/** Four resumable sessions, one of each kind the brief asks to demonstrate. */
export const SAMPLE_CONTINUE: readonly ActivityItem[] = [
  {
    id: "resume-paper",
    kind: "paper",
    title: "Paper 4 (Extended), May/June 2025",
    subjectKey: "caie/igcse/mathematics-0580",
    detail: "Page 6 of 20 · question paper",
    progress: 0.3,
    href: routes.paper("caie", "igcse", "mathematics-0580", "2025-mj-42"),
    when: "2026-12-07",
  },
  {
    id: "resume-note",
    kind: "note",
    title: "Thermal physics",
    subjectKey: "caie/igcse/physics-0625",
    detail: "2 of 3 subtopics read",
    progress: 0.67,
    href: routes.note("caie", "igcse", "physics-0625", "thermal-physics"),
    when: "2026-12-06",
  },
  {
    id: "resume-mcq",
    kind: "mcq",
    title: "Paper 2 (Multiple Choice, Extended), May/June 2025",
    subjectKey: "caie/igcse/biology-0610",
    detail: "18 of 40 questions answered",
    progress: 0.45,
    href: null,
    planned: {
      phase: "1B.3",
      fallbackLabel: "Open the paper in the reader",
      fallbackHref: routes.paper("caie", "igcse", "biology-0610", "2025-mj-22"),
    },
    when: "2026-12-05",
  },
  {
    id: "resume-lesson",
    kind: "lesson",
    title: "Mathematics 0580 — Past-Paper Solving",
    subjectKey: "caie/igcse/mathematics-0580",
    detail: "Lesson 3 · resume at 4:12",
    progress: 0.25,
    href: routes.coursePlayer("caie-igcse-mathematics-0580-past-paper-solving", "l3"),
    when: "2026-12-04",
  },
];

/** Recently opened resources (sample): the resumable ones plus pages that have no "progress". */
export const SAMPLE_RECENT: readonly ActivityItem[] = [
  ...SAMPLE_CONTINUE,
  {
    id: "recent-topical",
    kind: "topical",
    title: "Electricity: topical questions",
    subjectKey: "caie/igcse/physics-0625",
    detail: "Opened from the topic list",
    progress: null,
    href: routes.topic("caie", "igcse", "physics-0625", "electricity"),
    when: "2026-12-03",
  },
  {
    id: "recent-pack",
    kind: "pack",
    title: "Physics 0625 Topical Past Papers",
    subjectKey: "caie/igcse/physics-0625",
    detail: "Study pack page",
    progress: null,
    href: routes.product("caie-igcse-physics-0625-topical-papers"),
    when: "2026-12-02",
  },
];

/** Sample "how far through" per subject. Totals match the sample topic lists (tested). */
export const SAMPLE_SUBJECT_PROGRESS: Readonly<Record<SubjectKey, { readonly done: number; readonly total: number; readonly last: string }>> = {
  "caie/igcse/mathematics-0580": { done: 4, total: 10, last: "2026-12-07" },
  "caie/igcse/physics-0625": { done: 3, total: 9, last: "2026-12-06" },
  "caie/igcse/biology-0610": { done: 1, total: 10, last: "2026-12-05" },
};

/** How far into the next topic the sample student is (the topic after the finished ones). */
const SAMPLE_TOPIC_PARTIAL: Readonly<Record<SubjectKey, number>> = {
  "caie/igcse/mathematics-0580": 0.5,
  "caie/igcse/physics-0625": 0.67,
  "caie/igcse/biology-0610": 0.25,
};

/**
 * Sample progress through one topic (0–1), by its position in the syllabus: the first `done`
 * topics are finished and the next is part-way (Thermal physics is the "2 of 3 subtopics read"
 * above). Null for any subject the sample student doesn't study: there is no real progress.
 */
export function sampleTopicProgress(key: SubjectKey, order: number): number | null {
  const subject = SAMPLE_SUBJECT_PROGRESS[key];
  if (!subject) return null;
  if (order <= subject.done) return 1;
  if (order === subject.done + 1) return SAMPLE_TOPIC_PARTIAL[key] ?? 0;
  return 0;
}

/** Subtopics finished in a topic with that progress (the first ones, in order). */
export function sampleSubtopicsDone(progress: number | null, count: number): number {
  return progress === null ? 0 : Math.round(progress * count);
}

/* ---------- Sample purchases ---------- */

export interface OwnedItem {
  readonly id: string;
  readonly kind: "product" | "course";
  readonly title: string;
  readonly subjectKey: SubjectKey;
  readonly category: string;
  readonly href: string;
  /** What the student opens it with today. */
  readonly openLabel: string;
  readonly openHref: string;
  /** How long it lasts: separate from Pro, and not decided. */
  readonly access: string;
}

/**
 * Bought separately (sample). Pro does not include these and its end does not remove them: they
 * stay under their own terms, which are not decided (PRODUCT §4).
 */
export const SAMPLE_OWNED: readonly OwnedItem[] = [
  {
    id: "owned-pack",
    kind: "product",
    title: "Physics 0625 Topical Past Papers",
    subjectKey: "caie/igcse/physics-0625",
    category: "Study pack",
    href: routes.product("caie-igcse-physics-0625-topical-papers"),
    openLabel: "Open topics",
    openHref: routes.topical("caie", "igcse", "physics-0625"),
    access: "Access terms not decided",
  },
  {
    id: "owned-course",
    kind: "course",
    title: "Mathematics 0580 — Past-Paper Solving",
    subjectKey: "caie/igcse/mathematics-0580",
    category: "Past Paper Course",
    href: routes.course("caie-igcse-mathematics-0580-past-paper-solving"),
    openLabel: "Continue course",
    openHref: routes.coursePlayer("caie-igcse-mathematics-0580-past-paper-solving", "l3"),
    access: "Course access length not decided",
  },
];

/* ---------- Dates ---------- */

const DAY_MS = 86_400_000;

/** "Today", "Yesterday", "3 days ago" against the fixed sample today. */
export function relativeDay(iso: string, today = LEARNER_TODAY): string {
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / DAY_MS);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

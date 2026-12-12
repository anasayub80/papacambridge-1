import type { QuestionKind } from "@/data/learning/model";
import type { CourseProgress } from "@/components/course-player/progress-store";
import type { ExamAttempt } from "@/lib/assessment/attempt";
import { attemptHref } from "@/lib/assessment/links";
import { progressEvidence, resultRecords } from "@/lib/assessment/results";
import type { StoredTest } from "@/lib/assessment/test-store";
import { attempted, type DeckRecord, type NoteRecord, type PracticeSession } from "@/lib/learning/records";
import type { McqAttempt } from "@/lib/mcq/attempt";
import { partState, type PaperAttempt } from "@/lib/papers/attempt";
import { routes } from "@/lib/routes";
import { resultsHref } from "@/lib/mcq/links";
import type { VideoRecord } from "@/lib/video/progress";
import { mcqSubtopic, syllabusOf, type ProgressCatalog } from "./catalog";

/*
 * Learning evidence (Phase 1B.9A): one compact answer list and one activity list, derived from the
 * records the student already has (MCQ attempts, topical question sets, mock exam and custom test
 * attempts, note reading, flashcard rounds, video progress and course lessons). Nothing here is
 * stored: change a record and the evidence changes with it, so My Progress, the subject pages, Home
 * and the planner can never disagree with the records or with each other.
 *
 * Measurement rules (reversible prototype defaults, PRODUCT §4; the owner has not decided them):
 * - Only submitted MCQ attempts and submitted mocks and tests count; topical answers count once
 *   marked. Marks come from the multiple-choice key ("mcq-key") or the student's own marking against
 *   the mark scheme ("self"). AI estimates never count (`progressEvidence` → `countsTowardProgress`).
 * - Answers awaiting self-marking (or the key) are "pending": never counted, never wrong.
 * - Unanswered questions are "unanswered": neither right nor wrong, and never a mistake. (An
 *   attempt's own score still counts them as 0, as before; topic performance leaves them out.)
 * - A Flash Reveal keeps its existing score of 0 and is flagged `revealed`, so it is never shown as
 *   recall and never as an independent wrong answer.
 * - Every answer keeps its owner, subject, syllabus version, topic, subtopic, question, content
 *   version and attempt, so repeats stay visible and versions are never merged by name.
 */

export type MarkingSource = "mcq-key" | "self";
export type EvidenceOrigin = "mcq-practice" | "mcq-exam" | "topical" | "mock" | "custom" | "retry" | "paper";
export type AnswerState = "marked" | "pending" | "unanswered";

export const ORIGIN_LABELS: Readonly<Record<EvidenceOrigin, string>> = {
  "mcq-practice": "MCQ practice",
  "mcq-exam": "MCQ exam",
  topical: "Topical questions",
  mock: "Mock exam",
  custom: "Custom test",
  retry: "Practice retry",
  paper: "Past paper",
};

export const SOURCE_LABELS: Readonly<Record<MarkingSource, string>> = {
  "mcq-key": "Marked by the answer key",
  self: "Marked by you",
};

export interface AnswerRecord {
  readonly owner: string;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly topicId: string;
  readonly subtopicId: string | null;
  readonly questionId: string;
  readonly contentVersion: string;
  readonly kind: QuestionKind;
  /** The attempt (or topical try) this answer belongs to. */
  readonly attemptId: string;
  readonly origin: EvidenceOrigin;
  /** When it was submitted or marked (ms). */
  readonly at: number;
  readonly state: AnswerState;
  readonly source: MarkingSource | null;
  /** Null unless marked. */
  readonly marks: number | null;
  readonly max: number;
  /** A multiple-choice answer shown with Flash Reveal (scored 0 by the existing rule). */
  readonly revealed: boolean;
  /** Where to review the answer (the attempt's review, at the question where it can), if anywhere. */
  readonly href: string | null;
}

const known = (catalog: ProgressCatalog, subjectKey: string) => syllabusOf(catalog, subjectKey)?.id ?? "unknown";

/* ---------- Multiple-choice attempts (1B.3) ---------- */

export function mcqAnswers(attempts: readonly McqAttempt[], catalog: ProgressCatalog): AnswerRecord[] {
  const out: AnswerRecord[] = [];
  for (const attempt of attempts) {
    if (attempt.status !== "submitted" || !attempt.result) continue;
    const at = attempt.submittedAt ?? attempt.updatedAt;
    const syllabusVersion = known(catalog, attempt.subjectKey);
    const href = resultsHref(attempt);
    for (const questionId of attempt.questionIds) {
      const outcome = attempt.result.perQuestion[questionId];
      if (!outcome) continue;
      const unanswered = outcome.outcome === "unanswered";
      out.push({
        owner: attempt.owner,
        subjectKey: attempt.subjectKey,
        syllabusVersion,
        topicId: outcome.topicId,
        subtopicId: mcqSubtopic(catalog, attempt.subjectKey, questionId),
        questionId,
        contentVersion: attempt.contentVersion,
        kind: "mcq",
        attemptId: attempt.id,
        origin: attempt.mode === "exam" ? "mcq-exam" : "mcq-practice",
        at,
        state: unanswered ? "unanswered" : "marked",
        source: unanswered ? null : "mcq-key",
        marks: unanswered ? null : outcome.marks,
        max: outcome.max,
        revealed: outcome.outcome === "revealed",
        href,
      });
    }
  }
  return out;
}

/* ---------- Topical question sets (1B.4) ---------- */

export function topicalAnswers(sessions: readonly PracticeSession[], catalog: ProgressCatalog): AnswerRecord[] {
  const out: AnswerRecord[] = [];
  for (const session of sessions) {
    const syllabusVersion = known(catalog, session.subjectKey);
    for (const [questionId, attempt] of Object.entries(session.attempts)) {
      const written = catalog.written[questionId];
      const mcq = !written && questionId.includes("#");
      if (!written && !mcq) continue;
      const base = {
        owner: session.owner,
        subjectKey: session.subjectKey,
        syllabusVersion,
        topicId: session.topicId,
        subtopicId: written ? written.subtopicId : mcqSubtopic(catalog, session.subjectKey, questionId),
        questionId,
        contentVersion: session.version,
        kind: written ? written.kind : ("mcq" as const),
        origin: "topical" as const,
        max: attempt.max,
        revealed: false,
        href: session.href,
      };
      const source: MarkingSource = written ? "self" : "mcq-key";
      // "Try again" keeps each earlier score: every try is its own answer.
      attempt.history.forEach((entry, index) => {
        out.push({ ...base, attemptId: `${session.id}#${index}`, at: entry.at, state: "marked", source, marks: Math.min(entry.score, attempt.max) });
      });
      const id = `${session.id}#${attempt.history.length}`;
      if (attempt.score !== null) {
        out.push({ ...base, attemptId: id, at: attempt.updatedAt, state: "marked", source, marks: Math.min(attempt.score, attempt.max) });
      } else if (attempted(attempt)) {
        out.push({ ...base, attemptId: id, at: attempt.updatedAt, state: "pending", source: null, marks: null });
      } else if (attempt.skipped && session.status === "finished") {
        out.push({ ...base, attemptId: id, at: attempt.updatedAt, state: "unanswered", source: null, marks: null });
      }
    }
  }
  return out;
}

/* ---------- Mock exams, custom tests and retries (1B.8) ---------- */

export function examAnswers(attempts: readonly ExamAttempt[], tests: readonly StoredTest[], catalog: ProgressCatalog, now: number): AnswerRecord[] {
  const out: AnswerRecord[] = [];
  for (const attempt of attempts) {
    if (attempt.status !== "submitted") continue;
    const stored = tests.find((test) => test.definition.id === attempt.assessment.id)?.definition.syllabusVersion;
    const records = resultRecords(attempt, stored ?? known(catalog, attempt.subjectKey), now);
    const counted = new Set(progressEvidence(records));
    const kinds = new Map(attempt.questions.map((question) => [question.id, question.kind] as const));
    const positions = new Map(attempt.questions.map((question, index) => [question.id, index + 1] as const));
    for (const record of records) {
      const source = record.source === "mcq-key" || record.source === "self" ? record.source : null;
      const state: AnswerState = record.completion === "unanswered" ? "unanswered" : counted.has(record) && source ? "marked" : "pending";
      out.push({
        owner: attempt.owner,
        subjectKey: record.subjectKey,
        syllabusVersion: record.syllabusVersion,
        topicId: record.topicId,
        subtopicId: record.subtopicId,
        questionId: record.questionId,
        contentVersion: record.contentVersion,
        kind: kinds.get(record.questionId) ?? "short",
        attemptId: record.attemptId,
        origin: record.assessmentType,
        at: record.at,
        state,
        source: state === "marked" ? source : null,
        marks: state === "marked" ? record.marksAwarded : null,
        max: record.maxMarks,
        revealed: false,
        // The review opens at this question; it offers the mark scheme, the assistant and a retry.
        href: attemptHref(attempt, { q: positions.get(record.questionId) ?? null }),
      });
    }
  }
  return out;
}

/* ---------- Interactive past papers (option B prototype) ---------- */

/** "caie/igcse/mathematics-0580/2025-mj-42" + "1a" → "paper:caie/igcse/mathematics-0580/2025-mj-42#1a". */
export const paperQuestionId = (paperId: string, partId: string) => `paper:${paperId}#${partId}`;

function answerHref(attempt: PaperAttempt, part: string | null): string | null {
  const [board, qualification, subject] = attempt.subjectKey.split("/");
  if (!board || !qualification || !subject) return null;
  return routes.paperAnswer(board as Parameters<typeof routes.paperAnswer>[0], qualification, subject, attempt.paper.item, { attempt: attempt.id, part });
}

/**
 * One answer per part, as mocks give one per question, because a paper's parts can test different
 * topics. A part counts once the student saves their marks for it (open or finished attempt, as
 * topical answers do). Checked parts awaiting marks are pending; so are answered parts of a finished
 * attempt that were never checked. Unanswered parts count only once the attempt is finished.
 */
export function paperAnswers(attempts: readonly PaperAttempt[]): AnswerRecord[] {
  const out: AnswerRecord[] = [];
  for (const attempt of attempts) {
    const finished = attempt.status === "finished";
    for (const part of attempt.parts) {
      const state = partState(attempt, part);
      const mark = attempt.marks[part.id];
      const base = {
        owner: attempt.owner,
        subjectKey: attempt.subjectKey,
        syllabusVersion: attempt.paper.syllabusVersion,
        topicId: part.topicId,
        subtopicId: part.subtopicId,
        questionId: paperQuestionId(attempt.paper.id, part.id),
        contentVersion: attempt.paper.version,
        kind: part.kind,
        attemptId: attempt.id,
        origin: "paper" as const,
        max: part.marks,
        revealed: false,
        href: answerHref(attempt, part.id),
      };
      if (state === "marked" && mark?.score != null) {
        out.push({ ...base, at: mark.markedAt ?? attempt.updatedAt, state: "marked", source: "self", marks: Math.min(mark.score, part.marks) });
      } else if (state === "checked" || (finished && state === "answered")) {
        out.push({ ...base, at: attempt.finishedAt ?? attempt.updatedAt, state: "pending", source: null, marks: null });
      } else if (finished && state === "unanswered") {
        out.push({ ...base, at: attempt.finishedAt ?? attempt.updatedAt, state: "unanswered", source: null, marks: null });
      }
    }
  }
  return out;
}

/* ---------- Learning activity (not assessed) ---------- */

export type ActivityKind = "note" | "flashcards" | "video" | "lesson";

export interface ActivityRecord {
  readonly kind: ActivityKind;
  readonly subjectKey: string;
  readonly topicId: string | null;
  /** The note, deck, video or course id. */
  readonly ref: string;
  readonly title: string;
  readonly at: number;
  /** Note complete, a finished round, a watched video, or a finished course. */
  readonly complete: boolean;
  /** Sections read, cards rated, chapters watched or lessons finished, of `total`. */
  readonly done: number;
  readonly total: number;
  /** Flashcards only: the student's own Know it and Still learning ratings (self-reported). */
  readonly know?: number;
  readonly learning?: number;
  /** Flashcards only: when the latest round finished. */
  readonly roundAt?: number | null;
  readonly href: string | null;
}

export function noteActivity(records: readonly NoteRecord[]): ActivityRecord[] {
  return records.map((record) => ({
    kind: "note",
    subjectKey: record.subjectKey,
    topicId: record.topicId,
    ref: record.id,
    title: record.title,
    at: record.updatedAt,
    complete: record.complete,
    done: record.read.length,
    total: record.sections,
    href: record.href,
  }));
}

export function deckActivity(records: readonly DeckRecord[]): ActivityRecord[] {
  return records.map((record) => {
    const ratings = Object.values(record.ratings);
    return {
      kind: "flashcards",
      subjectKey: record.subjectKey,
      topicId: record.topicId,
      ref: record.id,
      title: record.title,
      at: record.updatedAt,
      complete: Boolean(record.run?.finishedAt),
      done: ratings.length,
      total: record.total,
      know: ratings.filter((rating) => rating === "know").length,
      learning: ratings.filter((rating) => rating === "learning").length,
      roundAt: record.run?.finishedAt ?? null,
      href: record.href,
    };
  });
}

export function videoActivity(records: readonly VideoRecord[], catalog: ProgressCatalog): ActivityRecord[] {
  return records.map((record) => ({
    kind: "video",
    subjectKey: record.subjectKey,
    topicId: catalog.videos[record.id]?.topicId ?? null,
    ref: record.id,
    title: record.title,
    at: record.updatedAt,
    complete: record.complete,
    done: record.chapters.length,
    total: 0,
    href: record.href,
  }));
}

/** Course lessons finished, per course of the given subjects (from the lesson player's progress). */
export function lessonActivity(subjectKeys: readonly string[], catalog: ProgressCatalog, progressOf: (slug: string) => CourseProgress | null): ActivityRecord[] {
  const out: ActivityRecord[] = [];
  for (const key of subjectKeys) {
    for (const course of catalog.subjects[key]?.courses ?? []) {
      const progress = progressOf(course.slug);
      if (!progress || (!progress.completed.length && !progress.last)) continue;
      const done = Math.min(progress.completed.length, course.lessons);
      out.push({
        kind: "lesson",
        subjectKey: key,
        topicId: null,
        ref: course.slug,
        title: course.title,
        at: progress.updatedAt ?? 0,
        complete: course.lessons > 0 && done >= course.lessons,
        done,
        total: course.lessons,
        href: null,
      });
    }
  }
  return out;
}

/* ---------- Everything for one owner ---------- */

export interface EvidenceInput {
  readonly owner: string;
  readonly mcq: readonly McqAttempt[];
  readonly topical: readonly PracticeSession[];
  readonly exams: readonly ExamAttempt[];
  readonly tests: readonly StoredTest[];
  /** Interactive past paper attempts (device storage). */
  readonly papers?: readonly PaperAttempt[];
  readonly notes: readonly NoteRecord[];
  readonly decks: readonly DeckRecord[];
  readonly videos: readonly VideoRecord[];
  /** Lesson progress per course slug. */
  readonly lessons: (slug: string) => CourseProgress | null;
  readonly lessonSubjects: readonly string[];
}

export interface Evidence {
  readonly answers: readonly AnswerRecord[];
  readonly activity: readonly ActivityRecord[];
  /** Submitted MCQ and exam attempts, for "completed assessments" and the over-time chart. */
  readonly sittings: readonly Sitting[];
}

/** One submitted assessment (an MCQ attempt, mock, custom test or retry) and how it was marked. */
export interface Sitting {
  readonly id: string;
  readonly subjectKey: string;
  readonly origin: EvidenceOrigin;
  readonly title: string;
  readonly at: number;
  /** Full MCQ paper attempts and mocks are papers; topic sets, mistakes sets and tests are not. */
  readonly paper: boolean;
  /** The mock or test definition sat (exam attempts), for the planner's completion check. */
  readonly ref: string | null;
  readonly href: string | null;
}

/**
 * The owner's evidence. Every record must already belong to `owner` (the stores' hooks filter by
 * owner); anything else is dropped here as well, so one account never sees another's.
 */
export function collectEvidence(input: EvidenceInput, catalog: ProgressCatalog, now: number): Evidence {
  const mine = <T extends { owner: string }>(list: readonly T[]) => list.filter((item) => item.owner === input.owner);
  const mcq = mine(input.mcq);
  const exams = mine(input.exams);
  const papers = mine(input.papers ?? []);
  const answers = [
    ...mcqAnswers(mcq, catalog),
    ...topicalAnswers(mine(input.topical), catalog),
    ...examAnswers(exams, mine(input.tests), catalog, now),
    ...paperAnswers(papers),
  ].sort((a, b) => a.at - b.at);
  const activity = [
    ...noteActivity(mine(input.notes)),
    ...deckActivity(mine(input.decks)),
    ...videoActivity(mine(input.videos), catalog),
    ...lessonActivity(input.lessonSubjects, catalog, input.lessons),
  ];
  const sittings: Sitting[] = [
    ...mcq
      .filter((a) => a.status === "submitted" && a.result)
      .map((a) => ({
        id: a.id,
        subjectKey: a.subjectKey,
        origin: (a.mode === "exam" ? "mcq-exam" : "mcq-practice") as EvidenceOrigin,
        title: a.title,
        at: a.submittedAt ?? a.updatedAt,
        paper: a.source.kind === "paper",
        ref: null,
        href: resultsHref(a),
      })),
    ...exams
      .filter((a) => a.status === "submitted")
      .map((a) => ({
        id: a.id,
        subjectKey: a.subjectKey,
        origin: a.assessment.type as EvidenceOrigin,
        title: a.assessment.title,
        at: a.submittedAt ?? a.updatedAt,
        paper: a.assessment.type === "mock",
        ref: a.assessment.id,
        href: attemptHref(a),
      })),
    ...papers
      .filter((a) => a.status === "finished")
      .map((a) => ({
        id: a.id,
        subjectKey: a.subjectKey,
        origin: "paper" as EvidenceOrigin,
        title: a.paper.title,
        at: a.finishedAt ?? a.updatedAt,
        paper: true,
        ref: a.paper.id,
        href: answerHref(a, null),
      })),
  ].sort((a, b) => b.at - a.at);
  return { answers, activity, sittings };
}

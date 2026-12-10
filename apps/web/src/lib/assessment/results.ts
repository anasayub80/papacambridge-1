import type { AssessmentType } from "@/data/assessment/model";
import type { QuestionScheme } from "@/data/learning/model";
import { countsTowardProgress, type MarkingSource } from "@/lib/assistant/marking/feedback";
import { questionProgress, timeUsedMs, type AutoMark, type ExamAttempt, type QuestionProgress } from "./attempt";

/*
 * The marking and results boundary for assessments (Phase 1B.8C). It does not mark anything itself:
 * multiple-choice questions use the existing key (the 1B.3 marking adapter, through the 1B.4
 * scheme loader) and written questions use the student's own marks from the 1B.4 mark panel. This
 * module only combines them, keeping each source apart:
 *
 * - "mcq-key": a multiple-choice key's marks (an unanswered question scores nothing by the key).
 * - "self": the student's own marks against the mark scheme.
 * - AI estimates (sample feedback) are never part of a result; the review shows them beside it.
 *
 * A written question that was answered but not yet self-marked is "awaiting self-marking": it is
 * never counted as wrong, and the result says it is provisional until every such question is
 * marked. An unanswered written question scores nothing and needs no marking.
 */

export type RowState = "correct" | "incorrect" | "unanswered" | "awaiting" | "self-marked" | "awaiting-key";

export interface ResultRow {
  readonly id: string;
  readonly index: number;
  readonly kind: ExamAttempt["questions"][number]["kind"];
  readonly marking: "auto" | "self";
  readonly topicId: string;
  readonly subtopicId: string;
  readonly max: number;
  /** Null while it awaits the key or the student's marking. */
  readonly score: number | null;
  readonly state: RowState;
  readonly source: MarkingSource | null;
  readonly progress: QuestionProgress;
  readonly flagged: boolean;
  /** Marks not earned, once known. */
  readonly lost: number | null;
  readonly chosen: string | null;
  readonly correct: string | null;
}

export interface TopicResult {
  readonly topicId: string;
  /** Marks earned and available among the questions whose marks are known. */
  readonly earned: number;
  readonly available: number;
  /** Marks still awaiting self-marking. */
  readonly pending: number;
  readonly questions: number;
  /** Questions with any answer. */
  readonly attempted: number;
  readonly sources: readonly MarkingSource[];
}

export interface AttemptSummary {
  readonly max: number;
  /** Every mark known so far (key and own marks). */
  readonly awarded: number;
  readonly auto: { readonly score: number; readonly max: number; readonly correct: number; readonly incorrect: number; readonly unanswered: number; readonly questions: number };
  readonly self: { readonly score: number; readonly max: number; readonly marked: number; readonly questions: number };
  readonly pending: { readonly marks: number; readonly questions: number };
  readonly awaitingKey: number;
  readonly unanswered: { readonly questions: number; readonly marks: number };
  readonly answered: number;
  readonly partial: number;
  /** Every question's marks are known. */
  readonly complete: boolean;
  readonly timeMs: number;
  readonly rows: readonly ResultRow[];
  readonly topics: readonly TopicResult[];
}

/** The key's marks for an attempt's multiple-choice questions, from the loaded schemes. */
export function autoMarksFrom(attempt: ExamAttempt, schemes: ReadonlyMap<string, QuestionScheme>): Record<string, AutoMark> | null {
  const out: Record<string, AutoMark> = {};
  for (const question of attempt.questions) {
    if (question.marking !== "auto") continue;
    const correct = schemes.get(question.id)?.parts.find((part) => part.partId === "q")?.correct;
    if (!correct) return null;
    const chosen = attempt.answers[question.id]?.q?.choice ?? null;
    out[question.id] = { score: chosen === correct ? question.marks : 0, max: question.marks, chosen, correct };
  }
  return out;
}

export function summarise(attempt: ExamAttempt, now: number): AttemptSummary {
  const rows: ResultRow[] = attempt.questions.map((question, index) => {
    const progress = questionProgress(attempt, question);
    const flagged = attempt.flags.includes(question.id);
    const base = { id: question.id, index, kind: question.kind, marking: question.marking, topicId: question.topicId, subtopicId: question.subtopicId, max: question.marks, progress, flagged };
    if (question.marking === "auto") {
      const mark = attempt.auto?.[question.id];
      if (!mark) return { ...base, score: null, state: "awaiting-key" as const, source: null, lost: null, chosen: attempt.answers[question.id]?.q?.choice ?? null, correct: null };
      const state: RowState = mark.chosen === null ? "unanswered" : mark.score > 0 ? "correct" : "incorrect";
      return { ...base, score: mark.score, state, source: "mcq-key" as const, lost: question.marks - mark.score, chosen: mark.chosen, correct: mark.correct };
    }
    if (progress === "unanswered") return { ...base, score: 0, state: "unanswered" as const, source: null, lost: question.marks, chosen: null, correct: null };
    const self = attempt.self[question.id];
    if (self && self.score !== null) {
      const score = Math.min(self.score, question.marks);
      return { ...base, score, state: "self-marked" as const, source: "self" as const, lost: question.marks - score, chosen: null, correct: null };
    }
    return { ...base, score: null, state: "awaiting" as const, source: null, lost: null, chosen: null, correct: null };
  });

  const autoRows = rows.filter((row) => row.marking === "auto");
  const selfRows = rows.filter((row) => row.marking === "self");
  const known = rows.filter((row) => row.score !== null);
  const topicMap = new Map<string, { earned: number; available: number; pending: number; questions: number; attempted: number; sources: Set<MarkingSource> }>();
  for (const row of rows) {
    const topic = topicMap.get(row.topicId) ?? { earned: 0, available: 0, pending: 0, questions: 0, attempted: 0, sources: new Set<MarkingSource>() };
    topic.questions += 1;
    if (row.progress !== "unanswered") topic.attempted += 1;
    if (row.score !== null) {
      topic.earned += row.score;
      topic.available += row.max;
    } else topic.pending += row.max;
    if (row.source) topic.sources.add(row.source);
    topicMap.set(row.topicId, topic);
  }

  return {
    max: attempt.totalMarks,
    awarded: known.reduce((sum, row) => sum + (row.score ?? 0), 0),
    auto: {
      score: autoRows.reduce((sum, row) => sum + (row.score ?? 0), 0),
      max: autoRows.reduce((sum, row) => sum + row.max, 0),
      correct: autoRows.filter((row) => row.state === "correct").length,
      incorrect: autoRows.filter((row) => row.state === "incorrect").length,
      unanswered: autoRows.filter((row) => row.state === "unanswered").length,
      questions: autoRows.length,
    },
    self: {
      score: selfRows.filter((row) => row.state === "self-marked").reduce((sum, row) => sum + (row.score ?? 0), 0),
      max: selfRows.filter((row) => row.state === "self-marked").reduce((sum, row) => sum + row.max, 0),
      marked: selfRows.filter((row) => row.state === "self-marked").length,
      questions: selfRows.length,
    },
    pending: {
      marks: rows.filter((row) => row.state === "awaiting").reduce((sum, row) => sum + row.max, 0),
      questions: rows.filter((row) => row.state === "awaiting").length,
    },
    awaitingKey: rows.filter((row) => row.state === "awaiting-key").length,
    unanswered: {
      questions: rows.filter((row) => row.progress === "unanswered").length,
      marks: rows.filter((row) => row.progress === "unanswered").reduce((sum, row) => sum + row.max, 0),
    },
    answered: rows.filter((row) => row.progress === "answered").length,
    partial: rows.filter((row) => row.progress === "partial").length,
    complete: rows.every((row) => row.score !== null),
    timeMs: timeUsedMs(attempt, now),
    rows,
    topics: [...topicMap.entries()].map(([topicId, topic]) => ({ topicId, ...topic, sources: [...topic.sources] })),
  };
}

/** "12 marks awarded so far; 18 marks awaiting self-marking." */
export function provisionalText(summary: Pick<AttemptSummary, "awarded" | "pending" | "awaitingKey">): string {
  const marks = (n: number) => `${n} mark${n === 1 ? "" : "s"}`;
  const parts = [`${marks(summary.awarded)} awarded so far`];
  if (summary.pending.marks) parts.push(`${marks(summary.pending.marks)} awaiting self-marking`);
  if (summary.awaitingKey) parts.push(`${summary.awaitingKey} multiple-choice question${summary.awaitingKey === 1 ? "" : "s"} still to mark by the key`);
  return `${parts.join("; ")}.`;
}

/* ---------- Review filters ---------- */

export type ReviewFilter = "all" | "incorrect" | "unanswered" | "partial" | "flagged" | "lost" | "awaiting";

export const REVIEW_FILTERS: readonly { readonly id: ReviewFilter; readonly label: string }[] = [
  { id: "all", label: "All questions" },
  { id: "incorrect", label: "Incorrect" },
  { id: "unanswered", label: "Unanswered" },
  { id: "partial", label: "Partly answered" },
  { id: "flagged", label: "Flagged" },
  { id: "lost", label: "Lost marks" },
  { id: "awaiting", label: "Awaiting self-marking" },
];

/**
 * "Lost marks", the one meaning used everywhere (the results' jump link, the review filter, "Next
 * lost marks" and the lost-marks retry): a question the student answered, fully or in part, that
 * didn't earn full marks. A blank question is "Unanswered" / "Not answered", never "Lost marks", so
 * the two never overlap and each matches its own retry ("Retry the N questions you lost marks on",
 * "Answer the N you left"). Questions awaiting the key or the student's marking are in neither.
 */
export function lostMarks(row: Pick<ResultRow, "progress" | "lost">): boolean {
  return row.progress !== "unanswered" && row.lost !== null && row.lost > 0;
}

export function inFilter(row: ResultRow, filter: ReviewFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "incorrect":
      return row.state === "incorrect";
    case "unanswered":
      return row.progress === "unanswered";
    case "partial":
      return row.progress === "partial";
    case "flagged":
      return row.flagged;
    case "lost":
      return lostMarks(row);
    case "awaiting":
      return row.state === "awaiting";
  }
}

export function isReviewFilter(value: string | null): value is ReviewFilter {
  return REVIEW_FILTERS.some((filter) => filter.id === value);
}

/* ---------- Attempt history ---------- */

export interface Comparison {
  readonly previous: ExamAttempt;
  readonly previousSummary: AttemptSummary;
  /** Same assessment version: the scores can be compared. */
  readonly comparable: boolean;
}

/** The previous submitted attempt of the same assessment by the same owner, if any. */
export function previousAttempt(all: readonly ExamAttempt[], attempt: ExamAttempt, now: number): Comparison | null {
  const earlier = all
    .filter((a) => a.id !== attempt.id && a.owner === attempt.owner && a.assessment.id === attempt.assessment.id && a.status === "submitted" && a.createdAt < attempt.createdAt)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!earlier) return null;
  return { previous: earlier, previousSummary: summarise(earlier, now), comparable: earlier.assessment.version === attempt.assessment.version };
}

/* ---------- Records for progress (Phase 1B.9 seam) ---------- */

export interface AssessmentResultRecord {
  readonly assessmentType: AssessmentType;
  readonly assessmentId: string;
  readonly assessmentVersion: string;
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly topicId: string;
  readonly subtopicId: string;
  readonly questionId: string;
  readonly contentVersion: string;
  readonly attemptId: string;
  readonly marksAwarded: number | null;
  readonly maxMarks: number;
  readonly source: MarkingSource | null;
  readonly completion: "marked" | "awaiting-self-marking" | "awaiting-key" | "unanswered";
  /** When the attempt was submitted. */
  readonly at: number;
}

/**
 * One record per question of a submitted attempt, for the progress work in 1B.9. Sources stay
 * apart; AI estimates are never among them, and note, flashcard and video activity are separate
 * stores that this does not read.
 */
export function resultRecords(attempt: ExamAttempt, syllabusVersion: string, now: number): AssessmentResultRecord[] {
  if (attempt.status !== "submitted") return [];
  const summary = summarise(attempt, now);
  return summary.rows.map((row) => {
    const question = attempt.questions[row.index]!;
    return {
      assessmentType: attempt.assessment.type,
      assessmentId: attempt.assessment.id,
      assessmentVersion: attempt.assessment.version,
      subjectKey: attempt.subjectKey,
      syllabusVersion,
      topicId: row.topicId,
      subtopicId: row.subtopicId,
      questionId: row.id,
      contentVersion: question.version,
      attemptId: attempt.id,
      marksAwarded: row.score,
      maxMarks: row.max,
      source: row.source,
      completion: row.state === "awaiting" ? "awaiting-self-marking" : row.state === "awaiting-key" ? "awaiting-key" : row.progress === "unanswered" ? "unanswered" : "marked",
      at: attempt.submittedAt ?? attempt.updatedAt,
    };
  });
}

/** The records progress may count today: marked by the key or by the student (never AI estimates). */
export function progressEvidence(records: readonly AssessmentResultRecord[]): AssessmentResultRecord[] {
  return records.filter((record) => record.source !== null && record.marksAwarded !== null && countsTowardProgress({ source: record.source }));
}

/* ---------- Recommendations ---------- */

/** A topic's name and the study resources that exist for it. Keyed in syllabus order (`topicLinksFor`). */
export interface TopicLinks {
  readonly name: string;
  readonly note: string | null;
  readonly cards: string | null;
  readonly practice: string | null;
  readonly mcq: string | null;
  readonly video: string | null;
}

export interface Recommendation {
  readonly topicId: string;
  readonly name: string;
  /** Marks not earned in this topic, among the questions whose marks are known. */
  readonly lost: number;
  readonly available: number;
  readonly questions: number;
  /** Questions answered that lost marks (`lostMarks`), and questions left blank. */
  readonly answeredLost: number;
  readonly blank: number;
  readonly links: readonly { readonly kind: "note" | "cards" | "practice" | "mcq" | "video"; readonly label: string; readonly href: string }[];
}

/** How many topics "Where to go next" lists before "Show N more". */
export const RECOMMENDATIONS_SHOWN = 3;

/**
 * Every topic with marks not earned in this attempt, each with only the resources that exist for it.
 * Order: most marks not earned first; on a tie, a topic where an answer lost marks comes before one
 * whose marks were lost only to blank questions (a wrong answer says more than a skipped one); then
 * syllabus order (the order `links` is keyed in), and topics without links last by id. It reports what
 * happened in this attempt only; it never calls a topic a weakness.
 */
export function rankedTopics(summary: AttemptSummary, links: Readonly<Record<string, TopicLinks>>): Recommendation[] {
  const order = new Map(Object.keys(links).map((id, index) => [id, index]));
  const position = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  const answeredLost = new Map<string, number>();
  const blank = new Map<string, number>();
  for (const row of summary.rows) {
    if (lostMarks(row)) answeredLost.set(row.topicId, (answeredLost.get(row.topicId) ?? 0) + 1);
    else if (row.progress === "unanswered") blank.set(row.topicId, (blank.get(row.topicId) ?? 0) + 1);
  }
  return summary.topics
    .filter((topic) => topic.available > topic.earned)
    .sort(
      (a, b) =>
        b.available - b.earned - (a.available - a.earned) ||
        Number((answeredLost.get(b.topicId) ?? 0) > 0) - Number((answeredLost.get(a.topicId) ?? 0) > 0) ||
        position(a.topicId) - position(b.topicId) ||
        a.topicId.localeCompare(b.topicId),
    )
    .map((topic) => {
      const resource = links[topic.topicId];
      const list: Recommendation["links"][number][] = [];
      if (resource?.note) list.push({ kind: "note", label: `Read the ${resource.name} revision note`, href: resource.note });
      if (resource?.practice) list.push({ kind: "practice", label: `Practise ${resource.name} questions`, href: resource.practice });
      if (resource?.mcq) list.push({ kind: "mcq", label: `${resource.name} multiple-choice practice`, href: resource.mcq });
      if (resource?.cards) list.push({ kind: "cards", label: `${resource.name} flashcards`, href: resource.cards });
      if (resource?.video) list.push({ kind: "video", label: `Watch the ${resource.name} topic video`, href: resource.video });
      return {
        topicId: topic.topicId,
        name: resource?.name ?? topic.topicId,
        lost: topic.available - topic.earned,
        available: topic.available,
        questions: topic.questions,
        answeredLost: answeredLost.get(topic.topicId) ?? 0,
        blank: blank.get(topic.topicId) ?? 0,
        links: list,
      };
    });
}

/** The first `RECOMMENDATIONS_SHOWN` of `rankedTopics`. */
export function recommendations(summary: AttemptSummary, links: Readonly<Record<string, TopicLinks>>): Recommendation[] {
  return rankedTopics(summary, links).slice(0, RECOMMENDATIONS_SHOWN);
}

/* ---------- Where a student stands on one assessment ---------- */

export type AssessmentStatus = "not-attempted" | "in-progress" | "awaiting-marking" | "marked";

export const STATUS_LABELS: Readonly<Record<AssessmentStatus, string>> = {
  "not-attempted": "Not attempted",
  "in-progress": "In progress",
  "awaiting-marking": "Awaiting self-marking",
  marked: "Fully marked",
};

export interface AssessmentState {
  readonly status: AssessmentStatus;
  /** The unfinished attempt to resume, if any. */
  readonly open: ExamAttempt | null;
  /** The latest submitted attempt and its summary. */
  readonly latest: ExamAttempt | null;
  readonly latestSummary: AttemptSummary | null;
  /** Submitted attempts, newest first. */
  readonly submitted: readonly ExamAttempt[];
}

/**
 * One assessment's state for one owner's attempts: an unfinished attempt comes first (Resume),
 * otherwise the latest submitted one decides between "awaiting self-marking" and "fully marked".
 */
export function assessmentState(attempts: readonly ExamAttempt[], assessmentId: string, now: number): AssessmentState {
  const mine = attempts.filter((a) => a.assessment.id === assessmentId);
  const open = mine.filter((a) => a.status === "in-progress").sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
  const submitted = mine.filter((a) => a.status === "submitted").sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0));
  const latest = submitted[0] ?? null;
  const latestSummary = latest ? summarise(latest, now) : null;
  const status: AssessmentStatus = open ? "in-progress" : !latest ? "not-attempted" : latestSummary!.complete ? "marked" : "awaiting-marking";
  return { status, open, latest, latestSummary, submitted };
}

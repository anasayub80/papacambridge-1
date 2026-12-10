import { syllabusOf, type CatalogSyllabus, type ProgressCatalog } from "./catalog";
import { localDay, weekStart } from "./days";
import type { ActivityRecord, AnswerRecord, EvidenceOrigin, MarkingSource } from "./evidence";
import { addDays } from "@/lib/calendar-date";

/*
 * Topic performance (Phase 1B.9A). Pure functions over the evidence in `./evidence`.
 *
 * Measurement defaults (reversible; recorded as owner decisions in PRODUCT §4):
 * - Snapshot: for each question and content version, only the student's latest marked answer
 *   counts. Earlier answers still count towards trends ("Improving") and the number of attempts.
 * - Evidence threshold: a topic (or subtopic) needs marked answers to at least MIN_QUESTIONS
 *   different questions before it is placed in a category; below that it is "Not enough practice
 *   yet". This is the multiple-choice minimum-evidence convention, applied to every question type.
 * - Categories from the share of marks earned: below 50% "Needs practice", 50% to 74% "Developing",
 *   75% or more "Stronger". These are practice categories, never grades, predictions or mastery.
 * - Improving: compared within one marking source only (key marks with key marks, own marks with
 *   own marks). The newest whole attempts holding at least 3 answers in the topic are compared with
 *   the whole attempts just before them (again at least 3 answers). A topic is improving when one
 *   source rose by at least 15 percentage points and no source fell by 15 or more.
 * - Pending answers and unanswered questions are left out of every share; Flash Reveal answers
 *   keep their score of 0 and are counted separately so they are never shown as recall.
 * - Evidence recorded against another syllabus version is never merged by topic name: it is left
 *   out of the snapshot and reported as not combined.
 */

export const MIN_QUESTIONS = 3;
export const DEVELOPING_FROM = 0.5;
export const STRONGER_FROM = 0.75;
export const TREND_MIN_ANSWERS = 3;
export const TREND_GAIN = 0.15;

export type Category = "needs-practice" | "developing" | "stronger" | "insufficient";

export const CATEGORY_LABELS: Readonly<Record<Category, string>> = {
  "needs-practice": "Needs practice",
  developing: "Developing",
  stronger: "Stronger",
  insufficient: "Not enough practice yet",
};

export const CATEGORY_ORDER: readonly Category[] = ["needs-practice", "developing", "stronger", "insufficient"];

export function categoryFor(questions: number, share: number | null): Category {
  if (questions < MIN_QUESTIONS || share === null) return "insufficient";
  if (share < DEVELOPING_FROM) return "needs-practice";
  if (share < STRONGER_FROM) return "developing";
  return "stronger";
}

/* ---------- Filters ---------- */

export interface ProgressFilter {
  readonly subjects?: readonly string[] | null;
  /** Inclusive instants (ms). */
  readonly from?: number | null;
  readonly to?: number | null;
  readonly origins?: readonly EvidenceOrigin[] | null;
  readonly source?: MarkingSource | null;
}

export function filterAnswers(answers: readonly AnswerRecord[], filter: ProgressFilter): AnswerRecord[] {
  return answers.filter(
    (answer) =>
      (!filter.subjects?.length || filter.subjects.includes(answer.subjectKey)) &&
      (filter.from == null || answer.at >= filter.from) &&
      (filter.to == null || answer.at <= filter.to) &&
      (!filter.origins?.length || filter.origins.includes(answer.origin)) &&
      // A source filter keeps unmarked answers out as well: they have no source yet.
      (!filter.source || answer.source === filter.source),
  );
}

export function filterActivity(activity: readonly ActivityRecord[], filter: Pick<ProgressFilter, "subjects" | "from" | "to">): ActivityRecord[] {
  return activity.filter(
    (record) =>
      (!filter.subjects?.length || filter.subjects.includes(record.subjectKey)) &&
      (filter.from == null || record.at >= filter.from) &&
      (filter.to == null || record.at <= filter.to),
  );
}

/* ---------- Marks ---------- */

export interface Marks {
  readonly earned: number;
  readonly available: number;
  /** Answers (or questions, for a snapshot) the marks come from. */
  readonly count: number;
}

const NO_MARKS: Marks = { earned: 0, available: 0, count: 0 };

export function share(marks: Marks): number | null {
  return marks.available > 0 ? marks.earned / marks.available : null;
}

export function percent(marks: Marks): number | null {
  const value = share(marks);
  return value === null ? null : Math.round(value * 100);
}

function add(marks: Marks, answer: AnswerRecord): Marks {
  return { earned: marks.earned + (answer.marks ?? 0), available: marks.available + answer.max, count: marks.count + 1 };
}

const questionKey = (answer: AnswerRecord) => `${answer.questionId}@${answer.contentVersion}`;

/** Each question's latest marked answer (answers must be in time order). */
export function latestMarked(answers: readonly AnswerRecord[]): AnswerRecord[] {
  const latest = new Map<string, AnswerRecord>();
  for (const answer of answers) if (answer.state === "marked") latest.set(questionKey(answer), answer);
  return [...latest.values()];
}

/* ---------- Trend ---------- */

export interface Comparison {
  readonly source: MarkingSource;
  readonly earlier: Marks;
  readonly recent: Marks;
  /** Recent share minus earlier share. */
  readonly change: number;
}

/** Earlier and recent whole attempts compared per marking source (answers in time order). */
export function compareAttempts(answers: readonly AnswerRecord[]): Comparison[] {
  const out: Comparison[] = [];
  for (const source of ["mcq-key", "self"] as const) {
    const groups = new Map<string, { at: number; answers: AnswerRecord[] }>();
    for (const answer of answers) {
      if (answer.state !== "marked" || answer.source !== source) continue;
      const group = groups.get(answer.attemptId) ?? { at: 0, answers: [] };
      group.at = Math.max(group.at, answer.at);
      group.answers.push(answer);
      groups.set(answer.attemptId, group);
    }
    const ordered = [...groups.values()].sort((a, b) => b.at - a.at);
    let index = 0;
    const take = () => {
      let marks = NO_MARKS;
      while (index < ordered.length && marks.count < TREND_MIN_ANSWERS) {
        for (const answer of ordered[index]!.answers) marks = add(marks, answer);
        index += 1;
      }
      return marks.count >= TREND_MIN_ANSWERS ? marks : null;
    };
    const recent = take();
    const earlier = recent ? take() : null;
    if (!recent || !earlier) continue;
    out.push({ source, earlier, recent, change: share(recent)! - share(earlier)! });
  }
  return out;
}

export function isImproving(comparisons: readonly Comparison[]): boolean {
  return comparisons.some((c) => c.change >= TREND_GAIN - 1e-9) && !comparisons.some((c) => c.change <= -TREND_GAIN + 1e-9);
}

/* ---------- Snapshots ---------- */

export interface Snapshot {
  /** Latest marked answer per question: what the category is based on. */
  readonly marks: Marks;
  readonly bySource: Readonly<Record<MarkingSource, Marks>>;
  readonly share: number | null;
  readonly category: Category;
  /** Distinct questions with a marked answer. */
  readonly questions: number;
  /** Every marked answer, repeats included. */
  readonly answers: number;
  /** Latest answers that were Flash Reveals (scored 0, never shown as recall). */
  readonly revealed: number;
  /**
   * Answers still awaiting marking, in every attempt (as each result and the planner's "Mark answers"
   * task count them): a later answer to the same question doesn't mark an earlier one.
   */
  readonly pending: number;
  /** Questions whose newest answer was left unanswered. */
  readonly unanswered: number;
  readonly lastAt: number | null;
  readonly comparisons: readonly Comparison[];
  readonly improving: boolean;
}

/** One topic's (or subtopic's, or subject's) snapshot from its answers in time order. */
export function snapshot(answers: readonly AnswerRecord[]): Snapshot {
  const latest = latestMarked(answers);
  let marks = NO_MARKS;
  const bySource: Record<MarkingSource, Marks> = { "mcq-key": NO_MARKS, self: NO_MARKS };
  for (const answer of latest) {
    marks = add(marks, answer);
    if (answer.source) bySource[answer.source] = add(bySource[answer.source], answer);
  }
  const newest = new Map<string, AnswerRecord>();
  for (const answer of answers) newest.set(questionKey(answer), answer);
  const comparisons = compareAttempts(answers);
  return {
    marks,
    bySource,
    share: share(marks),
    category: categoryFor(latest.length, share(marks)),
    questions: latest.length,
    answers: answers.filter((a) => a.state === "marked").length,
    revealed: latest.filter((a) => a.revealed).length,
    pending: answers.filter((a) => a.state === "pending").length,
    unanswered: [...newest.values()].filter((a) => a.state === "unanswered").length,
    lastAt: answers.length ? answers[answers.length - 1]!.at : null,
    comparisons,
    improving: isImproving(comparisons),
  };
}

export interface SubtopicProgress extends Snapshot {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
}

export interface TopicProgress extends Snapshot {
  readonly subjectKey: string;
  readonly syllabusVersion: string;
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  /** Syllabus order (1-based). */
  readonly order: number;
  readonly subtopics: readonly SubtopicProgress[];
}

export interface SubjectProgress extends Snapshot {
  readonly subjectKey: string;
  readonly syllabus: CatalogSyllabus | null;
  readonly topics: readonly TopicProgress[];
  readonly counts: Readonly<Record<Category, number>>;
  /** Topics with an Improving comparison. */
  readonly improvingTopics: number;
  /** Answers recorded against another syllabus version (not combined). */
  readonly otherVersion: number;
}

/** Every topic of the subject's current syllabus, in syllabus order, with the given answers. */
export function subjectProgress(answers: readonly AnswerRecord[], catalog: ProgressCatalog, subjectKey: string): SubjectProgress {
  const syllabus = syllabusOf(catalog, subjectKey);
  const own = answers.filter((answer) => answer.subjectKey === subjectKey);
  const current = syllabus ? own.filter((answer) => answer.syllabusVersion === syllabus.id) : [];
  const byTopic = new Map<string, AnswerRecord[]>();
  for (const answer of current) {
    const list = byTopic.get(answer.topicId) ?? [];
    list.push(answer);
    byTopic.set(answer.topicId, list);
  }
  const topics: TopicProgress[] = (syllabus?.topics ?? []).map((topic) => {
    const list = byTopic.get(topic.id) ?? [];
    return {
      ...snapshot(list),
      subjectKey,
      syllabusVersion: syllabus!.id,
      id: topic.id,
      slug: topic.slug,
      name: topic.name,
      order: topic.order,
      subtopics: topic.subtopics.map((sub) => ({ ...snapshot(list.filter((a) => a.subtopicId === sub.id)), id: sub.id, slug: sub.slug, name: sub.name })),
    };
  });
  const counts: Record<Category, number> = { "needs-practice": 0, developing: 0, stronger: 0, insufficient: 0 };
  for (const topic of topics) counts[topic.category] += 1;
  const known = new Set(syllabus?.topics.map((t) => t.id));
  return {
    ...snapshot(current.filter((answer) => known.has(answer.topicId))),
    subjectKey,
    syllabus,
    topics,
    counts,
    improvingTopics: topics.filter((t) => t.improving).length,
    otherVersion: own.length - current.length,
  };
}

/* ---------- Over time ---------- */

export interface WeekPoint {
  /** Monday of the week (local days). */
  readonly week: string;
  readonly bySource: Readonly<Record<MarkingSource, Marks>>;
}

/** Marks per week for the last `weeks` weeks (every answer counts in the week it was marked). */
export function weeklyMarks(answers: readonly AnswerRecord[], now: number, weeks: number): WeekPoint[] {
  const last = weekStart(localDay(now));
  const points = Array.from({ length: weeks }, (_, index) => addDays(last, (index - weeks + 1) * 7));
  const map = new Map(points.map((week) => [week, { "mcq-key": NO_MARKS, self: NO_MARKS } as Record<MarkingSource, Marks>]));
  for (const answer of answers) {
    if (answer.state !== "marked" || !answer.source) continue;
    const bucket = map.get(weekStart(localDay(answer.at)));
    if (bucket) bucket[answer.source] = add(bucket[answer.source], answer);
  }
  return points.map((week) => ({ week, bySource: map.get(week)! }));
}

/** A chart needs at least two weeks with enough marked answers in one source to say anything. */
export function chartable(points: readonly WeekPoint[], source: MarkingSource): boolean {
  return points.filter((point) => point.bySource[source].count >= MIN_QUESTIONS).length >= 2;
}

/** Distinct local days with any answer or learning activity. */
export function activeDays(answers: readonly AnswerRecord[], activity: readonly ActivityRecord[]): number {
  const days = new Set<string>();
  for (const answer of answers) days.add(localDay(answer.at));
  for (const record of activity) if (record.at) days.add(localDay(record.at));
  return days.size;
}

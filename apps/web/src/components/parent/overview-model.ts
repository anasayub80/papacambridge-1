import type {
  ActivityItem,
  ActivityKind,
  ChildRecord,
  CourseCompletion,
  ResourceCompletion,
  ResultRecord,
  ResultTopic,
  Score,
  ShareCategory,
  SourceMarks,
  SubjectRecord,
  TopicEvidence,
} from "@/data/parent/model";
import { addDays, compareDates, type IsoDate } from "@/lib/calendar-date";
import { CATEGORY_LABELS, CATEGORY_ORDER, categoryFor, MIN_QUESTIONS, percent, type Category } from "@/lib/progress/aggregate";
import { subjectSegment } from "./nav-config";

/*
 * The Parent / Guardian Portal's one derivation model: the child overview (Phase 1D.2), Progress,
 * each subject and Activity (1D.4), Results, one result and Reports (1D.5, through report-model.ts)
 * all read their figures from here, pure and from the scoped record alone, so every page says the
 * same thing. Topic categories use the student's own 1B.9 rules
 * (`categoryFor` in lib/progress/aggregate.ts, a pure module with no store): Needs practice below 50%
 * of marks, Developing 50–74%, Stronger 75% or more, and "Not enough practice yet" below three marked
 * questions. Nothing is scored or derived only for guardians (1D.1 §5): no grades, predictions,
 * rankings, comparisons, overall percentages or trends.
 */

export { CATEGORY_LABELS, CATEGORY_ORDER, type Category };

/** Most topics the overview lists under "May need attention" (1D.1 §8). */
export const ATTENTION_LIMIT = 3;
export const RESULTS_LIMIT = 3;
export const ACTIVITY_LIMIT = 5;

export interface TopicView {
  readonly name: string;
  readonly subject: string;
  readonly code: string;
  readonly category: Category;
  readonly questions: number;
  /** Share of all marks earned across sources, as 1B.9 places the topic; null without marks. */
  readonly share: number | null;
  readonly answerKey?: SourceMarks;
  readonly selfMarked?: SourceMarks;
}

const add = (a?: SourceMarks, b?: SourceMarks) => ({
  earned: (a?.earned ?? 0) + (b?.earned ?? 0),
  available: (a?.available ?? 0) + (b?.available ?? 0),
  questions: (a?.questions ?? 0) + (b?.questions ?? 0),
});

export function topicView(topic: TopicEvidence, subject: SubjectRecord): TopicView {
  const all = add(topic.answerKey, topic.selfMarked);
  const share = all.available > 0 ? all.earned / all.available : null;
  return {
    name: topic.name,
    subject: subject.name,
    code: subject.code,
    category: categoryFor(all.questions, share),
    questions: all.questions,
    share,
    answerKey: topic.answerKey,
    selfMarked: topic.selfMarked,
  };
}

export type CategoryMix = readonly { readonly category: Category; readonly topics: number }[];

export interface SubjectView {
  readonly name: string;
  readonly code: string;
  /** Every topic, in the syllabus order, placed by the 1B.9 rules. */
  readonly topicViews: readonly TopicView[];
  /** Topics in each category, in the fixed order (Needs practice first). */
  readonly mix: CategoryMix;
  readonly topics: number;
  /** Distinct questions marked in the subject, by source (never merged). */
  readonly answerKey: number;
  readonly selfMarked: number;
  /** Marks earned of marks available, by source, summed over the subject's topics; null where a source has none. */
  readonly marks: { readonly answerKey: SourceMarks | null; readonly selfMarked: SourceMarks | null };
  /** Topics in Needs practice with enough evidence, lowest share first: all of them (1D.4). */
  readonly attention: readonly TopicView[];
  readonly course: SubjectRecord["course"];
  /** Topic videos watched and topic notes completed (1D.4); null when none are recorded or not shared. */
  readonly resources: ResourceCompletion | null;
}

const mixOf = (topics: readonly TopicView[]): CategoryMix =>
  CATEGORY_ORDER.map((category) => ({ category, topics: topics.filter((topic) => topic.category === category).length })).filter((part) => part.topics > 0);

/** The order "May need attention" lists topics in: the lowest share of marks first, then by name. */
const byAttention = (a: TopicView, b: TopicView) => (a.share ?? 0) - (b.share ?? 0) || a.name.localeCompare(b.name);

const sumSource = (topics: readonly TopicEvidence[], source: "answerKey" | "selfMarked"): SourceMarks | null => {
  const held = topics.map((topic) => topic[source]).filter((marks): marks is SourceMarks => Boolean(marks));
  if (!held.length) return null;
  return held.reduce((sum, marks) => ({ earned: sum.earned + marks.earned, available: sum.available + marks.available, questions: sum.questions + marks.questions }), {
    earned: 0,
    available: 0,
    questions: 0,
  });
};

export function subjectView(subject: SubjectRecord): SubjectView {
  const topics = subject.topics.map((topic) => topicView(topic, subject));
  return {
    name: subject.name,
    code: subject.code,
    topicViews: topics,
    mix: mixOf(topics),
    topics: topics.length,
    answerKey: subject.topics.reduce((sum, topic) => sum + (topic.answerKey?.questions ?? 0), 0),
    selfMarked: subject.topics.reduce((sum, topic) => sum + (topic.selfMarked?.questions ?? 0), 0),
    marks: { answerKey: sumSource(subject.topics, "answerKey"), selfMarked: sumSource(subject.topics, "selfMarked") },
    attention: topics.filter((topic) => topic.category === "needs-practice").sort(byAttention),
    course: subject.course,
    resources: subject.resources ?? null,
  };
}

/** "2 Stronger · 1 Developing · 2 Not enough practice yet": the bar's words. */
export function mixText(mix: CategoryMix): string {
  return mix.map((part) => `${part.topics} ${CATEGORY_LABELS[part.category]}`).join(" · ");
}

/** "21 by answer key · 7 self-marked"; empty when nothing is marked. Never added together. */
export function markedText(view: Pick<SubjectView, "answerKey" | "selfMarked">): string {
  return [view.answerKey ? `${view.answerKey} by answer key` : null, view.selfMarked ? `${view.selfMarked} self-marked` : null].filter(Boolean).join(" · ");
}

/** Topics in Needs practice with enough evidence, lowest share first, at most three. */
export function attentionTopics(record: ChildRecord): TopicView[] {
  return record.subjects
    .flatMap((subject) => subjectView(subject).attention)
    .sort(byAttention)
    .slice(0, ATTENTION_LIMIT);
}

/** All topics in Needs practice (the summary sentence counts them; the list shows three). */
export function attentionCount(record: ChildRecord): number {
  return record.subjects.reduce((sum, subject) => sum + subjectView(subject).attention.length, 0);
}

/* ---------- Progress across subjects (1D.4) ---------- */

export interface ProgressSummary {
  readonly subjects: number;
  readonly topics: number;
  /** Topics in each category across every subject: counts, never a percentage or an overall score. */
  readonly mix: CategoryMix;
  readonly answerKey: number;
  readonly selfMarked: number;
  readonly attention: number;
}

export function progressSummary(record: ChildRecord): ProgressSummary {
  const views = record.subjects.map(subjectView);
  const topics = views.flatMap((view) => view.topicViews);
  return {
    subjects: views.length,
    topics: topics.length,
    mix: mixOf(topics),
    answerKey: views.reduce((sum, view) => sum + view.answerKey, 0),
    selfMarked: views.reduce((sum, view) => sum + view.selfMarked, 0),
    attention: views.reduce((sum, view) => sum + view.attention.length, 0),
  };
}

/** "15 topics across 3 subjects" (or "5 topics in Biology 0610"). */
export function topicsAcross(summary: ProgressSummary, only?: { readonly name: string; readonly code: string }): string {
  const topics = `${summary.topics} ${summary.topics === 1 ? "topic" : "topics"}`;
  return only ? `${topics} in ${only.name} ${only.code}` : `${topics} across ${summary.subjects} ${summary.subjects === 1 ? "subject" : "subjects"}`;
}

/* ---------- Course and resource completion (1D.4) ---------- */

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** "14 of 40 lessons watched", or "8 lessons watched" when the course's number of lessons isn't known. */
export function courseText(course: CourseCompletion): string {
  return course.total === null ? `${plural(course.done, "lesson", "lessons")} watched` : `${course.done} of ${plural(course.total, "lesson", "lessons")} watched`;
}

/** The share of a course's lessons watched, only when the number of lessons is known; never invented. */
export function courseShare(course: CourseCompletion): number | null {
  return course.total ? Math.min(course.done / course.total, 1) : null;
}

export type CourseState = "not-started" | "in-progress" | "finished";

export function courseState(course: CourseCompletion): CourseState {
  if (course.done === 0) return "not-started";
  return course.total !== null && course.done >= course.total ? "finished" : "in-progress";
}

export const COURSE_STATE_LABELS: Readonly<Record<CourseState, string>> = { "not-started": "Not started", "in-progress": "In progress", finished: "Finished" };

/** "5 topic videos watched" or "No topic videos watched yet": a count, as the total isn't known. */
export function videosText(videos: number): string {
  return videos ? `${plural(videos, "topic video", "topic videos")} watched` : "No topic videos watched yet";
}

/** "2 topic notes completed" or "No topic notes completed yet". */
export function notesText(notes: number): string {
  return notes ? `${plural(notes, "topic note", "topic notes")} completed` : "No topic notes completed yet";
}

export interface CourseRow {
  readonly subject: string;
  readonly code: string;
  readonly course: CourseCompletion;
  readonly state: CourseState;
}

/** The courses the child follows, one per subject that has one, in subject order. */
export function courses(record: ChildRecord): CourseRow[] {
  return record.subjects.flatMap((subject) => (subject.course ? [{ subject: subject.name, code: subject.code, course: subject.course, state: courseState(subject.course) }] : []));
}

/* ---------- Activity by week (1D.4, G22: days and weeks, never times or durations) ---------- */

/** The approved activity types (1D.4 brief §5), in the order they are listed. */
export const ACTIVITY_KINDS: readonly ActivityKind[] = ["mcq", "questions", "mock", "test", "video", "note"];

export const ACTIVITY_LABELS: Readonly<Record<ActivityKind, { readonly type: string; readonly one: string; readonly many: string }>> = {
  mcq: { type: "MCQ practice", one: "set", many: "sets" },
  questions: { type: "Written question practice", one: "set", many: "sets" },
  mock: { type: "Mock exams", one: "mock", many: "mocks" },
  test: { type: "Practice tests", one: "test", many: "tests" },
  video: { type: "Video learning", one: "video", many: "videos" },
  note: { type: "Topic notes completed", one: "note", many: "notes" },
};

export type ActivityCounts = Readonly<Record<ActivityKind, number>>;

const NO_ACTIVITY: ActivityCounts = { mcq: 0, questions: 0, mock: 0, test: 0, video: 0, note: 0 };

/** How many activities of each kind a list of finished items holds. */
export function countByKind(items: readonly ActivityItem[]): ActivityCounts {
  const counts: Record<ActivityKind, number> = { ...NO_ACTIVITY };
  for (const item of items) counts[item.kind] += 1;
  return counts;
}

/** "3 sets", "1 video". */
export function activityCountText(kind: ActivityKind, count: number): string {
  return plural(count, ACTIVITY_LABELS[kind].one, ACTIVITY_LABELS[kind].many);
}

/** studied: any study that day; none: recorded, with no study; no-data: before records begin, or not reached yet. */
export type DayState = "studied" | "none" | "no-data";

export interface StudyWeek {
  /** Monday. */
  readonly start: IsoDate;
  readonly current: boolean;
  readonly days: readonly { readonly date: IsoDate; readonly state: DayState }[];
  /** Days with study, and days with any record at all (7 unless some have no data). */
  readonly studied: number;
  readonly recorded: number;
  readonly finished: ActivityCounts;
  /** Activities finished that week, all kinds. */
  readonly total: number;
}

function studyWeek(start: IsoDate, studied: readonly string[], finished: ActivityCounts, current: boolean, since: string | undefined, asOf: string | null): StudyWeek {
  const on = new Set(studied);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index);
    const state: DayState = (since && compareDates(date, since) < 0) || (asOf && compareDates(date, asOf) > 0) ? "no-data" : on.has(date) ? "studied" : "none";
    return { date, state };
  });
  return {
    start,
    current,
    days,
    studied: days.filter((day) => day.state === "studied").length,
    recorded: days.filter((day) => day.state !== "no-data").length,
    finished,
    total: ACTIVITY_KINDS.reduce((sum, kind) => sum + finished[kind], 0),
  };
}

/**
 * This week and the earlier weeks the record holds, newest first. This week's days and counts are the
 * overview's own (`weekDays`, `recentActivity`), so the pages agree. `asOf` (the sample's last day)
 * marks later days as not reached yet.
 */
export function studyWeeks(record: ChildRecord, asOf: string | null = null): StudyWeek[] {
  const current = studyWeek(record.week.start, record.week.studied, countByKind(record.activity), true, record.since, asOf);
  const earlier = (record.earlier ?? []).map((week) => studyWeek(week.start, week.studied, { ...NO_ACTIVITY, ...week.finished }, false, record.since, asOf));
  return [current, ...earlier];
}

/** Every activity type's count over the weeks shown. */
export function activityTotals(weeks: readonly StudyWeek[]): ActivityCounts {
  const totals: Record<ActivityKind, number> = { ...NO_ACTIVITY };
  for (const week of weeks) for (const kind of ACTIVITY_KINDS) totals[kind] += week.finished[kind];
  return totals;
}

export interface WeekDay {
  readonly date: string;
  readonly studied: boolean;
}

/** Monday to Sunday of the record's week, each with or without study (no times, G22). */
export function weekDays(record: ChildRecord): WeekDay[] {
  const studied = new Set<string>(record.week.studied);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(record.week.start, index);
    return { date, studied: studied.has(date) };
  });
}

/* ---------- Results (1D.2 recent results; 1D.5 Results, one result and its attempts) ---------- */

/*
 * The learner's result rules, applied to the summaries a guardian receives (lib/assessment/results.ts,
 * 1B.8C, read here, never imported: it loads the learner's attempt modules): two marking sources, the
 * answer key and the student's own marks, always kept apart and never added together; AI estimates
 * are never a source; written answers still to self-mark are neither earned nor lost, so that source's
 * marks are "so far" until every one is marked; and two attempts are compared only when they sat the
 * same assessment at the same content version, within one marking source, and only once both are
 * fully marked in it. A percentage only ever describes one source of one result.
 */

export type SourceId = "answerKey" | "selfMarked";

/** The order sources are always listed in: the answer key first. */
export const SOURCES: readonly SourceId[] = ["answerKey", "selfMarked"];

export const SOURCE_LABELS: Readonly<Record<SourceId, string>> = { answerKey: "Answer key", selfMarked: "Self-marked" };

/** The words used inside a sentence: "answer key", "self-marked". */
export const SOURCE_WORDS: Readonly<Record<SourceId, "answer key" | "self-marked">> = { answerKey: "answer key", selfMarked: "self-marked" };

export const RESULT_KIND_LABELS: Readonly<Record<ResultRecord["kind"], { readonly one: string; readonly many: string }>> = {
  mock: { one: "Mock exam", many: "Mock exams" },
  test: { one: "Practice test", many: "Practice tests" },
};

/** Every answer this source marks has been marked (no written answers still to self-mark). */
export function fullyMarked(score: Score): boolean {
  return !score.awaiting;
}

/**
 * The percentage of one source's marks in one result, rounded as the learner's progress does
 * (`percent`); null while written answers wait to be self-marked or with no marks to divide by.
 */
export function percentOf(score: Score): number | null {
  return fullyMarked(score) ? percent({ earned: score.earned, available: score.available, count: 0 }) : null;
}

/** "31 of 40 (78%)", or "4 of 8 so far" while written answers wait to be self-marked. */
export function scoreText(score: Score): string {
  const share = percentOf(score);
  if (!fullyMarked(score)) return `${score.earned} of ${score.available} so far`;
  return share === null ? `${score.earned} of ${score.available}` : `${score.earned} of ${score.available} (${share}%)`;
}

/** "31 of 40 marks", or "4 of 8 marks so far". */
export function marksText(score: Score): string {
  return `${score.earned} of ${plural(score.available, "mark", "marks")}${fullyMarked(score) ? "" : " so far"}`;
}

/** "6 marks still to self-mark", or null when every answer is marked. */
export function awaitingText(score: Score): string | null {
  return score.awaiting ? `${plural(score.awaiting, "mark", "marks")} still to self-mark` : null;
}

export interface SourceScore {
  readonly source: SourceId;
  readonly score: Score;
  /** Null while not fully marked. */
  readonly percent: number | null;
}

/** A result's (or a topic's) marks, one entry per source it has, answer key first. Never a total across sources. */
export function sourceScores(marks: Pick<ResultRecord, SourceId>): SourceScore[] {
  return SOURCES.flatMap((source) => {
    const score = marks[source];
    return score ? [{ source, score, percent: percentOf(score) }] : [];
  });
}

/** "Answer key: 31 of 40 marks (78%)": one source, labelled. */
export function sourceText({ source, score, percent: share }: SourceScore): string {
  return `${SOURCE_LABELS[source]}: ${marksText(score)}${share === null ? "" : ` (${share}%)`}`;
}

/** Some written answers are still to be self-marked. */
export function stillMarking(result: Pick<ResultRecord, SourceId>): boolean {
  return SOURCES.some((source) => Boolean(result[source]?.awaiting));
}

/** Every result, newest first; on the same day, in the record's own (newest first) order. */
export function resultsNewestFirst(results: readonly ResultRecord[]): ResultRecord[] {
  return results.map((result, index) => ({ result, index })).sort((a, b) => compareDates(b.result.day, a.result.day) || a.index - b.index).map((item) => item.result);
}

/** The newest mock, for the key figures. */
export function latestMock(record: ChildRecord): ResultRecord | null {
  return resultsNewestFirst(record.results).find((result) => result.kind === "mock") ?? null;
}

export function recentResults(record: ChildRecord): ResultRecord[] {
  return resultsNewestFirst(record.results).slice(0, RESULTS_LIMIT);
}

/** One result by its opaque id, only among the results this record holds (so never another child's). */
export function findResult(results: readonly ResultRecord[], id: string): ResultRecord | null {
  return results.find((result) => result.id === id) ?? null;
}

/** Every attempt of the same mock or test as `result` (itself included), oldest first. */
export function attemptsOf(result: ResultRecord, results: readonly ResultRecord[]): ResultRecord[] {
  return resultsNewestFirst(results)
    .filter((item) => item.kind === result.kind && item.assessment === result.assessment)
    .reverse();
}

/** The attempt of the same mock or test just before this one, whatever its version. */
export function previousAttempt(result: ResultRecord, results: readonly ResultRecord[]): ResultRecord | null {
  const attempts = attemptsOf(result, results);
  const at = attempts.findIndex((item) => item.id === result.id);
  return at > 0 ? attempts[at - 1]! : null;
}

export type ChangeDirection = "up" | "down" | "same";

export interface SourceChange {
  readonly source: SourceId;
  readonly from: Score;
  readonly to: Score;
  /** Marks gained (negative: fewer). The same assessment and version, so out of the same marks. */
  readonly delta: number;
  readonly direction: ChangeDirection;
}

/**
 * Why two attempts aren't compared: a different content version of the mock or test; no marking
 * source in common; written answers still to self-mark in a source they share; or, in the sources
 * they share, marks out of different totals (which the same version shouldn't have: never guessed at).
 */
export type NotComparedReason = "version" | "marking" | "unmarked" | "total";

export type AttemptComparison =
  | { readonly kind: "compared"; readonly previous: ResultRecord; readonly changes: readonly SourceChange[] }
  | { readonly kind: "not-compared"; readonly previous: ResultRecord; readonly reason: NotComparedReason };

/**
 * This attempt against the one before it (the learner's rule): only the same assessment at the same
 * content version, each marking source on its own, and only once both attempts are fully marked in
 * it. Otherwise it says why, and no trend is made up. Null for a first attempt.
 */
export function compareWithPrevious(result: ResultRecord, results: readonly ResultRecord[]): AttemptComparison | null {
  const previous = previousAttempt(result, results);
  if (!previous) return null;
  if (previous.version !== result.version) return { kind: "not-compared", previous, reason: "version" };
  const shared = SOURCES.filter((source) => result[source] && previous[source]);
  if (!shared.length) return { kind: "not-compared", previous, reason: "marking" };
  const changes = shared.flatMap((source): SourceChange[] => {
    const to = result[source]!;
    const from = previous[source]!;
    if (!fullyMarked(to) || !fullyMarked(from) || to.available !== from.available) return [];
    const delta = to.earned - from.earned;
    return [{ source, from, to, delta, direction: delta > 0 ? "up" : delta < 0 ? "down" : "same" }];
  });
  if (changes.length) return { kind: "compared", previous, changes };
  const waiting = shared.some((source) => !fullyMarked(result[source]!) || !fullyMarked(previous[source]!));
  return { kind: "not-compared", previous, reason: waiting ? "unmarked" : "total" };
}

/** "Up 5 marks", "3 marks fewer", "No change". */
export function changeText(change: Pick<SourceChange, "delta">): string {
  if (change.delta === 0) return "No change";
  return change.delta > 0 ? `Up ${plural(change.delta, "mark", "marks")}` : `${plural(-change.delta, "mark", "marks")} fewer`;
}

/** Why an earlier attempt isn't compared, in a parent's words. */
export const NOT_COMPARED_TEXT: Readonly<Record<NotComparedReason, string>> = {
  version: "The questions were updated between the two attempts, so their marks aren’t compared.",
  marking: "The two attempts were marked in different ways (answer key and self-marked), so their marks aren’t compared.",
  unmarked: "Some written answers are still to be self-marked, so the change isn’t worked out yet.",
  total: "The two attempts weren’t marked out of the same total, so their marks aren’t compared.",
};

/**
 * The change from the earlier attempt of the same mock, for the overview's one line: the first
 * source compared (the answer key when both attempts have key marks), or null when nothing is.
 */
export function changeFromEarlier(
  result: ResultRecord,
  results: readonly ResultRecord[],
): { readonly source: "answer key" | "self-marked"; readonly from: Score; readonly day: string; readonly delta: number } | null {
  const comparison = compareWithPrevious(result, results);
  if (comparison?.kind !== "compared") return null;
  const change = comparison.changes[0]!;
  return { source: SOURCE_WORDS[change.source], from: change.from, day: comparison.previous.day, ...(comparison.previous.weekOnly ? { weekOnly: true as const } : {}), delta: change.delta };
}

export interface TopicMarks {
  /** Topics with enough questions to show on their own, in the result's order. */
  readonly shown: readonly ResultTopic[];
  /** Topics with fewer than `MIN_QUESTIONS` questions: named, their marks never shown on their own. */
  readonly few: readonly ResultTopic[];
}

/**
 * A result's topics, split by the learner's evidence minimum (`MIN_QUESTIONS`, 3): a topic with fewer
 * questions in the attempt is too small to judge, and its marks would show how single questions went,
 * so it is named without its marks (they stay in the result's totals).
 */
export function topicMarks(result: ResultRecord): TopicMarks {
  const topics = result.topics ?? [];
  return { shown: topics.filter((topic) => topic.questions >= MIN_QUESTIONS), few: topics.filter((topic) => topic.questions < MIN_QUESTIONS) };
}

/* ---------- Periods (1D.5): the Results filter and Reports share them ---------- */

/**
 * Reporting periods, a reversible prototype default (G27 is open): whole weeks, Monday to Sunday,
 * counted back from the record's current week, because study days and finished activities are kept
 * by week (G22) and a period that split a week would have to guess. How often reports are made and
 * how long they're kept are not decided.
 */
export const PERIODS = [
  { id: "this-week", label: "This week", weeks: 1, back: 0 },
  { id: "last-week", label: "Last week", weeks: 1, back: 1 },
  { id: "last-4-weeks", label: "Last 4 weeks", weeks: 4, back: 0 },
  { id: "last-8-weeks", label: "Last 8 weeks", weeks: 8, back: 0 },
] as const;

export type PeriodId = (typeof PERIODS)[number]["id"];

export interface Period {
  readonly id: PeriodId;
  readonly label: string;
  /** Monday of the first week and Sunday of the last. */
  readonly start: IsoDate;
  readonly end: IsoDate;
  /** Each week's Monday, newest first. */
  readonly weeks: readonly IsoDate[];
}

export function isPeriodId(value: string | null | undefined): value is PeriodId {
  return PERIODS.some((period) => period.id === value);
}

/** A period's dates, counted back from `weekStart`, the Monday of the record's current week. */
export function periodFor(id: PeriodId, weekStart: string): Period {
  const spec = PERIODS.find((period) => period.id === id)!;
  const last = addDays(weekStart, -7 * spec.back);
  const weeks = Array.from({ length: spec.weeks }, (_, index) => addDays(last, -7 * index));
  return { id, label: spec.label, start: weeks[weeks.length - 1]!, end: addDays(last, 6), weeks };
}

export function inPeriod(day: string, period: Pick<Period, "start" | "end">): boolean {
  return compareDates(day, period.start) >= 0 && compareDates(day, period.end) <= 0;
}

/* ---------- Results list and filters (1D.5) ---------- */

export interface ResultFilter {
  /** A subject's address segment ("physics-0625"), or every subject. */
  readonly subject: string | "all";
  readonly kind: ResultRecord["kind"] | "all";
  readonly period: PeriodId | "all";
}

export const NO_FILTER: ResultFilter = { subject: "all", kind: "all", period: "all" };

/** "physics-0625": the same address segment the subject has under Progress. */
export function resultSubject(result: Pick<ResultRecord, "subject" | "code">): string {
  return subjectSegment({ name: result.subject, code: result.code });
}

export function matchesFilter(result: ResultRecord, filter: ResultFilter, weekStart: string): boolean {
  if (filter.subject !== "all" && resultSubject(result) !== filter.subject) return false;
  if (filter.kind !== "all" && result.kind !== filter.kind) return false;
  return filter.period === "all" || inPeriod(result.day, periodFor(filter.period, weekStart));
}

export interface FilterOption<V extends string> {
  readonly value: V;
  readonly label: string;
  /** Results it would show on its own. */
  readonly count: number;
}

export interface ResultFilterOptions {
  /** Each offered only when it narrows the list: two or more subjects, both kinds, or a period holding fewer than all. */
  readonly subjects: readonly FilterOption<string>[];
  readonly kinds: readonly FilterOption<ResultRecord["kind"]>[];
  readonly periods: readonly FilterOption<PeriodId>[];
}

/**
 * The filters the shared results support, built from those results alone (never from another child's
 * or a hidden category): subjects that have results, both kinds only when both occur, and periods
 * holding at least one result but not every one.
 */
export function resultFilterOptions(results: readonly ResultRecord[], weekStart: string): ResultFilterOptions {
  const subjects = new Map<string, FilterOption<string>>();
  for (const result of resultsNewestFirst(results)) {
    const value = resultSubject(result);
    const known = subjects.get(value);
    subjects.set(value, { value, label: `${result.subject} ${result.code}`, count: (known?.count ?? 0) + 1 });
  }
  const kinds = (["mock", "test"] as const).map((kind) => ({ value: kind, label: RESULT_KIND_LABELS[kind].many, count: results.filter((result) => result.kind === kind).length }));
  const periods = PERIODS.map((spec) => {
    const period = periodFor(spec.id, weekStart);
    return { value: spec.id, label: spec.label, count: results.filter((result) => inPeriod(result.day, period)).length };
  });
  return {
    subjects: subjects.size > 1 ? [...subjects.values()].sort((a, b) => a.label.localeCompare(b.label)) : [],
    kinds: kinds.every((kind) => kind.count > 0) ? kinds : [],
    periods: periods.filter((period) => period.count > 0 && period.count < results.length),
  };
}

/** A filter from the address: unknown or unsupported values are ignored (they show everything). */
export function filterFrom(params: { get(name: string): string | null }, options: ResultFilterOptions): ResultFilter {
  const subject = params.get("subject");
  const kind = params.get("type");
  const period = params.get("period");
  return {
    subject: subject && options.subjects.some((option) => option.value === subject) ? subject : "all",
    kind: kind && options.kinds.some((option) => option.value === kind) ? (kind as ResultRecord["kind"]) : "all",
    period: period && options.periods.some((option) => option.value === period) ? (period as PeriodId) : "all",
  };
}

export interface ResultsSummary {
  readonly total: number;
  readonly mocks: number;
  readonly tests: number;
  readonly subjects: number;
  /** Results with written answers still to self-mark. */
  readonly marking: number;
  /** Results with marks from each source: counts of results, never marks added up. */
  readonly bySource: Readonly<Record<SourceId, number>>;
  readonly first: string | null;
  /** The first result carries its week only (study days not shared). */
  readonly firstWeekOnly: boolean;
}

/** What the shared results hold, as counts: never an overall score, average or ranking. */
export function resultsSummary(results: readonly ResultRecord[]): ResultsSummary {
  const ordered = resultsNewestFirst(results);
  return {
    total: results.length,
    mocks: results.filter((result) => result.kind === "mock").length,
    tests: results.filter((result) => result.kind === "test").length,
    subjects: new Set(results.map(resultSubject)).size,
    marking: results.filter(stillMarking).length,
    bySource: { answerKey: results.filter((result) => result.answerKey).length, selfMarked: results.filter((result) => result.selfMarked).length },
    first: ordered[ordered.length - 1]?.day ?? null,
    firstWeekOnly: ordered[ordered.length - 1]?.weekOnly === true,
  };
}

export interface ActivityDay {
  readonly day: string;
  /** The items carry their week only (study days not shared): `day` is its Monday. */
  readonly weekOnly?: true;
  readonly items: readonly string[];
}

/** Up to five completed items, newest day first, grouped by day. */
export function recentActivity(record: ChildRecord): ActivityDay[] {
  const days: { day: string; weekOnly?: true; items: string[] }[] = [];
  for (const item of [...record.activity].sort((a, b) => compareDates(b.day, a.day)).slice(0, ACTIVITY_LIMIT)) {
    const last = days[days.length - 1];
    if (last && last.day === item.day) last.items.push(item.text);
    else days.push({ day: item.day, ...(item.weekOnly ? { weekOnly: true as const } : {}), items: [item.text] });
  }
  return days;
}

/** "Studied on 3 days this week. 2 topics may need attention." Plain, never punitive. */
/** The week in a sentence, from the categories the student shares only (G21); null when it would say nothing. */
export function summarySentence(record: ChildRecord, hidden: ReadonlySet<ShareCategory> = new Set()): string | null {
  const days = record.week.studied.length;
  const studied = hidden.has("days") ? null : days === 0 ? "No study recorded this week." : `Studied on ${days} ${days === 1 ? "day" : "days"} this week.`;
  const attention = hidden.has("practice") ? 0 : attentionCount(record);
  const flagged = attention ? `${attention} ${attention === 1 ? "topic" : "topics"} may need attention.` : null;
  return [studied, flagged].filter(Boolean).join(" ") || null;
}

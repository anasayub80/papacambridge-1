import type {
  ActivityItem,
  ActivityKind,
  ChildRecord,
  CourseCompletion,
  ResourceCompletion,
  ResultRecord,
  Score,
  ShareCategory,
  SourceMarks,
  SubjectRecord,
  TopicEvidence,
} from "@/data/parent/model";
import { addDays, compareDates, type IsoDate } from "@/lib/calendar-date";
import { CATEGORY_LABELS, CATEGORY_ORDER, categoryFor, type Category } from "@/lib/progress/aggregate";

/*
 * The Parent / Guardian Portal's one derivation model: the child overview (Phase 1D.2), Progress,
 * each subject and Activity (1D.4) all read their figures from here, pure and from the scoped record
 * alone, so every page says the same thing. Topic categories use the student's own 1B.9 rules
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

export function percentOf(score: Score): number {
  return Math.round((score.earned / score.available) * 100);
}

/** "31 of 40 (78%)". */
export function scoreText(score: Score): string {
  return `${score.earned} of ${score.available} (${percentOf(score)}%)`;
}

/** The newest mock, for the key figures. */
export function latestMock(record: ChildRecord): ResultRecord | null {
  return [...record.results].filter((result) => result.kind === "mock").sort((a, b) => compareDates(b.day, a.day))[0] ?? null;
}

export function recentResults(record: ChildRecord): ResultRecord[] {
  return [...record.results].sort((a, b) => compareDates(b.day, a.day)).slice(0, RESULTS_LIMIT);
}

/**
 * The change from the earlier attempt of the same mock, within one marking source only: the
 * answer key when both attempts have key marks, otherwise self-marked when both have those.
 */
export function changeFromEarlier(result: ResultRecord): { readonly source: "answer key" | "self-marked"; readonly from: Score; readonly day: string; readonly delta: number } | null {
  const earlier = result.earlier;
  if (!earlier) return null;
  if (result.answerKey && earlier.answerKey) return { source: "answer key", from: earlier.answerKey, day: earlier.day, delta: result.answerKey.earned - earlier.answerKey.earned };
  if (result.selfMarked && earlier.selfMarked) return { source: "self-marked", from: earlier.selfMarked, day: earlier.day, delta: result.selfMarked.earned - earlier.selfMarked.earned };
  return null;
}

export interface ActivityDay {
  readonly day: string;
  readonly items: readonly string[];
}

/** Up to five completed items, newest day first, grouped by day. */
export function recentActivity(record: ChildRecord): ActivityDay[] {
  const days: { day: string; items: string[] }[] = [];
  for (const item of [...record.activity].sort((a, b) => compareDates(b.day, a.day)).slice(0, ACTIVITY_LIMIT)) {
    const last = days[days.length - 1];
    if (last && last.day === item.day) last.items.push(item.text);
    else days.push({ day: item.day, items: [item.text] });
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

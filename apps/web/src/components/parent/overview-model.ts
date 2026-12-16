import type { ChildRecord, ResultRecord, Score, ShareCategory, SourceMarks, SubjectRecord, TopicEvidence } from "@/data/parent/model";
import { addDays, compareDates } from "@/lib/calendar-date";
import { CATEGORY_LABELS, CATEGORY_ORDER, categoryFor, type Category } from "@/lib/progress/aggregate";

/*
 * The child overview's figures (Phase 1D.2), pure and from the record alone. Topic categories use
 * the student's own 1B.9 rules (`categoryFor` in lib/progress/aggregate.ts, a pure module with no
 * store): Needs practice below 50% of marks, Developing 50–74%, Stronger 75% or more, and "Not
 * enough practice yet" below three marked questions. Nothing is scored or derived only for
 * guardians (1D.1 §5): no grades, predictions, rankings or comparisons.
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

export interface SubjectView {
  readonly name: string;
  readonly code: string;
  /** Topics in each category, in the fixed order (Needs practice first). */
  readonly mix: readonly { readonly category: Category; readonly topics: number }[];
  readonly topics: number;
  /** Distinct questions marked in the subject, by source (never merged). */
  readonly answerKey: number;
  readonly selfMarked: number;
  readonly course: SubjectRecord["course"];
}

export function subjectView(subject: SubjectRecord): SubjectView {
  const topics = subject.topics.map((topic) => topicView(topic, subject));
  return {
    name: subject.name,
    code: subject.code,
    mix: CATEGORY_ORDER.map((category) => ({ category, topics: topics.filter((topic) => topic.category === category).length })).filter((part) => part.topics > 0),
    topics: topics.length,
    answerKey: subject.topics.reduce((sum, topic) => sum + (topic.answerKey?.questions ?? 0), 0),
    selfMarked: subject.topics.reduce((sum, topic) => sum + (topic.selfMarked?.questions ?? 0), 0),
    course: subject.course,
  };
}

/** "2 Stronger · 1 Developing · 2 Not enough practice yet": the bar's words. */
export function mixText(mix: SubjectView["mix"]): string {
  return mix.map((part) => `${part.topics} ${CATEGORY_LABELS[part.category]}`).join(" · ");
}

/** Topics in Needs practice with enough evidence, lowest share first, at most three. */
export function attentionTopics(record: ChildRecord): TopicView[] {
  return record.subjects
    .flatMap((subject) => subject.topics.map((topic) => topicView(topic, subject)))
    .filter((topic) => topic.category === "needs-practice")
    .sort((a, b) => (a.share ?? 0) - (b.share ?? 0) || a.name.localeCompare(b.name))
    .slice(0, ATTENTION_LIMIT);
}

/** All topics in Needs practice (the summary sentence counts them; the list shows three). */
export function attentionCount(record: ChildRecord): number {
  return record.subjects.reduce((sum, subject) => sum + subject.topics.filter((topic) => topicView(topic, subject).category === "needs-practice").length, 0);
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

import type { ChildRecord, ShareCategory } from "@/data/parent/model";

/*
 * What a student shares with one guardian (G21, approved 16 Dec 2026): the approved matrix's
 * academic rows (1D.1 §5), which the student may narrow for each guardian separately. A category the
 * student turns off is taken out of what the portal receives, so the page cannot show it by mistake,
 * and the page says "Not shared" in its place, never an empty zero. Private information (answers,
 * working, notes, highlights, study assistant conversations, the study plan, mistakes, reading and
 * search history, purchases, email, sign-in and devices) is never a category: it is not sent at all.
 */

export interface ShareCategoryInfo {
  readonly id: ShareCategory;
  readonly label: string;
  readonly detail: string;
}

export const SHARE_CATEGORIES: readonly ShareCategoryInfo[] = [
  {
    id: "practice",
    label: "Practice",
    detail: "How each topic is going, in the same words they see, and how many questions they marked",
  },
  { id: "results", label: "Mock and test results", detail: "Scores from mocks and practice tests, with answer-key and self-marked marks kept apart" },
  { id: "completion", label: "Course progress", detail: "Course lessons and videos watched, and topic notes completed" },
  { id: "days", label: "Study days", detail: "Which days they studied each week, never the time of day or how long" },
  { id: "finished", label: "What they finished", detail: "Items they completed and the day: a mock, a set of questions, a video" },
];

export const ALL_CATEGORIES: readonly ShareCategory[] = SHARE_CATEGORIES.map((category) => category.id);

/** Shown for every link while it is active, whatever the student chooses: who the child is, and their plan (G25). */
export const ALWAYS_SHOWN: readonly { readonly label: string; readonly detail: string }[] = [
  { label: "Who they are", detail: "Their name, exam board, level and subjects" },
  { label: "Their Student Plan", detail: "Which plan they hold and when its access ends" },
];

/** What never reaches a guardian, in plain words (1D.1 §5). */
export const NEVER_SHARED: readonly string[] = [
  "Their answers, working, notes and highlights",
  "Conversations with the study assistant",
  "Their study plan, mistakes list and what they read or searched",
  "Their own purchases, email address, sign-in and devices",
  "Any other parent or guardian linked to them",
];

/** The categories a link shares: everything approved unless the student narrowed it for this guardian. */
export function sharedFor(sharing: Readonly<Record<string, readonly ShareCategory[]>>, linkId: string): readonly ShareCategory[] {
  const chosen = sharing[linkId];
  return chosen ? ALL_CATEGORIES.filter((category) => chosen.includes(category)) : ALL_CATEGORIES;
}

/** The categories the student turned off for this guardian. */
export function hiddenFor(shared: readonly ShareCategory[]): ReadonlySet<ShareCategory> {
  return new Set(ALL_CATEGORIES.filter((category) => !shared.includes(category)));
}

/**
 * A child's record as the server would send it to this guardian: every category the student turned
 * off is emptied before it reaches the page (BLUEPRINT §6: a hidden category is never sent and then
 * hidden by the UI). The page reads `hidden` to say "Not shared" instead of "nothing yet".
 */
export function scopeRecord(record: ChildRecord | null, hidden: ReadonlySet<ShareCategory>): ChildRecord | null {
  if (!record || hidden.size === 0) return record;
  const days = !hidden.has("days");
  const finished = !hidden.has("finished");
  const completion = !hidden.has("completion");
  return {
    week: { start: record.week.start, studied: days ? record.week.studied : [] },
    marked: hidden.has("practice") ? { answerKey: 0, selfMarked: 0 } : record.marked,
    subjects: record.subjects.map((subject) => ({
      name: subject.name,
      code: subject.code,
      topics: hidden.has("practice") ? [] : subject.topics,
      course: completion ? subject.course : null,
      ...(completion && subject.resources ? { resources: subject.resources } : {}),
    })),
    results: hidden.has("results") ? [] : record.results,
    activity: finished ? record.activity : [],
    // Earlier weeks (1D.4) keep only what is shared: their days with "days", their counts with
    // "finished". With neither, no week is sent at all; where records begin goes with the days.
    ...(days && record.since ? { since: record.since } : {}),
    ...(record.earlier && (days || finished)
      ? { earlier: record.earlier.map((week) => ({ start: week.start, studied: days ? week.studied : [], finished: finished ? week.finished : {} })) }
      : {}),
  };
}

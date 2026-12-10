import { runningPass } from "@/data/learner-access";
import type { AccessStateId } from "@/data/pro-sessions";
import { addDays, compareDates, daysBetween, type IsoDate } from "@/lib/calendar-date";
import { subjectProgress, type TopicProgress } from "@/lib/progress/aggregate";
import { HAS_MCQ, HAS_TESTS, HAS_TOPICAL_PAPERS, hasFlag, syllabusOf, topicContent, type ProgressCatalog } from "@/lib/progress/catalog";
import { weekdayOf } from "@/lib/progress/days";
import type { Evidence } from "@/lib/progress/evidence";
import { deriveAllMistakes, isActive } from "@/lib/progress/mistakes";
import { isRestDay, type ExamGoal, type PlanSettings, type PlanTask, type TaskKind, type TaskReason } from "./model";

/*
 * The study plan generator (Phase 1B.9E): plain, deterministic rules over the student's own records,
 * no AI and no optimisation claims. The same settings, records and day always give the same plan.
 * The rules (also in docs/PRODUCT.md as reversible defaults awaiting the owner's decision):
 *
 * 1. Each subject gets a window: from its goal's start date (or today) to the day before its exam,
 *    at most 8 weeks ahead; without a goal, the next 4 weeks. Goals whose date has passed are left out.
 * 2. Nearer exams get more sessions: weight 3 within 4 weeks, 2 within 12 weeks, else 1. Sessions are
 *    shared out by a weighted round-robin, so every subject keeps getting time; when subjects are
 *    level, the one whose next task is more urgent (rule 3's order) goes first.
 * 3. Each subject's list, in order: answers waiting for marking, active mistakes (most first), then
 *    topics by category: Needs practice (lowest marks first), Developing, not studied yet (syllabus
 *    order), Not enough practice yet, and a light review of Stronger topics.
 * 4. Topics are taken two at a time and their steps alternate: learn (unread note, or video with a
 *    pass), practise (MCQ, topical questions with a pass, a custom test, or topical past papers), review
 *    (flashcards). Only resources that exist for the topic, and Pro ones only while a pass runs.
 * 5. A task is one session of the chosen length (flashcards at most 15 minutes). A full mock is
 *    planned once, in the last 3 weeks before the exam, on a day with time for all of it.
 * 6. A day never gets more than its free time, after the tasks already on it. Rest days and days
 *    off get nothing. When there is more time than tasks, a subject's tasks are spread evenly over
 *    its window (most important first) rather than crammed into the first days; a second pass then
 *    uses any time left. Whatever does not fit is counted and reported, never squeezed in.
 * 7. Tasks the student added, changed or finished are kept; nothing they already have is suggested twice.
 */

export const HORIZON_DAYS = 56;
export const NO_GOAL_DAYS = 28;
export const MOCK_WINDOW_DAYS = 21;
export const FLASHCARD_MINUTES = 15;

export interface PlanInput {
  readonly settings: PlanSettings;
  readonly catalog: ProgressCatalog;
  readonly evidence: Evidence;
  readonly access: AccessStateId;
  readonly today: IsoDate;
  readonly now: number;
  /** Tasks to keep as they are: they use up their day's time and are not suggested again. */
  readonly keep: readonly PlanTask[];
}

export interface SubjectPlanInfo {
  readonly subjectKey: string;
  readonly goal: ExamGoal | null;
  readonly from: IsoDate | null;
  readonly to: IsoDate | null;
  readonly weight: number;
  /** Suggested tasks, and how many found a day. */
  readonly suggested: number;
  readonly placed: number;
  /** Why the subject has no window, or a note on its mock. */
  readonly note: string | null;
}

export interface Generation {
  readonly tasks: readonly PlanTask[];
  readonly span: { readonly from: IsoDate; readonly to: IsoDate } | null;
  readonly subjects: readonly SubjectPlanInfo[];
  /** Free minutes in the span (after kept tasks) and the minutes newly planned. */
  readonly free: number;
  readonly planned: number;
  readonly unplaced: readonly { readonly subjectKey: string; readonly count: number }[];
}

interface Item {
  readonly kind: TaskKind;
  readonly topicId: string | null;
  readonly resourceId: string | null;
  readonly title: string;
  readonly minutes: number;
  readonly reason: TaskReason;
}

/** The subject's preparation window and weight (rule 1 and 2). */
export function subjectWindow(subjectKey: string, goals: readonly ExamGoal[], today: IsoDate): Pick<SubjectPlanInfo, "goal" | "from" | "to" | "weight" | "note"> {
  const own = goals.filter((goal) => goal.subjectKey === subjectKey).sort((a, b) => compareDates(a.examDate, b.examDate));
  const goal = own.find((g) => compareDates(g.examDate, today) > 0) ?? null;
  if (own.length && !goal) return { goal: own[own.length - 1]!, from: null, to: null, weight: 0, note: "The exam date has passed, so nothing new is planned for it." };
  const last = addDays(today, (goal ? HORIZON_DAYS : NO_GOAL_DAYS) - 1);
  const from = goal && compareDates(goal.startDate, today) > 0 ? goal.startDate : today;
  const to = goal && compareDates(addDays(goal.examDate, -1), last) < 0 ? addDays(goal.examDate, -1) : last;
  if (compareDates(from, to) > 0) return { goal, from: null, to: null, weight: 0, note: "Preparation starts after the 8 weeks planned now." };
  const away = goal ? daysBetween(today, goal.examDate) : Infinity;
  return { goal, from, to, weight: away <= 28 ? 3 : away <= 84 ? 2 : 1, note: null };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A subject's suggested tasks, in priority order (rules 3 to 5). */
export function subjectItems(subjectKey: string, input: Pick<PlanInput, "catalog" | "evidence" | "access" | "settings">): Item[] {
  const { catalog, evidence, access } = input;
  const session = input.settings.availability.sessionMinutes;
  const pro = runningPass(access);
  const answers = evidence.answers.filter((a) => a.subjectKey === subjectKey);
  const progress = subjectProgress(answers, catalog, subjectKey);
  if (!syllabusOf(catalog, subjectKey)) return [];
  const activity = evidence.activity.filter((a) => a.subjectKey === subjectKey);
  const studied = new Set<string>([...progress.topics.filter((t) => t.answers > 0).map((t) => t.id), ...activity.flatMap((a) => (a.topicId ? [a.topicId] : []))]);
  const notesDone = new Set(activity.filter((a) => a.kind === "note" && a.complete).map((a) => a.topicId));
  const videosDone = new Set(activity.filter((a) => a.kind === "video" && a.complete).map((a) => a.ref));
  const items: Item[] = [];

  // Answers waiting for marking, from mock exams and tests (their results page marks them).
  const pending = new Map<string, number>();
  for (const answer of answers) if (answer.state === "pending" && (answer.origin === "mock" || answer.origin === "custom" || answer.origin === "retry")) pending.set(answer.attemptId, (pending.get(answer.attemptId) ?? 0) + 1);
  for (const [attemptId, count] of pending) {
    const sitting = evidence.sittings.find((s) => s.id === attemptId);
    if (!sitting) continue;
    items.push({ kind: "results", topicId: null, resourceId: attemptId, title: `Mark ${plural(count, "answer")} in ${sitting.title}`.slice(0, 120), minutes: session, reason: "marking" });
  }

  // Active mistakes, most first.
  const mistakes = new Map<string, number>();
  for (const mistake of deriveAllMistakes(answers).mistakes.filter(isActive)) mistakes.set(mistake.topicId, (mistakes.get(mistake.topicId) ?? 0) + 1);
  const topicName = new Map(progress.topics.map((t) => [t.id, t] as const));
  [...mistakes.entries()]
    .sort((a, b) => b[1] - a[1] || (topicName.get(a[0])?.order ?? 0) - (topicName.get(b[0])?.order ?? 0))
    .forEach(([topicId, count]) => {
      const topic = topicName.get(topicId);
      if (topic) items.push({ kind: "mistakes", topicId, resourceId: null, title: `Retry ${plural(count, "mistake")} in ${topic.name}`, minutes: session, reason: "mistakes" });
    });

  // Topics by category, then their steps.
  const byShare = (a: TopicProgress, b: TopicProgress) => (a.share ?? 0) - (b.share ?? 0) || a.order - b.order;
  const groups: [TaskReason, TopicProgress[]][] = [
    ["needs-practice", progress.topics.filter((t) => t.category === "needs-practice").sort(byShare)],
    ["developing", progress.topics.filter((t) => t.category === "developing").sort(byShare)],
    ["unstudied", progress.topics.filter((t) => t.category === "insufficient" && !studied.has(t.id))],
    ["insufficient", progress.topics.filter((t) => t.category === "insufficient" && studied.has(t.id))],
    ["review", progress.topics.filter((t) => t.category === "stronger").sort(byShare)],
  ];
  for (const [reason, topics] of groups) {
    const steps = topics.map((topic) => topicSteps(topic, reason)).filter((list) => list.length);
    for (let i = 0; i < steps.length; i += 2) {
      const pair = steps.slice(i, i + 2);
      const longest = Math.max(...pair.map((list) => list.length));
      for (let step = 0; step < longest; step++) for (const list of pair) if (list[step]) items.push(list[step]!);
    }
  }
  return items;

  function topicSteps(topic: TopicProgress, reason: TaskReason): Item[] {
    const content = topicContent(catalog, subjectKey, topic.id);
    const item = (kind: TaskKind, title: string, resourceId: string | null = null, minutes = session): Item => ({ kind, topicId: topic.id, resourceId, title, minutes, reason });
    let learn: Item | null = null;
    if (content.note && !notesDone.has(topic.id)) learn = item("notes", `Read the ${topic.name} note`, content.note.id);
    else if (pro && content.video && !videosDone.has(content.video.id)) learn = item("video", `Watch the ${topic.name} video`, content.video.id);
    let practise: Item | null = null;
    if (content.mcq && hasFlag(catalog, subjectKey, HAS_MCQ)) practise = item("mcq", `Practise ${topic.name} MCQs`);
    else if (pro && content.written) practise = item("questions", `Answer ${topic.name} questions`);
    else if (hasFlag(catalog, subjectKey, HAS_TESTS) && (content.mcq || content.written)) practise = item("test", `Custom test on ${topic.name}`);
    else if (hasFlag(catalog, subjectKey, HAS_TOPICAL_PAPERS)) practise = item("papers", `${topic.name} topical past papers`);
    const review = content.deck ? item("flashcards", `Review ${topic.name} flashcards`, content.deck.id, Math.min(FLASHCARD_MINUTES, session)) : null;
    const steps =
      reason === "needs-practice" ? [learn, practise, review] : reason === "developing" ? [practise, review] : reason === "unstudied" ? [learn, practise] : reason === "insufficient" ? [practise] : [review];
    return steps.filter((step): step is Item => step !== null);
  }
}

const sameWork = (a: { kind: TaskKind; topicId: string | null; resourceId: string | null }, b: { kind: TaskKind; topicId: string | null; resourceId: string | null }) =>
  a.kind === b.kind && a.topicId === b.topicId && (a.kind !== "results" && a.kind !== "mock" ? true : a.resourceId === b.resourceId);

/** Builds the plan's suggested tasks from today (rules 1 to 7). */
export function generatePlan(input: PlanInput): Generation {
  const { settings, today, now, keep, catalog, evidence } = input;
  const { availability } = settings;
  const subjects = settings.subjects.filter((key, index, all) => all.indexOf(key) === index);

  const infos = subjects.map((subjectKey) => {
    const window = subjectWindow(subjectKey, settings.goals, today);
    const kept = keep.filter((task) => task.subjectKey === subjectKey);
    const items = window.from ? subjectItems(subjectKey, input).filter((item) => !kept.some((task) => sameWork(task, { ...item }))) : [];
    return { subjectKey, ...window, items, total: items.length, placed: 0, suggested: items.length, current: 0, mockNote: null as string | null };
  });

  const windows = infos.filter((info) => info.from && info.to);
  if (!windows.length) {
    return { tasks: [], span: null, subjects: infos.map(toInfo), free: 0, planned: 0, unplaced: [] };
  }
  const from = windows.map((info) => info.from!).sort(compareDates)[0]!;
  const to = windows.map((info) => info.to!).sort(compareDates).at(-1)!;
  const days: IsoDate[] = [];
  for (let day = from; compareDates(day, to) <= 0; day = addDays(day, 1)) days.push(day);

  // Free time per day, after the tasks being kept (rule 6).
  const free = new Map<string, number>();
  for (const day of days) {
    const base = isRestDay(availability, weekdayOf(day), day) ? 0 : (availability.week[weekdayOf(day)] ?? 0);
    const used = keep.filter((task) => task.day === day).reduce((sum, task) => sum + task.minutes, 0);
    free.set(day, Math.max(0, base - used));
  }
  const totalFree = [...free.values()].reduce((sum, minutes) => sum + minutes, 0);

  const tasks: PlanTask[] = [];
  const place = (info: (typeof infos)[number], item: Item, day: IsoDate) => {
    tasks.push({
      id: `p${now.toString(36)}-${tasks.length.toString(36)}`,
      day,
      subjectKey: info.subjectKey,
      topicId: item.topicId,
      kind: item.kind,
      resourceId: item.resourceId,
      title: item.title,
      minutes: item.minutes,
      origin: "plan",
      reason: item.reason,
      addedAt: now,
      doneAt: null,
    });
    free.set(day, (free.get(day) ?? 0) - item.minutes);
    info.placed += 1;
  };

  // One full mock per subject with a goal, late in its window, on a day with time for all of it (rule 5).
  for (const info of windows) {
    if (!info.goal) continue;
    const mocks = catalog.subjects[info.subjectKey]?.mocks ?? [];
    const mock = mocks.find((m) => m.minutes > 0 && !evidence.sittings.some((s) => s.ref === m.id) && !keep.some((t) => t.kind === "mock" && t.resourceId === m.id));
    if (!mock) continue;
    info.suggested += 1;
    const earliest = addDays(info.goal.examDate, -MOCK_WINDOW_DAYS);
    const day = days
      .filter((d) => compareDates(d, info.from!) >= 0 && compareDates(d, info.to!) <= 0 && compareDates(d, earliest) >= 0)
      .reverse()
      .find((d) => (free.get(d) ?? 0) >= mock.minutes && !tasks.some((t) => t.day === d && t.kind === "mock"));
    const item: Item = { kind: "mock", topicId: null, resourceId: mock.id, title: mock.title, minutes: mock.minutes, reason: "mock" };
    if (day) place(info, item, day);
    else info.mockNote = `${mock.title} takes ${mock.minutes} minutes in one sitting; no day in the last 3 weeks before the exam has that much free time.`;
  }

  // Rule 3's order across subjects, for ties in the round-robin.
  const URGENCY: readonly TaskReason[] = ["marking", "mistakes", "needs-practice", "developing", "unstudied", "insufficient", "review", "mock"];
  const urgency = (reason: TaskReason) => URGENCY.indexOf(reason);

  // Sessions, day by day, shared by weighted round-robin (rules 2 and 6). The first pass keeps each
  // subject to an even pace through its window; the second uses whatever time is left.
  const taken = (info: (typeof infos)[number]) => info.total - info.items.length;
  const pace = (info: (typeof infos)[number], day: IsoDate) => Math.ceil((info.total * (daysBetween(info.from!, day) + 1)) / (daysBetween(info.from!, info.to!) + 1));
  for (const paced of [true, false]) {
    for (const day of days) {
      for (;;) {
        const left = free.get(day) ?? 0;
        const ready = windows.filter(
          (info) =>
            compareDates(day, info.from!) >= 0 &&
            compareDates(day, info.to!) <= 0 &&
            info.items.length &&
            info.items[0]!.minutes <= left &&
            (!paced || taken(info) < pace(info, day)),
        );
        if (!ready.length) break;
        const total = ready.reduce((sum, info) => sum + info.weight, 0);
        for (const info of ready) info.current += info.weight;
        const pick = ready.reduce((best, info) =>
          info.current > best.current || (info.current === best.current && urgency(info.items[0]!.reason) < urgency(best.items[0]!.reason)) ? info : best,
        );
        pick.current -= total;
        place(pick, pick.items.shift()!, day);
      }
    }
  }

  const unplaced = infos.filter((info) => info.items.length).map((info) => ({ subjectKey: info.subjectKey, count: info.items.length }));
  const planned = tasks.reduce((sum, task) => sum + task.minutes, 0);
  return { tasks: tasks.sort((a, b) => compareDates(a.day, b.day)), span: { from, to }, subjects: infos.map(toInfo), free: totalFree, planned, unplaced };

  function toInfo(info: (typeof infos)[number]): SubjectPlanInfo {
    return { subjectKey: info.subjectKey, goal: info.goal, from: info.from, to: info.to, weight: info.weight, suggested: info.suggested, placed: info.placed, note: info.note ?? info.mockNote };
  }
}

/** The tasks a replan keeps: finished ones and the student's own. Everything else is suggested afresh. */
export function tasksToKeep(tasks: readonly PlanTask[], isDone: (task: PlanTask) => boolean): PlanTask[] {
  return tasks.filter((task) => task.origin === "manual" || isDone(task));
}

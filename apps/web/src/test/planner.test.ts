import { beforeAll, describe, expect, it } from "vitest";
import { buildProgressCatalog } from "@/data/progress-catalog";
import { addDays, type IsoDate } from "@/lib/calendar-date";
import { generatePlan, subjectWindow, tasksToKeep, type PlanInput } from "@/lib/planner/generate";
import { daysToGo, sessionOptions, sortGoals, validateGoal } from "@/lib/planner/goals";
import { taskLink } from "@/lib/planner/links";
import { emptyPlan, isTask, planRecords, type ExamGoal, type PlanSettings, type PlanTask } from "@/lib/planner/model";
import { completion, recordCompletion } from "@/lib/planner/verify";
import { syllabusOf, topicContent, type ProgressCatalog } from "@/lib/progress/catalog";
import { weekdayOf } from "@/lib/progress/days";
import type { ActivityRecord, AnswerRecord, Evidence } from "@/lib/progress/evidence";
import { sampleEvidence } from "@/lib/progress/sample-scenarios";

/*
 * Phase 1B.9E/F: the study plan generator, completion from records, exam goal dates and the plan
 * record. Calendar days are fixed ISO days (a Monday); instants are relative to Date.now().
 */

const PHYSICS = "caie/igcse/physics-0625";
const MATHS = "caie/igcse/mathematics-0580";
const TODAY = "2027-03-01" as IsoDate; // a Monday
const NOW = Date.now();
const EMPTY: Evidence = { answers: [], activity: [], sittings: [] };
let catalog: ProgressCatalog;

beforeAll(async () => {
  catalog = await buildProgressCatalog();
}, 120_000);

function settings(change: Partial<PlanSettings> & { week?: number[]; session?: number; off?: IsoDate[] } = {}): PlanSettings {
  return {
    subjects: change.subjects ?? [PHYSICS, MATHS],
    goals: change.goals ?? [],
    availability: { week: change.week ?? [60, 60, 60, 60, 60, 90, 0], sessionMinutes: change.session ?? 30, unavailable: change.off ?? [] },
  };
}

function input(change: Partial<PlanInput> = {}): PlanInput {
  return {
    settings: settings(),
    catalog,
    evidence: sampleEvidence("sample", "guest", [PHYSICS, MATHS], catalog, NOW),
    access: "free",
    today: TODAY,
    now: NOW,
    keep: [],
    ...change,
  };
}

function goal(subjectKey: string, examIn: number, startIn = 0): ExamGoal {
  return { id: `g-${subjectKey}-${examIn}`, subjectKey, session: "May June 2027", examDate: addDays(TODAY, examIn), startDate: addDays(TODAY, startIn), note: "" };
}

function task(change: Partial<PlanTask>): PlanTask {
  return { id: "t1", day: TODAY, subjectKey: PHYSICS, topicId: null, kind: "own", resourceId: null, title: "A task", minutes: 30, origin: "manual", reason: null, addedAt: NOW, doneAt: null, ...change };
}

const minutesOn = (tasks: readonly PlanTask[], day: string) => tasks.filter((t) => t.day === day).reduce((sum, t) => sum + t.minutes, 0);

describe("study plan generation", () => {
  it("never plans more than a day's free time, and nothing on rest days or days off", () => {
    const off = addDays(TODAY, 3);
    const plan = generatePlan(input({ settings: settings({ week: [45, 30, 0, 60, 20, 90, 0], off: [off] }) }));
    expect(plan.tasks.length).toBeGreaterThan(5);
    expect(plan.span).toEqual({ from: TODAY, to: addDays(TODAY, 27) });
    for (let day = TODAY; day <= plan.span!.to; day = addDays(day, 1)) {
      const allowed = day === off ? 0 : [45, 30, 0, 60, 20, 90, 0][weekdayOf(day)]!;
      expect(minutesOn(plan.tasks, day), day).toBeLessThanOrEqual(allowed);
    }
    expect(plan.planned).toBeLessThanOrEqual(plan.free);
  });

  it("gives the same plan for the same settings, records and day", () => {
    expect(generatePlan(input()).tasks).toEqual(generatePlan(input()).tasks);
  });

  it("starts with answers to mark and mistakes, and suggests no Pro resource without a pass", () => {
    const plan = generatePlan(input());
    const physics = plan.tasks.filter((t) => t.subjectKey === PHYSICS);
    expect(["results", "mistakes"]).toContain(physics[0]!.kind);
    expect(plan.tasks.some((t) => t.kind === "video" || t.kind === "questions")).toBe(false);
    // Every task names a real topic of the subject's syllabus (or none: marking, mocks).
    for (const t of plan.tasks) if (t.topicId) expect(syllabusOf(catalog, t.subjectKey)!.topics.some((topic) => topic.id === t.topicId)).toBe(true);
    // Needs practice comes before topics not studied yet.
    const reasons = physics.map((t) => t.reason);
    const firstUnstudied = reasons.indexOf("unstudied");
    if (firstUnstudied >= 0) expect(reasons.indexOf("needs-practice")).toBeLessThan(firstUnstudied);
  });

  it("plans inside each goal's window, weights near exams, and leaves out passed exams", () => {
    const plan = generatePlan(input({ settings: settings({ goals: [goal(PHYSICS, 20), goal(MATHS, -3)] }) }));
    const physics = plan.subjects.find((s) => s.subjectKey === PHYSICS)!;
    const maths = plan.subjects.find((s) => s.subjectKey === MATHS)!;
    expect(physics.weight).toBe(3);
    expect(physics.to).toBe(addDays(TODAY, 19));
    expect(maths.from).toBeNull();
    expect(maths.note).toMatch(/passed/);
    expect(plan.tasks.every((t) => t.subjectKey === PHYSICS && t.day < addDays(TODAY, 20))).toBe(true);
  });

  it("waits for the goal's start date", () => {
    const plan = generatePlan(input({ settings: settings({ subjects: [PHYSICS], goals: [goal(PHYSICS, 40, 10)] }) }));
    expect(plan.tasks.length).toBeGreaterThan(0);
    expect(plan.tasks.every((t) => t.day >= addDays(TODAY, 10))).toBe(true);
    const later = subjectWindow(PHYSICS, [goal(PHYSICS, 200, 120)], TODAY);
    expect(later.from).toBeNull();
  });

  it("spreads tasks through the window when there is more time than tasks", () => {
    const plan = generatePlan(input({ settings: settings({ subjects: [PHYSICS], goals: [goal(PHYSICS, 42)], week: [240, 240, 240, 240, 240, 240, 240] }) }));
    const days = new Set(plan.tasks.map((t) => t.day));
    expect(plan.unplaced).toEqual([]);
    expect(plan.tasks.length).toBeGreaterThan(5);
    // Never more than one task's worth ahead of an even pace: the last task is in the last week.
    expect([...days].sort().at(-1)! >= addDays(TODAY, 42 - 8)).toBe(true);
    expect(Math.max(...[...days].map((d) => plan.tasks.filter((t) => t.day === d).length))).toBeLessThanOrEqual(2);
  });

  it("reports what does not fit instead of squeezing it in", () => {
    const plan = generatePlan(input({ settings: settings({ week: [30, 0, 0, 0, 0, 0, 0] }) }));
    expect(plan.unplaced.reduce((sum, u) => sum + u.count, 0)).toBeGreaterThan(0);
    expect(plan.planned).toBeLessThanOrEqual(plan.free);
    expect(new Set(plan.tasks.map((t) => weekdayOf(t.day)))).toEqual(new Set([0]));
  });

  it("keeps the student's own tasks, counts their time and doesn't suggest the same work twice", () => {
    const first = generatePlan(input()).tasks.find((t) => t.kind === "mcq")!;
    const own = task({ id: "mine", subjectKey: first.subjectKey, topicId: first.topicId, kind: "mcq", minutes: 60, title: "My MCQs" });
    const plan = generatePlan(input({ keep: [own] }));
    expect(minutesOn(plan.tasks, TODAY)).toBe(0);
    expect(plan.tasks.some((t) => t.kind === "mcq" && t.topicId === first.topicId)).toBe(false);
    expect(tasksToKeep([own, { ...first, doneAt: null }, { ...first, id: "done", doneAt: NOW }], (t) => t.doneAt !== null).map((t) => t.id)).toEqual(["mine", "done"]);
  });

  it("plans a full mock in the last 3 weeks, on a day with time for all of it", () => {
    const subjectKey = Object.keys(catalog.subjects).find((key) => catalog.subjects[key]!.mocks?.some((m) => m.minutes > 0))!;
    expect(subjectKey).toBeDefined();
    const mock = catalog.subjects[subjectKey]!.mocks!.find((m) => m.minutes > 0)!;
    const roomy = generatePlan(input({ evidence: EMPTY, settings: settings({ subjects: [subjectKey], goals: [goal(subjectKey, 40)], week: [0, 0, 0, 0, 0, 300, 0] }) }));
    const planned = roomy.tasks.find((t) => t.kind === "mock")!;
    expect(planned.resourceId).toBe(mock.id);
    expect(planned.minutes).toBe(mock.minutes);
    expect(weekdayOf(planned.day)).toBe(5);
    expect(planned.day >= addDays(TODAY, 40 - 21)).toBe(true);
    const short = Array.from({ length: 7 }, () => mock.minutes - 5);
    const tight = generatePlan(input({ evidence: EMPTY, settings: settings({ subjects: [subjectKey], goals: [goal(subjectKey, 40)], week: short }) }));
    expect(tight.tasks.some((t) => t.kind === "mock")).toBe(false);
    expect(tight.subjects[0]!.note).toMatch(/minutes in one sitting/);
  });
});

/* ---------- Completion ---------- */

function topicWith(test: (content: ReturnType<typeof topicContent>) => boolean): { subjectKey: string; topicId: string } {
  for (const [subjectKey, subject] of Object.entries(catalog.subjects)) {
    for (const [topicId, content] of Object.entries(subject.topics ?? {})) if (test(content)) return { subjectKey, topicId };
  }
  throw new Error("no topic");
}

function answerIn(subjectKey: string, topicId: string, questionId: string, at: number, change: Partial<AnswerRecord> = {}): AnswerRecord {
  return {
    owner: "guest",
    subjectKey,
    syllabusVersion: syllabusOf(catalog, subjectKey)!.id,
    topicId,
    subtopicId: null,
    questionId,
    contentVersion: "v1",
    kind: "mcq",
    attemptId: "a1",
    origin: "mcq-practice",
    at,
    state: "marked",
    source: "mcq-key",
    marks: 1,
    max: 1,
    revealed: false,
    href: null,
    ...change,
  };
}

describe("plan order across subjects", () => {
  it("puts the most urgent task first when subjects are level, whatever their list order", () => {
    const topicId = syllabusOf(catalog, PHYSICS)!.topics[0]!.id;
    const pending = answerIn(PHYSICS, topicId, "w1", NOW - 60_000, { kind: "structured", origin: "custom", attemptId: "t1", state: "pending", source: null, marks: null, max: 4 });
    const evidence: Evidence = { answers: [pending], activity: [], sittings: [{ id: "t1", subjectKey: PHYSICS, origin: "custom", title: "A test", at: NOW - 60_000, paper: false, href: "/x", ref: null }] };
    const plan = generatePlan(input({ settings: settings({ subjects: [MATHS, PHYSICS] }), evidence }));
    expect(plan.tasks[0]).toMatchObject({ subjectKey: PHYSICS, kind: "results", day: TODAY });
  });
});

describe("task completion", () => {
  it("counts a note only when that topic's note is completed after the task was added", () => {
    const where = topicWith((c) => Boolean(c.note));
    const t = task({ kind: "notes", subjectKey: where.subjectKey, topicId: where.topicId, origin: "plan" });
    const note = (at: number, complete = true): ActivityRecord => ({ kind: "note", subjectKey: where.subjectKey, topicId: where.topicId, ref: "n", title: "Note", at, complete, done: 3, total: 3, href: null });
    expect(recordCompletion(t, { ...EMPTY, activity: [note(NOW + 1000)] }, catalog)?.by).toBe("records");
    expect(recordCompletion(t, { ...EMPTY, activity: [note(NOW - 1000)] }, catalog)).toBeNull();
    expect(recordCompletion(t, { ...EMPTY, activity: [note(NOW + 1000, false)] }, catalog)).toBeNull();
    expect(recordCompletion({ ...t, topicId: "other.topic" }, { ...EMPTY, activity: [note(NOW + 1000)] }, catalog)).toBeNull();
  });

  it("counts MCQ practice only in the task's topic, once enough answers are in", () => {
    const where = topicWith((c) => (c.mcq ?? 0) >= 5);
    const t = task({ kind: "mcq", subjectKey: where.subjectKey, topicId: where.topicId, origin: "plan" });
    const answers = (n: number, topicId = where.topicId) => Array.from({ length: n }, (_, i) => answerIn(where.subjectKey, topicId, `q${i}`, NOW + 1000 + i));
    expect(recordCompletion(t, { ...EMPTY, answers: answers(5) }, catalog)?.by).toBe("records");
    expect(recordCompletion(t, { ...EMPTY, answers: answers(4) }, catalog)).toBeNull();
    expect(recordCompletion(t, { ...EMPTY, answers: answers(5, "another.topic") }, catalog)).toBeNull();
    expect(recordCompletion(t, { ...EMPTY, answers: answers(5).map((a) => ({ ...a, state: "unanswered" as const })) }, catalog)).toBeNull();
  });

  it("shows a tick as the student's own, and marking tasks done once nothing is pending", () => {
    expect(completion(task({ doneAt: NOW + 5 }), EMPTY, catalog)).toEqual({ by: "you", at: NOW + 5 });
    expect(completion(task({}), EMPTY, catalog)).toBeNull();
    const results = task({ kind: "results", resourceId: "attempt-1", origin: "plan" });
    const pending = answerIn(PHYSICS, "x", "q1", NOW, { attemptId: "attempt-1", origin: "mock", state: "pending", source: null, marks: 0 });
    expect(recordCompletion(results, { ...EMPTY, answers: [pending] }, catalog)).toBeNull();
    expect(recordCompletion(results, { ...EMPTY, answers: [{ ...pending, state: "marked", source: "self" }] }, catalog)?.by).toBe("records");
  });

  it("keeps Pro tasks after a pass ends, offering what is open instead", () => {
    const where = topicWith((c) => Boolean(c.video));
    const t = task({ kind: "video", subjectKey: where.subjectKey, topicId: where.topicId, resourceId: topicContent(catalog, where.subjectKey, where.topicId).video!.id });
    expect(taskLink(t, catalog, "active", null).status).toBe("open");
    expect(taskLink(t, catalog, "expired", null).status).toBe("pro");
    expect(taskLink(task({ kind: "own" }), catalog, "active", null).status).toBe("none");
  });
});

/* ---------- Goals and the record ---------- */

describe("exam goals and the plan record", () => {
  const draft = { subjectKey: PHYSICS, session: "May June 2028", note: "" };

  it("accepts real future days only, including 29 February in leap years", () => {
    expect(validateGoal({ ...draft, examDate: "2028-02-29", startDate: "2027-03-02" }, TODAY)).toEqual({});
    expect(validateGoal({ ...draft, examDate: "2027-02-29", startDate: "2027-03-02" }, TODAY).examDate).toMatch(/real date/);
    expect(validateGoal({ ...draft, examDate: "2027-13-01", startDate: "2027-03-02" }, TODAY).examDate).toMatch(/real date/);
    expect(validateGoal({ ...draft, examDate: "2027-02-20", startDate: "2027-02-01" }, TODAY).examDate).toMatch(/after today/);
    expect(validateGoal({ ...draft, examDate: "2027-05-14", startDate: "2027-05-20" }, TODAY).startDate).toMatch(/before the exam/);
    expect(validateGoal({ ...draft, examDate: "", startDate: "2027-03-02" }, TODAY).examDate).toMatch(/Enter/);
  });

  it("counts calendar days to the exam across leap days, and says when a date has passed", () => {
    expect(daysToGo("2028-03-01", "2028-02-28" as IsoDate)).toEqual({ days: 2, label: "In 2 days", past: false });
    expect(daysToGo("2027-03-01", "2027-02-28" as IsoDate).label).toBe("Tomorrow");
    expect(daysToGo("2027-03-01", TODAY).label).toBe("Today");
    expect(daysToGo("2027-02-26", TODAY)).toEqual({ days: -3, label: "Passed 3 days ago", past: true });
    expect(sortGoals([goal(PHYSICS, -3), goal(MATHS, 30), goal(PHYSICS, 10)], TODAY).map((g) => g.examDate)).toEqual([addDays(TODAY, 10), addDays(TODAY, 30), addDays(TODAY, -3)]);
    expect(sessionOptions([["February March", 3], ["May June", 6], ["October November", 11]], "2027-06-30" as IsoDate)).toEqual([
      "May June 2027",
      "October November 2027",
      "February March 2028",
      "May June 2028",
      "October November 2028",
      "February March 2029",
      "May June 2029",
      "October November 2029",
    ]);
  });

  it("rejects malformed records and keeps one plan per owner", () => {
    expect(isTask(task({}))).toBe(true);
    expect(isTask(task({ minutes: 0 }))).toBe(false);
    expect(isTask(task({ day: "2027-02-30" as IsoDate }))).toBe(false);
    expect(isTask({ ...task({}), kind: "lesson" })).toBe(false);
    expect(isTask(task({ title: "   " }))).toBe(false);
    expect(planRecords.parse("{not json")).toEqual([]);
    const plan = emptyPlan("guest", settings(), NOW);
    const raw = JSON.stringify({ v: 1, items: [plan, { ...plan, owner: "account:x" }, { ...plan, version: 2 }] });
    expect(planRecords.parse(raw).map((p) => p.owner)).toEqual(["guest", "account:x"]);
  });
});

describe("plan owners", () => {
  it("keeps each sample scenario's plan apart from the student's own", async () => {
    const { planOwner } = await import("@/lib/planner/model");
    expect(planOwner("acct:1", null)).toBe("acct:1");
    expect(planOwner("acct:1", "sample")).toBe("acct:1~sample");
    expect(planOwner("acct:1", "early")).toBe("acct:1~early");
  });
});

describe("development-only sample progress", () => {
  it("is gated by the literal production check wherever its text is shown", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
    expect(read("components/progress/parts.tsx")).toMatch(/if \(process\.env\.PC_FIXTURES !== "1" \|\| !scenario\) return null;/);
    expect(read("components/planner/workspace.tsx")).toMatch(/process\.env\.PC_FIXTURES === "1" && env\.sample \?/);
    expect(read("lib/progress/use-progress.ts")).toMatch(/process\.env\.PC_FIXTURES === "1" && \(fixtures\.progress === "sample"/);
  });
});

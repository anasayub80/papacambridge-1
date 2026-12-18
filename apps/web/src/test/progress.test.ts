import { beforeAll, describe, expect, it } from "vitest";
import { findMock } from "@/data/assessment/mocks";
import { loadSchemes } from "@/data/learning/schemes";
import { buildProgressCatalog } from "@/data/progress-catalog";
import { createExamAttempt, setAnswer, submit, withAutoMarks, withSelfMark, type ExamAttempt } from "@/lib/assessment/attempt";
import { autoMarksFrom } from "@/lib/assessment/results";
import type { PracticeSession, QuestionAttempt } from "@/lib/learning/records";
import type { McqAttempt, Outcome } from "@/lib/mcq/attempt";
import { deriveMistakes } from "@/lib/mcq/progress";
import {
  categoryFor,
  compareAttempts,
  filterAnswers,
  isImproving,
  MIN_QUESTIONS,
  snapshot,
  subjectProgress,
  weeklyMarks,
  chartable,
} from "@/lib/progress/aggregate";
import { flatSubtopics, mcqSubtopic, syllabusOf, type ProgressCatalog } from "@/lib/progress/catalog";
import { dayStart, formatMinutes, localDay, minutesInWords, weekDays, weekStart, weekdayOf } from "@/lib/progress/days";
import { collectEvidence, examAnswers, mcqAnswers, topicalAnswers, type AnswerRecord } from "@/lib/progress/evidence";
import { deriveAllMistakes, filterAllMistakes } from "@/lib/progress/mistakes";
import { sampleEvidence } from "@/lib/progress/sample-scenarios";

/*
 * Phase 1B.9A: progress evidence, topic snapshots, categories, trends and the unified mistakes rule.
 * Times are relative to Date.now(), never fixed dates (except the calendar-day helpers).
 */

const PHYSICS = "caie/igcse/physics-0625";
const T0 = Date.now();
const MIN = 60_000;
const DAY = 86_400_000;
let catalog: ProgressCatalog;

beforeAll(async () => {
  catalog = await buildProgressCatalog();
}, 120_000);

/* ---------- Fixtures ---------- */

function mcqAttempt(id: string, at: number, outcomes: Record<string, Outcome>, extra: Partial<McqAttempt> = {}): McqAttempt {
  const perQuestion = Object.fromEntries(
    Object.entries(outcomes).map(([questionId, outcome]) => [
      questionId,
      { outcome, selected: outcome === "unanswered" ? null : "A", correct: "A", marks: outcome === "correct" ? 1 : 0, max: 1, topicId: "physics.motion", retried: false },
    ]),
  );
  return {
    v: 1,
    id,
    owner: "guest",
    subjectKey: PHYSICS,
    title: "Test attempt",
    source: { kind: "mistakes" },
    paperId: null,
    contentVersion: "v1",
    questionIds: Object.keys(outcomes),
    mode: "practice",
    createdAt: at,
    updatedAt: at,
    status: "submitted",
    submittedAt: at,
    result: { perQuestion },
    ...extra,
  } as unknown as McqAttempt;
}

function answer(questionId: string, at: number, marks: number | "pending" | "unanswered" | "revealed", extra: Partial<AnswerRecord> = {}): AnswerRecord {
  const state = marks === "pending" ? "pending" : marks === "unanswered" ? "unanswered" : "marked";
  return {
    owner: "guest",
    subjectKey: PHYSICS,
    syllabusVersion: "sample/physics/v1",
    topicId: "physics.motion",
    subtopicId: null,
    questionId,
    contentVersion: "v1",
    kind: "mcq",
    attemptId: `a${at}`,
    origin: "mcq-practice",
    at,
    state,
    source: state === "marked" ? "mcq-key" : null,
    marks: state !== "marked" ? null : marks === "revealed" ? 0 : (marks as number),
    max: 1,
    revealed: marks === "revealed",
    href: null,
    ...extra,
  };
}

const QA = (score: number | null, extra: Partial<QuestionAttempt> = {}): QuestionAttempt => ({
  answers: { a: { text: "x" } },
  reviewed: true,
  awarded: {},
  score,
  max: 4,
  flagged: false,
  skipped: false,
  rough: "",
  history: [],
  updatedAt: T0,
  ...extra,
});

/* ---------- Catalog ---------- */

describe("progress catalog", () => {
  it("covers every subject with its syllabus version, and maps MCQ questions to subtopics", () => {
    expect(Object.keys(catalog.subjects)).toHaveLength(932); // the real catalogue, 18 Dec 2026
    const syllabus = syllabusOf(catalog, PHYSICS)!;
    expect(syllabus.id).toBe("sample/physics/v1");
    expect(flatSubtopics(syllabus).length).toBeGreaterThan(syllabus.topics.length);
    const [paperId, codes] = Object.entries(catalog.mcq).find(([id]) => id.startsWith(PHYSICS))!;
    const number = [...codes].findIndex((code) => code !== "-") + 1;
    const subtopic = mcqSubtopic(catalog, PHYSICS, `${paperId}#${number}`);
    expect(subtopic).toMatch(/^physics\./);
    expect(mcqSubtopic(catalog, PHYSICS, `${paperId}#999`)).toBeNull();
    expect(mcqSubtopic(catalog, PHYSICS, "nonsense")).toBeNull();
  });
});

/* ---------- Evidence ---------- */

describe("evidence from existing records", () => {
  it("counts submitted MCQ answers by the key, keeps reveals as 0 and leaves unanswered and open attempts out", () => {
    const attempts = [
      mcqAttempt("m1", T0, { q1: "correct", q2: "incorrect", q3: "revealed", q4: "unanswered" }),
      mcqAttempt("m2", T0, { q5: "correct" }, { status: "in-progress" }),
    ];
    const answers = mcqAnswers(attempts, catalog);
    expect(answers.map((a) => [a.questionId, a.state, a.marks, a.revealed])).toEqual([
      ["q1", "marked", 1, false],
      ["q2", "marked", 0, false],
      ["q3", "marked", 0, true],
      ["q4", "unanswered", null, false],
    ]);
    expect(answers.every((a) => a.origin === "mcq-practice" && a.syllabusVersion === "sample/physics/v1")).toBe(true);
    expect(answers[3]!.source).toBeNull();
  });

  it("treats each topical try as an answer, unmarked work as pending and written marks as the student's own", () => {
    const written = Object.keys(catalog.written).find((id) => id.startsWith(`written:${PHYSICS}`) || catalog.written[id]!.subtopicId.startsWith("physics."))!;
    const session = {
      owner: "guest",
      id: "s1",
      updatedAt: T0,
      version: "v1",
      subjectKey: PHYSICS,
      topicId: "physics.motion",
      title: "Motion",
      href: "/learn",
      label: "Motion",
      questionIds: [written, "other"],
      index: 0,
      layout: "focus",
      status: "in-progress",
      startedAt: T0,
      attempts: {
        [written]: QA(3, { history: [{ score: 1, at: T0 - DAY }] }),
        other: QA(null),
      },
    } as unknown as PracticeSession;
    const pendingSession = { ...session, id: "s2", attempts: { [written]: QA(null) } } as PracticeSession;
    const answers = topicalAnswers([session, pendingSession], catalog);
    // "other" is neither a written question nor an MCQ id: ignored.
    expect(answers.map((a) => [a.attemptId, a.state, a.marks, a.source])).toEqual([
      ["s1#0", "marked", 1, "self"],
      ["s1#1", "marked", 3, "self"],
      ["s2#0", "pending", null, null],
    ]);
  });

  it("uses 1B.8 result records: written answers awaiting marking are pending, never wrong", async () => {
    const definition = (await findMock(PHYSICS, "mixed-practice"))!;
    let attempt: ExamAttempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    const schemes = await loadSchemes(
      attempt.questions.map((q) => q.id),
      Object.fromEntries(attempt.questions.map((q) => [q.id, q.marks])),
    );
    const mcqs = attempt.questions.filter((q) => q.marking === "auto");
    const written = attempt.questions.filter((q) => q.marking === "self");
    attempt = setAnswer(attempt, mcqs[0]!.id, "q", { choice: schemes.get(mcqs[0]!.id)!.parts[0]!.correct! }, T0 + MIN);
    attempt = setAnswer(attempt, written[0]!.id, written[0]!.parts[0]!.id, { text: "answer" }, T0 + MIN);
    attempt = setAnswer(attempt, written[1]!.id, written[1]!.parts[0]!.id, { text: "answer" }, T0 + MIN);
    attempt = submit(attempt, "manual", T0 + 5 * MIN);
    attempt = withAutoMarks(attempt, autoMarksFrom(attempt, schemes)!, T0 + 5 * MIN);
    attempt = withSelfMark(attempt, written[0]!.id, { awarded: {}, score: 1 }, T0 + 6 * MIN);
    const answers = examAnswers([attempt], [], catalog, T0 + 7 * MIN);
    const by = (id: string) => answers.find((a) => a.questionId === id)!;
    expect(by(mcqs[0]!.id)).toMatchObject({ state: "marked", source: "mcq-key", marks: 1, origin: "mock" });
    expect(by(written[0]!.id)).toMatchObject({ state: "marked", source: "self", marks: 1 });
    expect(by(written[1]!.id)).toMatchObject({ state: "pending", source: null, marks: null });
    expect(by(mcqs[1]!.id)).toMatchObject({ state: "unanswered", marks: null });
    expect(answers.every((a) => a.syllabusVersion === definition.syllabusVersion && a.subtopicId)).toBe(true);
  });

  it("never shows another owner's records", () => {
    const mine = mcqAttempt("m1", T0, { q1: "correct" });
    const theirs = mcqAttempt("m2", T0, { q2: "incorrect" }, { owner: "acct:other" });
    const evidence = collectEvidence(
      { owner: "guest", mcq: [mine, theirs], topical: [], exams: [], tests: [], notes: [], decks: [], videos: [], lessons: () => null, lessonSubjects: [] },
      catalog,
      T0,
    );
    expect(evidence.answers.map((a) => a.questionId)).toEqual(["q1"]);
    expect(evidence.sittings.map((s) => s.id)).toEqual(["m1"]);
  });
});

/* ---------- Snapshots, categories and trends ---------- */

describe("topic snapshots", () => {
  it(`needs ${MIN_QUESTIONS} different questions, then uses 50% and 75% as category boundaries`, () => {
    expect(categoryFor(2, 1)).toBe("insufficient");
    expect(categoryFor(3, null)).toBe("insufficient");
    expect(categoryFor(3, 0.49)).toBe("needs-practice");
    expect(categoryFor(3, 0.5)).toBe("developing");
    expect(categoryFor(3, 0.74)).toBe("developing");
    expect(categoryFor(3, 0.75)).toBe("stronger");
  });

  it("uses each question's latest marked answer, and leaves pending and unanswered out of the share", () => {
    const list = [
      answer("q1", T0, 0),
      answer("q1", T0 + 1, 1),
      answer("q2", T0 + 2, 0),
      answer("q3", T0 + 3, "revealed"),
      answer("q4", T0 + 4, "pending"),
      answer("q5", T0 + 5, "unanswered"),
    ];
    const snap = snapshot(list);
    expect(snap.questions).toBe(3);
    expect(snap.answers).toBe(4);
    expect(snap.marks).toMatchObject({ earned: 1, available: 3 });
    expect(snap.category).toBe("needs-practice");
    expect(snap).toMatchObject({ revealed: 1, pending: 1, unanswered: 1 });
  });

  it("counts every answer still awaiting marking, even when a later attempt left that question blank", () => {
    const list = [answer("q1", T0, "pending", { attemptId: "mock" }), answer("q2", T0, "pending", { attemptId: "mock" }), answer("q1", T0 + 1, "unanswered", { attemptId: "test" })];
    // The mock's result and the planner's "Mark answers" task both say 2; so must every summary.
    expect(snapshot(list)).toMatchObject({ pending: 2, unanswered: 1 });
  });

  it("never merges another syllabus version by topic name", () => {
    const list = [answer("q1", T0, 1), answer("q2", T0, 1), answer("q3", T0, 1), answer("q4", T0, 0, { syllabusVersion: "sample/physics/v0" })];
    const subject = subjectProgress(list, catalog, PHYSICS);
    const motion = subject.topics.find((t) => t.id === "physics.motion")!;
    expect(motion.questions).toBe(3);
    expect(motion.category).toBe("stronger");
    expect(subject.otherVersion).toBe(1);
    expect(subject.topics.map((t) => t.order)).toEqual([...subject.topics.map((t) => t.order)].sort((a, b) => a - b));
    expect(subject.counts.insufficient).toBe(subject.topics.length - 1);
  });

  it("calls a topic improving only against comparable earlier attempts of the same marking source", () => {
    const earlier = [0, 0, 1].map((m, i) => answer(`q${i}`, T0 - 10 * DAY + i, m, { attemptId: "old" }));
    const recent = [1, 1, 1].map((m, i) => answer(`q${i}`, T0 + i, m, { attemptId: "new" }));
    expect(isImproving(compareAttempts([...earlier, ...recent]))).toBe(true);
    // Fewer than three answers in either block: no comparison.
    expect(compareAttempts([...earlier.slice(0, 2), ...recent])).toEqual([]);
    // Own marks are never compared with key marks.
    const selfRecent = recent.map((a) => ({ ...a, source: "self" as const }));
    expect(compareAttempts([...earlier, ...selfRecent])).toEqual([]);
    // A fall in another source blocks "Improving".
    const selfOld = [4, 4, 4].map((m, i) => answer(`w${i}`, T0 - 9 * DAY + i, m, { attemptId: "sold", source: "self", max: 4, kind: "short" }));
    const selfNew = [1, 1, 1].map((m, i) => answer(`w${i}`, T0 + 10 + i, m, { attemptId: "snew", source: "self", max: 4, kind: "short" }));
    expect(isImproving(compareAttempts([...earlier, ...recent, ...selfOld, ...selfNew]))).toBe(false);
  });

  it("filters by subject, time, assessment type and marking source", () => {
    const list = [answer("q1", T0 - 40 * DAY, 1), answer("q2", T0, 1, { origin: "mock" }), answer("q3", T0, "pending")];
    expect(filterAnswers(list, { from: T0 - 30 * DAY }).map((a) => a.questionId)).toEqual(["q2", "q3"]);
    expect(filterAnswers(list, { origins: ["mock"] }).map((a) => a.questionId)).toEqual(["q2"]);
    expect(filterAnswers(list, { source: "mcq-key" }).map((a) => a.questionId)).toEqual(["q1", "q2"]);
    expect(filterAnswers(list, { subjects: ["caie/igcse/biology-0610"] })).toEqual([]);
  });

  it("charts weeks only when at least two weeks have enough marked answers", () => {
    const thisWeek = [1, 1, 0].map((m, i) => answer(`q${i}`, T0 + i, m));
    expect(chartable(weeklyMarks(thisWeek, T0, 8), "mcq-key")).toBe(false);
    const lastWeek = [1, 0, 0].map((m, i) => answer(`p${i}`, T0 - 7 * DAY + i, m));
    const points = weeklyMarks([...lastWeek, ...thisWeek], T0, 8);
    expect(points).toHaveLength(8);
    expect(points[7]!.bySource["mcq-key"]).toMatchObject({ earned: 2, available: 3 });
    expect(chartable(points, "mcq-key")).toBe(true);
    expect(chartable(points, "self")).toBe(false);
  });
});

/* ---------- Mistakes ---------- */

describe("unified mistakes", () => {
  it("matches the 1B.3 MCQ rule exactly for solver attempts", () => {
    const sequence: [string, Record<string, Outcome>][] = [
      ["a1", { q1: "incorrect", q2: "revealed", q3: "correct" }],
      ["a2", { q1: "correct", q2: "unanswered" }],
      ["a3", { q1: "incorrect", q3: "incorrect" }],
      ["a4", { q1: "correct", q3: "correct" }],
      ["a5", { q1: "correct", q3: "correct" }],
    ];
    const attempts = sequence.map(([id, outcomes], index) => mcqAttempt(id, T0 + index * MIN, outcomes));
    const old = deriveMistakes(attempts);
    const unified = deriveAllMistakes(mcqAnswers(attempts, catalog));
    const active = unified.mistakes.filter((m) => m.state !== "improved").map((m) => m.questionId).sort();
    const improved = unified.mistakes.filter((m) => m.state === "improved").map((m) => m.questionId).sort();
    expect(active).toEqual(old.active.map((m) => m.questionId).sort());
    expect(improved).toEqual(old.improved.map((m) => m.questionId).sort());
    expect(unified.mistakes.find((m) => m.questionId === "q2")).toMatchObject({ state: "needs-review" });
    expect(unified.mistakes.find((m) => m.questionId === "q2")!.wrong.revealed).toBe(true);
  });

  it("tracks written answers by own marks: partial progress is practising, two full marks in a row improved", () => {
    const w = (at: number, marks: number | "pending") => answer("w1", at, marks, { source: marks === "pending" ? null : "self", max: 4, kind: "short", origin: "custom" });
    expect(deriveAllMistakes([w(1, 1)]).mistakes[0]!.state).toBe("needs-review");
    expect(deriveAllMistakes([w(1, 1), w(2, 3)]).mistakes[0]!.state).toBe("practising");
    expect(deriveAllMistakes([w(1, 1), w(2, "pending")]).mistakes[0]!.state).toBe("needs-review");
    expect(deriveAllMistakes([w(1, 1), w(2, 4)]).mistakes[0]!.state).toBe("practising");
    expect(deriveAllMistakes([w(1, 1), w(2, 4), w(3, 4)]).mistakes[0]!.state).toBe("improved");
  });

  it("lists unanswered questions apart and never as mistakes", () => {
    const result = deriveAllMistakes([answer("q1", 1, "unanswered"), answer("q2", 2, 0), answer("q2", 3, "unanswered")]);
    expect(result.mistakes.map((m) => m.questionId)).toEqual(["q2"]);
    expect(result.unanswered.map((u) => u.questionId)).toEqual(["q1"]);
  });

  it("filters by type, state, source and reveal", () => {
    const list = deriveAllMistakes([
      answer("q1", 1, 0, { origin: "mock" }),
      answer("q2", 2, "revealed"),
      answer("w1", 3, 1, { source: "self", max: 4, kind: "short", origin: "custom" }),
    ]).mistakes;
    expect(filterAllMistakes(list, { kind: "written" }).map((m) => m.questionId)).toEqual(["w1"]);
    expect(filterAllMistakes(list, { origin: "mock" }).map((m) => m.questionId)).toEqual(["q1"]);
    expect(filterAllMistakes(list, { revealed: true }).map((m) => m.questionId)).toEqual(["q2"]);
    expect(filterAllMistakes(list, { source: "self", state: "active" })).toHaveLength(1);
  });
});

/* ---------- Days ---------- */

describe("local calendar days", () => {
  it("uses the device's local day and Monday-to-Sunday weeks, across month ends and leap days", () => {
    expect(localDay(new Date(2028, 1, 29, 23, 59).getTime())).toBe("2028-02-29");
    expect(localDay(new Date(2027, 0, 1, 0, 0).getTime())).toBe("2027-01-01");
    expect(dayStart("2028-02-29")).toBe(new Date(2028, 1, 29).getTime());
    expect(weekdayOf("2028-02-29")).toBe(1);
    expect(weekStart("2028-03-01")).toBe("2028-02-28");
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    expect(weekDays("2028-02-28")).toEqual(["2028-02-28", "2028-02-29", "2028-03-01", "2028-03-02", "2028-03-03", "2028-03-04", "2028-03-05"]);
  });

  it("formats durations", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(95)).toBe("1 h 35 min");
    expect(minutesInWords(61)).toBe("1 hour 1 minute");
    expect(minutesInWords(0)).toBe("0 minutes");
  });
});

/* ---------- Sample progress ---------- */

describe("development sample progress", () => {
  it("covers every category, improving, pending and mistakes, without real question links", () => {
    const evidence = sampleEvidence("sample", "guest", [PHYSICS], catalog, T0);
    const subject = subjectProgress(evidence.answers, catalog, PHYSICS);
    expect(subject.counts["needs-practice"]).toBeGreaterThan(0);
    expect(subject.counts.developing).toBeGreaterThan(0);
    expect(subject.counts.stronger).toBeGreaterThan(0);
    expect(subject.improvingTopics).toBeGreaterThan(0);
    expect(subject.pending).toBeGreaterThan(0);
    const mistakes = deriveAllMistakes(evidence.answers).mistakes;
    expect(new Set(mistakes.map((m) => m.state))).toEqual(new Set(["needs-review", "practising", "improved"]));
    expect(evidence.answers.every((a) => a.href === null && a.questionId.startsWith("sample:"))).toBe(true);
    const early = subjectProgress(sampleEvidence("early", "guest", [PHYSICS], catalog, T0).answers, catalog, PHYSICS);
    expect(early.counts.insufficient).toBe(early.topics.length);
  });
});

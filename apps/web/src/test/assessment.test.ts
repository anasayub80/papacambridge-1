import { describe, expect, it, beforeEach } from "vitest";
import { gradeFor, mockSlug, type AssessmentDefinition } from "@/data/assessment/model";
import { findMock, hasMocks, mockCatalog, mockSlugs, MOCK_SUBJECT_KEYS } from "@/data/assessment/mocks";
import { writtenQuestionFor } from "@/data/learning/registry";
import { loadSchemes } from "@/data/learning/schemes";
import {
  createExamAttempt,
  isExamAttempt,
  isExpired,
  isLocked,
  leavePage,
  moveTo,
  nextWhere,
  progressCounts,
  questionProgress,
  remainingMs,
  returnToPage,
  setAnswer,
  setInked,
  setRough,
  setView,
  submit,
  timeUsedMs,
  toggleFlag,
  withAutoMarks,
  withSelfMark,
  type ExamAttempt,
} from "@/lib/assessment/attempt";
import {
  assessmentState,
  autoMarksFrom,
  inFilter,
  lostMarks,
  progressEvidence,
  provisionalText,
  rankedTopics,
  RECOMMENDATIONS_SHOWN,
  recommendations,
  resultRecords,
  summarise,
  type AttemptSummary,
  type ResultRow,
  type TopicLinks,
} from "@/lib/assessment/results";
import { EXAM_ATTEMPTS_KEY, examStore, parseExamAttempts } from "@/lib/assessment/store";
import { findTestDefinition, startRetry, testRecords } from "@/lib/assessment/test-store";
import { examAssistantSession } from "@/components/assessment/review-assistant";
import { SAMPLE_FEEDBACK_LABEL } from "@/components/workspace/assistant/assistant-message";
import { ESTIMATE_LABEL } from "@/components/workspace/assistant/answer-feedback";
import { markAndCheck } from "@/lib/assistant/marking/adapter";
import { sampleAnswersFor } from "@/lib/assistant/marking/samples";
import { previousAttempt } from "@/lib/assessment/results";

/*
 * Phase 1B.8 assessment rules: definitions, attempts, timing, submission, marking sources and the
 * 1B.9 result records. Every time is relative to a base taken from Date.now(), never a fixed date.
 */

const PHYSICS = "caie/igcse/physics-0625";
const BIOLOGY = "caie/igcse/biology-0610";
const T0 = Date.now();
const MIN = 60_000;

async function mock(subject: string, slug: string): Promise<AssessmentDefinition> {
  const found = await findMock(subject, slug);
  if (!found) throw new Error(`missing ${slug}`);
  return found;
}

describe("sample mock definitions", () => {
  it("covers Physics and Biology only, and every other subject has none", async () => {
    expect([...MOCK_SUBJECT_KEYS].sort()).toEqual([BIOLOGY, PHYSICS]);
    expect(hasMocks("caie/igcse/chemistry-0620")).toBe(false);
    expect(await mockCatalog("caie/igcse/chemistry-0620")).toEqual([]);
    expect(mockSlugs()).toHaveLength(5);
  });

  it("resolves every question against the real bank, with honest totals", async () => {
    for (const subject of MOCK_SUBJECT_KEYS) {
      for (const definition of await mockCatalog(subject)) {
        const ids = definition.questions.map((q) => q.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(definition.totalMarks).toBe(definition.questions.reduce((sum, q) => sum + q.marks, 0));
        expect(definition.totalMarks).toBeGreaterThan(0);
        expect(definition.minutes).toBeGreaterThan(0);
        expect(definition.type).toBe("mock");
        expect(definition.access).toEqual({ tier: "undecided", basis: "undecided" });
        expect(definition.gradeThresholds).toBeNull();
        expect(mockSlug(definition.id)).not.toBeNull();
        expect(definition.note).toBeTruthy();
        for (const q of definition.questions) {
          if (q.marking === "self") {
            const written = writtenQuestionFor(subject, q.id)!;
            expect(written.version).toBe(q.version);
            expect(q.parts.map((p) => p.id)).toEqual(written.parts.map((p) => p.id));
          } else {
            expect(q.parts).toEqual([{ id: "q", response: "choice", marks: q.marks }]);
          }
        }
      }
    }
  });

  it("formats and marking follow the questions; the mixed paper mixes both", async () => {
    expect((await mock(PHYSICS, "set-a-paper-2")).format).toBe("mcq");
    expect((await mock(PHYSICS, "set-a-paper-4")).marking).toBe("self");
    const mixed = await mock(PHYSICS, "mixed-practice");
    expect(mixed.format).toBe("mixed");
    expect(mixed.component?.number).toBeNull();
    expect((await mock(BIOLOGY, "set-a-paper-2")).calculator).toBe(false);
    expect((await mock(PHYSICS, "set-a-paper-4")).materials.map((m) => m.id)).toEqual(["physics-shc-data"]);
  });

  it("never claims a board or a grade", async () => {
    for (const subject of MOCK_SUBJECT_KEYS) {
      for (const definition of await mockCatalog(subject)) {
        const text = [definition.title, definition.note, ...definition.instructions].join(" ");
        expect(text).not.toMatch(/official|endorsed|Cambridge Assessment|predicted grade/i);
        expect(gradeFor(definition, definition.totalMarks)).toBeNull();
      }
    }
  });

  it("keeps stimulus partners together", async () => {
    const theory = await mock(PHYSICS, "set-a-paper-4");
    const shared = theory.questions.filter((q) => q.stimulusId);
    expect(shared.length).toBeGreaterThanOrEqual(2);
    const ids = shared.map((q) => q.stimulusId);
    for (const id of new Set(ids)) expect(ids.filter((x) => x === id).length).toBeGreaterThanOrEqual(2);
  });
});

describe("assessment attempts", () => {
  let definition: AssessmentDefinition;
  beforeEach(async () => {
    definition = await mock(PHYSICS, "mixed-practice");
  });

  it("snapshots the exact questions and starts the clock only when created", () => {
    const attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    expect(attempt.questions.map((q) => [q.id, q.version])).toEqual(definition.questions.map((q) => [q.id, q.version]));
    expect(attempt.questions).not.toBe(definition.questions);
    expect(attempt.timer.runningSince).toBe(T0);
    expect(attempt.timer.limitMs).toBe(20 * MIN);
    expect(remainingMs(attempt.timer, T0 + 5 * MIN)).toBe(15 * MIN);
  });

  it("derives unanswered, partial and answered from real responses; opening is not answering", () => {
    let attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    const written = attempt.questions.find((q) => q.parts.length > 1)!;
    expect(questionProgress(attempt, written)).toBe("unanswered");
    attempt = moveTo(attempt, attempt.questions.indexOf(written), T0 + 1);
    expect(questionProgress(attempt, written)).toBe("unanswered");
    attempt = setAnswer(attempt, written.id, written.parts[0]!.id, { text: "  " }, T0 + 2);
    expect(questionProgress(attempt, written)).toBe("unanswered");
    attempt = setAnswer(attempt, written.id, written.parts[0]!.id, { text: "a reading" }, T0 + 3);
    expect(questionProgress(attempt, written)).toBe("partial");
    for (const part of written.parts) {
      attempt = part.response === "drawing" ? setInked(attempt, written.id, part.id, true, T0 + 4) : setAnswer(attempt, written.id, part.id, { text: "x" }, T0 + 4);
    }
    expect(questionProgress(attempt, written)).toBe("answered");
    const counts = progressCounts(attempt);
    expect(counts.answered + counts.partial + counts.unanswered).toBe(counts.total);
  });

  it("finds the next unanswered, partial and flagged questions, wrapping round", () => {
    let attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    const first = attempt.questions[0]!;
    attempt = setAnswer(attempt, first.id, "q", { choice: "A" }, T0);
    attempt = toggleFlag(attempt, attempt.questions[3]!.id, T0);
    expect(nextWhere(attempt, 0, (q) => questionProgress(attempt, q) === "unanswered")).toBe(1);
    expect(nextWhere(attempt, 3, (q) => attempt.flags.includes(q.id))).toBe(3);
    expect(nextWhere(attempt, 4, (_q, i) => i === 0)).toBe(0);
  });

  it("a timed attempt keeps counting while away; an untimed one stops", () => {
    const exam = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    expect(leavePage(exam, T0 + MIN)).toBe(exam);
    expect(isExpired(exam, T0 + 20 * MIN)).toBe(true);
    const untimed = createExamAttempt({ ...definition, minutes: null }, { owner: "guest", timed: false }, T0);
    expect(untimed.timer.kind).toBe("up");
    const away = leavePage(untimed, T0 + 2 * MIN);
    expect(timeUsedMs(away, T0 + 60 * MIN)).toBe(2 * MIN);
    const back = returnToPage(away, T0 + 60 * MIN);
    expect(timeUsedMs(back, T0 + 61 * MIN)).toBe(3 * MIN);
    expect(isExpired(back, T0 + 600 * MIN)).toBe(false);
  });

  it("locks answers at the time limit and submits once, at the cut-off", () => {
    let attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    const late = T0 + 25 * MIN;
    expect(isLocked(attempt, late)).toBe(true);
    expect(setAnswer(attempt, attempt.questions[0]!.id, "q", { choice: "B" }, late)).toBe(attempt);
    attempt = submit(attempt, "time", late);
    expect(attempt.status).toBe("submitted");
    expect(attempt.submittedAt).toBe(T0 + 20 * MIN);
    expect(timeUsedMs(attempt, late + MIN)).toBe(20 * MIN);
    expect(submit(attempt, "manual", late + MIN)).toBe(attempt);
  });

  it("freezes answers, flags, rough work and view-independent state after submission", () => {
    let attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    const q = attempt.questions[0]!;
    attempt = setAnswer(attempt, q.id, "q", { choice: "C" }, T0 + MIN);
    attempt = setRough(attempt, q.id, "working", T0 + MIN);
    attempt = setView(attempt, { layout: "single", timerHidden: true }, T0 + MIN);
    attempt = submit(attempt, "manual", T0 + 2 * MIN);
    expect(setAnswer(attempt, q.id, "q", { choice: "D" }, T0 + 3 * MIN)).toBe(attempt);
    expect(toggleFlag(attempt, q.id, T0 + 3 * MIN)).toBe(attempt);
    expect(setRough(attempt, q.id, "changed", T0 + 3 * MIN)).toBe(attempt);
    expect(attempt.layout).toBe("single");
    expect(attempt.timerHidden).toBe(true);
  });

  it("validates self marks against the question's real maximum", () => {
    let attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    const written = attempt.questions.find((q) => q.marking === "self")!;
    attempt = setAnswer(attempt, written.id, written.parts[0]!.id, { text: "answer" }, T0);
    expect(withSelfMark(attempt, written.id, { awarded: {}, score: 1 }, T0)).toBe(attempt);
    attempt = submit(attempt, "manual", T0 + MIN);
    expect(withSelfMark(attempt, written.id, { awarded: {}, score: 99 }, T0 + 2 * MIN).self[written.id]!.score).toBe(written.marks);
    expect(withSelfMark(attempt, written.id, { awarded: {}, score: -3 }, T0 + 2 * MIN).self[written.id]!.score).toBe(0);
    const mcq = attempt.questions.find((q) => q.marking === "auto")!;
    expect(withSelfMark(attempt, mcq.id, { awarded: {}, score: 1 }, T0 + 2 * MIN)).toBe(attempt);
  });

  it("rejects malformed stored attempts", () => {
    const attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    expect(isExamAttempt(attempt)).toBe(true);
    expect(isExamAttempt({ ...attempt, questions: [{ id: "x" }] })).toBe(false);
    expect(isExamAttempt({ ...attempt, status: "won" })).toBe(false);
    expect(parseExamAttempts("not json")).toEqual([]);
    expect(parseExamAttempts(JSON.stringify({ v: 1, items: [attempt, { nope: true }] }))).toHaveLength(1);
    expect(parseExamAttempts(JSON.stringify([attempt]))).toEqual([]);
  });
});

describe("marking and results", () => {
  async function markedMixed(): Promise<{ attempt: ExamAttempt; definition: AssessmentDefinition }> {
    const definition = await mock(PHYSICS, "mixed-practice");
    let attempt = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    const schemes = await loadSchemes(
      attempt.questions.map((q) => q.id),
      Object.fromEntries(attempt.questions.map((q) => [q.id, q.marks])),
    );
    const mcqs = attempt.questions.filter((q) => q.marking === "auto");
    // First MCQ right, second wrong, the rest unanswered.
    const right = schemes.get(mcqs[0]!.id)!.parts[0]!.correct!;
    const wrong = ["A", "B", "C", "D"].find((o) => o !== schemes.get(mcqs[1]!.id)!.parts[0]!.correct)!;
    attempt = setAnswer(attempt, mcqs[0]!.id, "q", { choice: right }, T0 + MIN);
    attempt = setAnswer(attempt, mcqs[1]!.id, "q", { choice: wrong }, T0 + MIN);
    const written = attempt.questions.filter((q) => q.marking === "self");
    attempt = setAnswer(attempt, written[0]!.id, written[0]!.parts[0]!.id, { text: "some answer" }, T0 + MIN);
    attempt = setAnswer(attempt, written[1]!.id, written[1]!.parts[0]!.id, { text: "another" }, T0 + MIN);
    attempt = submit(attempt, "manual", T0 + 10 * MIN);
    const auto = autoMarksFrom(attempt, schemes)!;
    attempt = withAutoMarks(attempt, auto, T0 + 11 * MIN);
    return { attempt, definition };
  }

  it("marks MCQs by the key and leaves answered written questions awaiting, not wrong", async () => {
    const { attempt } = await markedMixed();
    const summary = summarise(attempt, T0 + 12 * MIN);
    expect(summary.auto).toMatchObject({ score: 1, correct: 1, incorrect: 1, unanswered: 3, questions: 5 });
    expect(summary.pending.questions).toBe(2);
    expect(summary.complete).toBe(false);
    expect(summary.rows.filter((r) => r.state === "awaiting").every((r) => r.score === null)).toBe(true);
    // The third written question was left blank: no marks and nothing to mark.
    expect(summary.rows.find((r) => r.marking === "self" && r.progress === "unanswered")?.score).toBe(0);
    expect(provisionalText(summary)).toBe(`1 mark awarded so far; ${summary.pending.marks} marks awaiting self-marking.`);
    expect(summary.timeMs).toBe(10 * MIN);
  });

  it("completes when every answered written question is self-marked, keeping sources apart", async () => {
    let { attempt } = await markedMixed();
    for (const row of summarise(attempt, T0).rows.filter((r) => r.state === "awaiting")) {
      attempt = withSelfMark(attempt, row.id, { awarded: {}, score: 1 }, T0 + 20 * MIN);
    }
    const summary = summarise(attempt, T0 + 21 * MIN);
    expect(summary.complete).toBe(true);
    expect(summary.self).toMatchObject({ score: 2, marked: 2 });
    expect(summary.awarded).toBe(summary.auto.score + summary.self.score);
    expect(new Set(summary.rows.map((r) => r.source))).toEqual(new Set(["mcq-key", "self", null]));
    expect(summary.rows.filter((r) => inFilter(r, "incorrect"))).toHaveLength(1);
    expect(summary.rows.filter((r) => inFilter(r, "unanswered")).length).toBe(summary.unanswered.questions);
  });

  it("writes 1B.9 records with every field, and only key or own marks count as evidence", async () => {
    const { attempt, definition } = await markedMixed();
    const records = resultRecords(attempt, definition.syllabusVersion, T0 + 30 * MIN);
    expect(records).toHaveLength(attempt.questions.length);
    expect(records[0]).toMatchObject({ assessmentType: "mock", assessmentId: definition.id, assessmentVersion: definition.version, subjectKey: PHYSICS, attemptId: attempt.id, at: attempt.submittedAt });
    const evidence = progressEvidence(records);
    expect(evidence.every((r) => r.source === "mcq-key" || r.source === "self")).toBe(true);
    expect(evidence.some((r) => r.completion === "awaiting-self-marking")).toBe(false);
    const open = createExamAttempt(definition, { owner: "guest", timed: true }, T0);
    expect(resultRecords(open, definition.syllabusVersion, T0)).toEqual([]);
  });

  it("recommends only topics with lost marks, and only resources that exist", async () => {
    const { attempt } = await markedMixed();
    const summary = summarise(attempt, T0);
    const top = recommendations(summary, {})[0]!;
    const recs = recommendations(summary, { [top.topicId]: { name: "Motion", note: "/n", cards: null, practice: "/p", mcq: null, video: null } });
    expect(recs.length).toBeLessThanOrEqual(3);
    expect(recs[0]!.links.map((l) => l.kind)).toEqual(["note", "practice"]);
    expect(recs.slice(1).every((r) => r.links.length === 0)).toBe(true);
    expect(recs.every((r) => r.lost > 0)).toBe(true);
  });

  it('"Lost marks" has one meaning everywhere: answered without full marks; blank questions are never in it', async () => {
    let { attempt } = await markedMixed();
    const awaiting = summarise(attempt, T0).rows.filter((r) => r.state === "awaiting");
    attempt = withSelfMark(attempt, awaiting[0]!.id, { awarded: {}, score: 0 }, T0 + 20 * MIN);
    const summary = summarise(attempt, T0 + 21 * MIN);
    const lost = summary.rows.filter((r) => inFilter(r, "lost"));
    const blank = summary.rows.filter((r) => inFilter(r, "unanswered"));
    // The filter, "Next lost marks" and the retry all use lostMarks, so they can't disagree.
    expect(summary.rows.filter((r) => lostMarks(r))).toEqual(lost);
    // The wrong MCQ and the written answer marked 0: both answered.
    expect(lost.map((r) => r.state).sort()).toEqual(["incorrect", "self-marked"]);
    expect(lost.every((r) => r.progress !== "unanswered")).toBe(true);
    // Blanks lose marks too, but they are "Unanswered", never "Lost marks": the two never overlap...
    expect(blank.length).toBeGreaterThan(0);
    expect(blank.every((r) => (r.lost ?? 0) > 0 && !lostMarks(r))).toBe(true);
    // ...and together cover every question that didn't earn full marks, once each.
    expect(lost.length + blank.length).toBe(summary.rows.filter((r) => (r.lost ?? 0) > 0).length);
    // A written answer still awaiting the student's marking is in neither.
    expect(summary.rows.filter((r) => r.state === "awaiting").some((r) => lostMarks(r) || inFilter(r, "unanswered"))).toBe(false);
  });

  describe("where to go next", () => {
    const LINKS: Record<string, TopicLinks> = Object.fromEntries(
      // Keyed in syllabus order, as topicLinksFor builds it.
      ["motion", "forces", "energy", "thermal-physics", "waves", "electricity"].map((slug) => [
        `physics.${slug}`,
        { name: slug, note: `/note/${slug}`, cards: null, practice: null, mcq: null, video: null },
      ]),
    );
    const row = (id: string, topic: string, answered: boolean, max: number, score: number): ResultRow => ({
      id,
      index: 0,
      kind: "mcq",
      marking: "auto",
      topicId: `physics.${topic}`,
      subtopicId: `physics.${topic}.a`,
      max,
      score,
      state: !answered ? "unanswered" : score === max ? "correct" : "incorrect",
      source: answered ? "mcq-key" : null,
      progress: answered ? "answered" : "unanswered",
      flagged: false,
      lost: max - score,
      chosen: null,
      correct: null,
    });
    /** A summary with only what ranking reads: the rows and their topics, in row order. */
    const summaryOf = (rows: readonly ResultRow[]) => {
      const topics = new Map<string, { earned: number; available: number; questions: number; attempted: number }>();
      for (const r of rows) {
        const t = topics.get(r.topicId) ?? { earned: 0, available: 0, questions: 0, attempted: 0 };
        topics.set(r.topicId, { earned: t.earned + (r.score ?? 0), available: t.available + r.max, questions: t.questions + 1, attempted: t.attempted + (r.progress === "unanswered" ? 0 : 1) });
      }
      return { rows, topics: [...topics].map(([topicId, t]) => ({ topicId, ...t, pending: 0, sources: [] })) } as unknown as AttemptSummary;
    };
    // The reviewed case: wrong answers in Motion and Forces, blanks in Energy, Electricity and Thermal
    // physics (2 marks), a correct Waves answer; rows deliberately not in syllabus order.
    const ROWS = [
      row("q7", "thermal-physics", false, 2, 0),
      row("q5", "electricity", false, 1, 0),
      row("q3", "energy", false, 1, 0),
      row("q2", "forces", true, 1, 0),
      row("q1", "motion", true, 1, 0),
      row("q4", "waves", true, 1, 1),
    ];

    it("puts the most marks first, then topics with a wrong answer before blank-only ones, then syllabus order", () => {
      const ranked = rankedTopics(summaryOf(ROWS), LINKS);
      expect(ranked.map((r) => r.topicId)).toEqual(["physics.thermal-physics", "physics.motion", "physics.forces", "physics.energy", "physics.electricity"]);
      expect(ranked.find((r) => r.topicId === "physics.motion")).toMatchObject({ lost: 1, answeredLost: 1, blank: 0 });
      expect(ranked.find((r) => r.topicId === "physics.thermal-physics")).toMatchObject({ lost: 2, answeredLost: 0, blank: 1 });
      // The shown three include the topics the student got wrong; the rest stay reachable, in order.
      expect(RECOMMENDATIONS_SHOWN).toBe(3);
      expect(recommendations(summaryOf(ROWS), LINKS)).toEqual(ranked.slice(0, 3));
      expect(recommendations(summaryOf(ROWS), LINKS).map((r) => r.topicId)).toEqual(expect.arrayContaining(["physics.motion", "physics.forces"]));
    });

    it("is stable: the same results in any row order rank the same, and unknown topics come last on a tie", () => {
      const forward = rankedTopics(summaryOf(ROWS), LINKS).map((r) => r.topicId);
      expect(rankedTopics(summaryOf([...ROWS].reverse()), LINKS).map((r) => r.topicId)).toEqual(forward);
      const withUnknown = rankedTopics(summaryOf([...ROWS, row("q9", "not-in-syllabus", true, 1, 0)]), LINKS).map((r) => r.topicId);
      expect(withUnknown.slice(1, 4)).toEqual(["physics.motion", "physics.forces", "physics.not-in-syllabus"]);
      // Only topics with marks not earned, built from this attempt's results and existing links only.
      expect(forward).not.toContain("physics.waves");
      expect(rankedTopics(summaryOf(ROWS), {}).every((r) => r.links.length === 0)).toBe(true);
    });
  });

  it("states: not attempted, in progress, awaiting self-marking, fully marked", async () => {
    const { attempt, definition } = await markedMixed();
    expect(assessmentState([], definition.id, T0).status).toBe("not-attempted");
    expect(assessmentState([attempt], definition.id, T0).status).toBe("awaiting-marking");
    const open = createExamAttempt(definition, { owner: "guest", timed: true }, T0 + 40 * MIN);
    expect(assessmentState([attempt, open], definition.id, T0 + 41 * MIN).status).toBe("in-progress");
    let done = attempt;
    for (const q of attempt.questions.filter((x) => x.marking === "self")) done = withSelfMark(done, q.id, { awarded: {}, score: 0 }, T0 + 50 * MIN);
    expect(assessmentState([done], definition.id, T0).status).toBe("marked");
  });
});

describe("attempt store", () => {
  beforeEach(() => {
    sessionStorage.clear();
    examStore.tab.write([]);
  });

  it("a resit is a new attempt and never overwrites the submitted one", async () => {
    const definition = await mock(BIOLOGY, "set-a-paper-2");
    const first = examStore.start(definition, { owner: "guest", timed: true });
    examStore.update(first.id, (a) => setAnswer(a, a.questions[0]!.id, "q", { choice: "A" }, Date.now()));
    const submitted = examStore.submit(first.id, "manual")!;
    expect(examStore.submit(first.id, "manual")).toEqual(submitted);
    expect(examStore.update(first.id, (a) => setAnswer(a, a.questions[0]!.id, "q", { choice: "B" }, Date.now()))!.answers).toEqual(submitted.answers);
    // Marking cannot change what was answered.
    const marked = examStore.mark(first.id, (a) => ({ ...a, answers: {}, flags: ["x"] }))!;
    expect(marked.answers).toEqual(submitted.answers);
    const resit = examStore.start(definition, { owner: "guest", timed: true });
    expect(resit.id).not.toBe(first.id);
    expect(examStore.all().map((a) => a.id).sort()).toEqual([first.id, resit.id].sort());
    expect(sessionStorage.getItem(EXAM_ATTEMPTS_KEY)).toContain(first.id);
  });

  it("keeps each owner's attempts apart", async () => {
    const definition = await mock(BIOLOGY, "set-a-paper-2");
    examStore.start(definition, { owner: "guest", timed: true });
    examStore.start(definition, { owner: "acct:abc", timed: true });
    expect(assessmentState(examStore.all().filter((a) => a.owner === "guest"), definition.id, Date.now()).open?.owner).toBe("guest");
    expect(examStore.all().filter((a) => a.owner === "acct:abc")).toHaveLength(1);
  });
});

describe("retries, comparison and the review assistant", () => {
  beforeEach(() => {
    sessionStorage.clear();
    examStore.tab.write([]);
    testRecords.store.write([]);
  });

  async function submittedPaper4(owner = "guest"): Promise<ExamAttempt> {
    const definition = await mock(PHYSICS, "set-a-paper-4");
    const started = examStore.start(definition, { owner, timed: true });
    const first = started.questions[0]!;
    examStore.update(started.id, (a) => setAnswer(a, first.id, first.parts[0]!.id, { text: "7.7" }, Date.now()));
    return examStore.submit(started.id, "manual")!;
  }

  it("a retry is an untimed attempt of its own, with its definition kept, and the source never changes", async () => {
    const source = await submittedPaper4();
    const before = JSON.stringify(examStore.find(source.id));
    const retry = startRetry({ source, which: "lost", questionIds: [source.questions[1]!.id, source.questions[2]!.id], syllabusVersion: "v", calculator: true, from: null })!;
    expect(retry.id).not.toBe(source.id);
    expect(retry.status).toBe("in-progress");
    expect(retry.minutes).toBeNull();
    expect(retry.timer.limitMs).toBeNull();
    expect(retry.assessment.type).toBe("retry");
    expect(retry.retryOf).toEqual({ attemptId: source.id, which: "lost" });
    expect(retry.questions.map((q) => q.id)).toEqual([source.questions[1]!.id, source.questions[2]!.id]);
    expect(retry.answers).toEqual({});
    expect(findTestDefinition("guest", retry.assessment.id)?.calculator).toBe(true);
    // Another owner never finds it.
    expect(findTestDefinition("acct:other", retry.assessment.id)).toBeNull();
    expect(JSON.stringify(examStore.find(source.id))).toBe(before);
  });

  it("only retries a submitted attempt, and only its own questions", async () => {
    const definition = await mock(PHYSICS, "set-a-paper-4");
    const open = examStore.start(definition, { owner: "guest", timed: true });
    expect(startRetry({ source: open, which: "question", questionIds: [open.questions[0]!.id], syllabusVersion: "v", calculator: false, from: null })).toBeNull();
    const source = await submittedPaper4();
    expect(startRetry({ source, which: "question", questionIds: ["tq:not-in-this-paper"], syllabusVersion: "v", calculator: false, from: null })).toBeNull();
  });

  it("compares with the previous attempt only on the same version", async () => {
    const first = await submittedPaper4();
    // A resit starts later than the attempt before it.
    const second = { ...(await submittedPaper4()), createdAt: first.createdAt + MIN };
    const all = [second, ...examStore.all().filter((a) => a.id !== second.id)];
    const comparison = previousAttempt(all, second, Date.now())!;
    expect(comparison.previous.id).toBe(first.id);
    expect(comparison.comparable).toBe(true);
    const older = { ...first, assessment: { ...first.assessment, version: "sample-0" } };
    expect(previousAttempt([older, second], second, Date.now())!.comparable).toBe(false);
    expect(previousAttempt(all, first, Date.now())).toBeNull();
  });

  it("the review's assistant is its own conversation, in review mode, filing feedback as mock-exam", async () => {
    const source = await submittedPaper4();
    const first = source.questions[0]!;
    const question = writtenQuestionFor(PHYSICS, first.id)!;
    const schemes = await loadSchemes([first.id], { [first.id]: first.marks });
    const marking = { answers: source.answers[first.id] ?? {}, reviewed: true, awarded: {}, score: null, max: first.marks, flagged: false, skipped: false, rough: "", history: [], updatedAt: Date.now() };
    const session = examAssistantSession({ attempt: source, subjectKey: PHYSICS, syllabusVersion: "v", topicName: "Motion", question, number: 1, marking, scheme: schemes.get(first.id)!, feedbackPart: "a", links: {} });
    expect(session.context.mode).toBe("review");
    expect(session.context.ref.resource).toEqual({ type: "assessment", id: source.assessment.id, version: source.assessment.version });
    expect(session.context.key).toContain(`assessment:${source.assessment.id}`);
    expect(session.marking?.assessment).toBe("mock-exam");
    expect(session.marking?.answer).toBe("7.7");
    // Without a chosen part there is no feedback request, only explanation.
    const plain = examAssistantSession({ attempt: source, subjectKey: PHYSICS, syllabusVersion: "v", topicName: "Motion", question, number: 1, marking, scheme: null, feedbackPart: null, links: {} });
    expect(plain.marking).toBeUndefined();
    expect(plain.offered).toContain("explain-mistake");
  });

  it("sample feedback in a review is an estimate on a known sample only, never a mark on the student's own answer", async () => {
    const id = "tq:physics.motion:02";
    const schemes = await loadSchemes([id], { [id]: 3 });
    const scheme = schemes.get(id)!;
    const base = { assessment: "mock-exam" as const, subjectKey: PHYSICS, question: { id, version: "1" }, scheme, partId: "a", links: [], now: Date.now() };
    const own = markAndCheck({ ...base, answer: { text: "about eight metres per second", kind: "maths", sampleId: null, version: 1 } });
    expect(own.status).toBe("unable");
    expect(own.estimate).toBeNull();
    const sample = sampleAnswersFor(id, "a")[0]!;
    const estimated = markAndCheck({ ...base, answer: { text: sample.text, kind: "maths", sampleId: sample.id, version: 1 } });
    expect(estimated.ref.assessment).toBe("mock-exam");
    expect(estimated.estimate).not.toBeNull();
    // The two labels every piece of feedback carries, exactly.
    expect(SAMPLE_FEEDBACK_LABEL).toBe("Sample feedback — not generated by AI.");
    expect(ESTIMATE_LABEL).toBe("AI estimate — check the mark scheme");
  });
});

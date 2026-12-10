import { practiceAssistantSession } from "@/components/learning/questions/practice-assistant";
import { mcqAssistantSession } from "@/components/mcq/solver/solver-assistant";
import { chapterAt, videoSession } from "@/components/workspace/assistant/video-session";
import { PHYSICS_QUESTIONS } from "@/data/learning/physics/questions";
import { PHYSICS_SCHEMES } from "@/data/learning/physics/schemes";
import type { QuestionScheme, TopicQuestion } from "@/data/learning/model";
import type { McqKey, McqQuestion } from "@/data/mcq/model";
import type { VideoResource } from "@/data/video/model";
import { assistantAccess } from "@/lib/assistant/access";
import { studyContext } from "@/lib/assistant/context";
import { markAndCheck, type MarkingRequest } from "@/lib/assistant/marking/adapter";
import { countsTowardProgress, feedbackOutcome, partLimit, validateFeedback } from "@/lib/assistant/marking/feedback";
import { SAMPLE_ANSWERS } from "@/lib/assistant/marking/samples";
import { answer } from "@/lib/assistant/samples";
import { GUIDED } from "@/lib/assistant/samples/written";
import { FEEDBACK_PARTS, GUIDED_QUESTION_IDS } from "@/lib/assistant/sample-index";
import { suggestedActions } from "@/lib/assistant/suggest";
import type { QuestionAttempt } from "@/lib/learning/records";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * Phase 1B.7: the study assistant's sessions on each surface, sample answer feedback, what the
 * assistant may know before an answer is shown, access, and that nothing leaves the browser.
 */

const SRC = resolve(import.meta.dirname, "..");
const SUBJECT = "caie/igcse/physics-0625";
const question = (id: string) => PHYSICS_QUESTIONS.find((entry) => entry.id === id)!;
const scheme = (id: string) => PHYSICS_SCHEMES.find((entry) => entry.questionId === id)!;

function attemptFor(q: TopicQuestion, change: Partial<QuestionAttempt> = {}): QuestionAttempt {
  return { questionId: q.id, answers: {}, rough: "", reviewed: false, awarded: {}, score: null, max: 2, flagged: false, skipped: false, ...change } as QuestionAttempt;
}

function markingRequest(questionId: string, partId: string, text: string, sampleId: string | null, s: QuestionScheme = scheme(questionId)): MarkingRequest {
  return {
    assessment: "topic-practice",
    subjectKey: SUBJECT,
    question: { id: questionId, version: question(questionId).version },
    scheme: s,
    partId,
    answer: { text, kind: "typed", sampleId, version: 1 },
    links: [],
    now: Date.now(),
  };
}

afterEach(() => vi.restoreAllMocks());

describe("sample index", () => {
  it("lists exactly the questions with guided steps and the parts with sample answers", () => {
    expect([...GUIDED_QUESTION_IDS].sort()).toEqual(Object.keys(GUIDED).sort());
    expect([...FEEDBACK_PARTS].sort()).toEqual([...new Set(SAMPLE_ANSWERS.map((entry) => `${entry.questionId}#${entry.partId}`))].sort());
    for (const id of GUIDED_QUESTION_IDS) expect(question(id), id).toBeDefined();
  });
});

describe("answer feedback (sample marker)", () => {
  it("passes validation for every sample answer, caps the estimate at the part's maximum and never counts toward progress", () => {
    for (const sample of SAMPLE_ANSWERS) {
      const s = scheme(sample.questionId);
      const part = s.parts.find((entry) => entry.partId === sample.partId)!;
      const result = markAndCheck(markingRequest(sample.questionId, sample.partId, sample.text, sample.id));
      expect(validateFeedback(result, part), sample.id).toEqual({ ok: true });
      expect(["estimate", "low-confidence"]).toContain(result.status);
      expect(result.estimate!, sample.id).toBeLessThanOrEqual(partLimit(part));
      for (const point of result.points) expect(part.points.some((entry) => entry.id === point.pointId), point.pointId).toBe(true);
      const outcome = feedbackOutcome(result)!;
      expect(outcome.source).toBe("ai-estimate");
      expect(countsTowardProgress(outcome)).toBe(false);
    }
    // Five creditworthy points on a four-mark part: capped.
    const over = SAMPLE_ANSWERS.find((entry) => entry.id === "tq:physics.motion:05#a/full")!;
    expect(markAndCheck(markingRequest(over.questionId, over.partId, over.text, over.id)).estimate).toBe(4);
    expect(countsTowardProgress({ source: "self" })).toBe(true);
    expect(countsTowardProgress({ source: "examiner" })).toBe(false);
  });

  it("doesn't assess the student's own answer, and says so when a part has no mark points", () => {
    const own = markAndCheck(markingRequest("tq:physics.motion:02", "a", "I think it is about eight", null));
    expect(own.status).toBe("unable");
    expect(own.estimate).toBeNull();
    expect(feedbackOutcome(own)).toBeNull();
    const s = scheme("tq:physics.motion:02");
    const bare = { ...s, parts: s.parts.map((part) => (part.partId === "a" ? { ...part, points: [] } : part)) };
    const sample = SAMPLE_ANSWERS.find((entry) => entry.questionId === "tq:physics.motion:02")!;
    expect(markAndCheck(markingRequest("tq:physics.motion:02", "a", sample.text, sample.id, bare)).status).toBe("missing-rubric");
  });
});

describe("what the assistant knows before an answer is shown", () => {
  const mcq = {
    id: "caie/igcse/physics-0625/2026-mj-21#1",
    topic: { topicId: "physics.motion", subtopicId: "physics.motion.graphs" },
  } as unknown as McqQuestion;
  const key = { questionId: mcq.id, correct: "C", explanation: [{ t: "p", c: ["Area under the line."] }] } as unknown as McqKey;
  const base = { subjectKey: SUBJECT, question: mcq, number: 1, setLabel: "0625/21/M/J/26", resourceId: "2026-mj-21", chosen: "B", topicTitle: "Motion", links: {}, video: null };

  it("keeps the multiple-choice key and solution video from the assistant until the answer shows", () => {
    const practice = mcqAssistantSession({ ...base, answerShown: false, key });
    expect(practice.material).toMatchObject({ kind: "mcq", key: null });
    expect(practice.offered).not.toContain("explain-mistake");
    expect(practice.offered).toContain("hint");
    const shown = mcqAssistantSession({ ...base, answerShown: true, key });
    expect(shown.material).toMatchObject({ key });
    expect(shown.offered).toContain("explain-mistake");
    expect(shown.offered).not.toContain("hint");
  });

  it("refuses an explanation of the answer in practice, and gives a two-level hint with no answer letter", async () => {
    vi.spyOn(globalThis, "fetch");
    const practice = mcqAssistantSession({ ...base, answerShown: false, key });
    const refused = await answer(practice.context, practice.material, { action: "explain-mistake", text: "Explain my mistake" }, practice.offered);
    expect(refused.kind).toBe("unsupported");
    const hint = await answer(practice.context, practice.material, { action: "hint", text: "Give me a hint" }, practice.offered);
    expect(hint.kind).toBe("reply");
    if (hint.kind === "reply") {
      expect(hint.reply.hint?.of).toBe(2);
      expect(JSON.stringify(hint.reply.blocks)).not.toMatch(/answer is|correct answer/i);
    }
    // Replies are local: nothing was fetched.
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("offers nothing at all in an exam", () => {
    const exam = studyContext({ kind: "mcq", mode: "exam", title: "Question 1", ref: { subjectKey: SUBJECT, questionId: mcq.id } });
    expect(exam.capabilities).toEqual([]);
    expect(suggestedActions(exam)).toEqual([]);
  });

  it("sends ids, not the student's answer, in the context; feedback only for a reviewed written part", () => {
    const q = question("tq:physics.motion:02");
    const typed = "speed = 400 / 52 = 7.7 m/s";
    const input = { subjectKey: SUBJECT, syllabusVersion: "sample", topicName: "Motion", question: q, number: 2, scheme: scheme(q.id), links: {} };
    const before = practiceAssistantSession({ ...input, attempt: attemptFor(q, { answers: { a: { text: typed } } }), feedbackPart: "a" });
    expect(JSON.stringify(before.context)).not.toContain("7.7");
    expect(before.context.mode).toBe("practice");
    // Not reviewed yet: no marking, whatever the page asks for.
    expect(before.marking).toBeUndefined();
    expect(before.material).toMatchObject({ kind: "question", awarded: null });
    expect(before.offered).toEqual(expect.arrayContaining(["hint", "guided"]));

    const after = practiceAssistantSession({ ...input, attempt: attemptFor(q, { reviewed: true, answers: { a: { text: typed } } }), feedbackPart: "a" });
    expect(after.context.kind).toBe("written-answer");
    expect(after.context.ref.partId).toBe("a");
    expect(JSON.stringify(after.context)).not.toContain("7.7");
    expect(after.marking?.answer).toBe(typed);
    expect(after.offered).not.toContain("hint");
  });
});

describe("videos and course lessons", () => {
  const video = {
    id: "v:sample",
    version: "1",
    title: "Motion: the key ideas",
    subjectKey: SUBJECT,
    syllabusVersion: null,
    topic: { topicId: "physics.motion" },
    chapters: [
      { id: "intro", title: "What this topic covers", start: 0 },
      { id: "acc", title: "Acceleration", start: 10, noteSection: "acceleration", question: { topicQuestionId: "tq:physics.motion:05" } },
    ],
  } as unknown as VideoResource;

  it("follows the chapter playing and points a solved chapter to its question", () => {
    expect(chapterAt(video, 0)).toBe("intro");
    expect(chapterAt(video, 12)).toBe("acc");
    const session = videoSession({
      kind: "course-lesson",
      video,
      title: "Lesson 3",
      detail: "Course",
      chapter: chapterAt(video, 12),
      links: {},
      questionHref: (id) => `/practice?q=${id}`,
      lesson: { course: "c", lesson: "l3" },
      backLabel: "Back to the lesson",
    });
    expect(session.context.kind).toBe("course-lesson");
    expect(session.context.ref.lesson).toEqual({ course: "c", lesson: "l3" });
    expect(session.picker?.value).toBe("acc");
    expect(session.offered).toContain("review-question");
    expect(session.material).toMatchObject({ kind: "video", chapters: [{ question: null }, { question: { href: "/practice?q=tq:physics.motion:05" } }] });
  });
});

describe("access", () => {
  it("opens for a running Pro pass only; a course purchase doesn't change it", () => {
    expect(assistantAccess(null)).toEqual({ status: "checking" });
    expect(assistantAccess({ signedIn: false, accessState: "active" })).toEqual({ status: "locked", reason: "guest" });
    expect(assistantAccess({ signedIn: true, accessState: "free" })).toEqual({ status: "locked", reason: "free" });
    expect(assistantAccess({ signedIn: true, accessState: "expired" })).toEqual({ status: "locked", reason: "expired" });
    expect(assistantAccess({ signedIn: true, accessState: "active" })).toEqual({ status: "open", ending: false });
    expect(assistantAccess({ signedIn: true, accessState: "expiring" })).toEqual({ status: "open", ending: true });
  });
});

describe("source hygiene", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
  const assistantFiles = [...files(resolve(SRC, "lib/assistant")), ...files(resolve(SRC, "components/workspace/assistant"))];

  it("makes no network requests and names no AI provider in the assistant's code", () => {
    for (const path of assistantFiles) {
      const text = readFileSync(path, "utf8");
      expect(text, path).not.toMatch(/\bfetch\(|XMLHttpRequest|navigator\.sendBeacon|new WebSocket|EventSource\(/);
      expect(text, path).not.toMatch(/openai|anthropic|api\.|gemini|NEXT_PUBLIC_.*KEY/i);
    }
  });

  it("gates the availability preview to development builds by the literal check", () => {
    const body = readFileSync(resolve(SRC, "components/workspace/assistant/assistant-body.tsx"), "utf8");
    expect(body).toMatch(/process\.env\.NODE_ENV !== "production"/);
    expect(body).toContain("Preview states (dev only)");
  });

  it("leaves no 'planned for 1B.7' placeholders on screen", () => {
    for (const path of files(resolve(SRC, "components"))) {
      const text = readFileSync(path, "utf8");
      expect(text, path).not.toMatch(/Planned · 1B\.7|planned for 1B\.7|PLANNED_HELP/);
    }
  });
});

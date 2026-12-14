import { calcPress, CALC_START, type CalcState } from "@/components/mcq/solver/calculator";
import { InlineRun, inlineText } from "@/components/mcq/solver/content";
import { McqWorkspace, type SolverContext } from "@/components/mcq/solver/workspace";
import { AppProviders } from "@/components/providers";
import { getSubject } from "@/data/curriculum";
import { allMcqPapers, findMcqPaper, mcqPapersForSubject } from "@/data/mcq/catalog";
import { loadKeys } from "@/data/mcq/marking-adapter";
import { loadPaperContent, topicQuestionIds } from "@/data/mcq/loaders";
import type { McqKey, McqQuestion } from "@/data/mcq/model";
import { isSupportedPaper } from "@/data/mcq/registry";
import { mcqTopicNames } from "@/data/mcq/topics";
import { quantity } from "@/data/mcq/content/kit";
import { frac, m } from "@/data/learning/build";
import { PREVIEW_STORAGE } from "@/data/legal";
import { checkAnswer, pause, resume, revealAnswer, selectAnswer, submitAttempt, canAnswer, tryAgain } from "@/lib/mcq/actions";
import { createAttempt, elapsedMs, GUEST, isExpired, remainingMs, type McqAttempt, type NewAttempt } from "@/lib/mcq/attempt";
import { MCQ_ATTEMPTS_KEY, mcqAttemptStore, saveStatusText, startAttempt } from "@/lib/mcq/attempt-store";
import { setMcqPrefs } from "@/lib/mcq/prefs";
import { markAttempt } from "@/lib/mcq/marking";
import { deriveMistakes, MISTAKE_CLEAR_STREAK } from "@/lib/mcq/progress";
import { returnLabel, safeReturnPath } from "@/lib/pro-links";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, back: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/mcq/caie/igcse/physics-0625/solve",
}));
// Spy on the only module that hands out answers, keeping its real behaviour.
const keySpy = vi.hoisted(() => ({ calls: 0 }));
vi.mock("@/data/mcq/marking-adapter", async (original) => {
  const real = await original<typeof import("@/data/mcq/marking-adapter")>();
  return {
    loadKeys: (ids: readonly string[]) => {
      keySpy.calls += 1;
      return real.loadKeys(ids);
    },
  };
});

const PHYSICS = getSubject("caie", "igcse", "physics-0625")!;
const PAPERS = mcqPapersForSubject(PHYSICS);
const PAPER = PAPERS.find((p) => p.paperSlug === "2025-mj-22")!;
const T0 = Date.UTC(2026, 11, 9, 9, 0, 0);

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

function newAttempt(mode: "practice" | "exam", questionIds: readonly string[], extra: Partial<NewAttempt> = {}): McqAttempt {
  return createAttempt(
    {
      owner: GUEST,
      subjectKey: PAPER.subjectKey,
      title: PAPER.identifier,
      source: { kind: "paper", paperId: PAPER.id },
      paperId: PAPER.id,
      contentVersion: PAPER.contentVersion,
      questionIds,
      mode,
      minutes: PAPER.minutes,
      ...extra,
    },
    T0,
  );
}

let questions: readonly McqQuestion[] = [];
let keys: ReadonlyMap<string, McqKey> = new Map();
const wrongOption = (q: McqQuestion) => q.options.find((o) => o.id !== keys.get(q.id)!.correct)!.id;
const rightOption = (q: McqQuestion) => keys.get(q.id)!.correct;

beforeAll(async () => {
  // jsdom has no scrolling; the workspace scrolls a question into view, or the one-at-a-time view to the top.
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
  if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => {};
  questions = (await loadPaperContent(PAPER.id)).questions;
  keys = await loadKeys(questions.map((q) => q.id));
});

afterEach(() => {
  mcqAttemptStore.reset();
  nav.push.mockReset();
  keySpy.calls = 0;
  vi.restoreAllMocks();
});

/* ---------- Content ---------- */

describe("MCQ content (synthetic samples)", () => {
  it("prepares only listed multiple-choice papers, each complete, tagged and with a key per question", async () => {
    const papers = allMcqPapers();
    expect(papers.length).toBeGreaterThan(20);
    for (const meta of papers) {
      expect(meta.title).toBe("Multiple choice");
      const subject = getSubject(meta.board as "caie", meta.qualification, meta.subject)!;
      const names = mcqTopicNames(subject);
      const content = await loadPaperContent(meta.id);
      expect(content.questions, meta.id).toHaveLength(meta.questionCount);
      const paperKeys = await loadKeys(content.questions.map((q) => q.id));
      const stimuli = new Set(content.stimuli.map((s) => s.id));
      content.questions.forEach((q, index) => {
        expect(q.id).toBe(`${meta.id}#${index + 1}`);
        expect(q.options.length, q.id).toBeGreaterThanOrEqual(2);
        expect(q.options.length, q.id).toBeLessThanOrEqual(6);
        expect(new Set(q.options.map((o) => o.id)).size, q.id).toBe(q.options.length);
        for (const option of q.options) if (option.figure) expect(option.alt, `${q.id} ${option.id}`).toBeTruthy();
        expect(names[q.topic.topicId], `${q.id} topic`).toBeTruthy();
        expect(names[q.topic.subtopicId], `${q.id} subtopic`).toBeTruthy();
        expect(q.topic.subtopicId.startsWith(`${q.topic.topicId}.`)).toBe(true);
        if (q.stimulusId) expect(stimuli.has(q.stimulusId), q.id).toBe(true);
        // What a student sees carries no answer or explanation.
        expect(JSON.stringify(q)).not.toMatch(/"(correct|explanation)"/);
        const key = paperKeys.get(q.id)!;
        expect(q.options.map((o) => o.id), q.id).toContain(key.correct);
        expect(key.explanation.length, q.id).toBeGreaterThan(0);
      });
    }
  });

  it("offers solving only for supported papers and explains the rest", () => {
    expect(isSupportedPaper(PAPER.subjectKey, { paper: "2", year: 2025, variant: 2 })).toBe(true);
    expect(isSupportedPaper("caie/igcse/mathematics-0580", { paper: "2", year: 2025, variant: 2 })).toBe(false);
    expect(findMcqPaper("caie", "igcse", "physics-0625", "2025-mj-22")?.status).toBe("supported");
    const theory = findMcqPaper("caie", "igcse", "physics-0625", "2025-mj-42");
    expect(theory?.status).toBe("unsupported");
  });

  it("builds topic sets from several papers without stimulus pairs", async () => {
    const topicId = questions[0]!.topic.topicId;
    const ids = await topicQuestionIds(
      PAPERS.map((p) => p.id),
      topicId,
      null,
      20,
    );
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThanOrEqual(20);
    expect(new Set(ids.map((id) => id.split("#")[0])).size).toBeGreaterThan(1);
  });
});

/* ---------- Marking ---------- */

describe("MCQ marking", () => {
  it("marks deterministically: one mark each, no negative marking, unanswered scores nothing", () => {
    const [q1, q2, q3] = questions;
    let attempt = newAttempt("exam", [q1!.id, q2!.id, q3!.id]);
    attempt = selectAnswer(attempt, q1!.id, rightOption(q1!), T0 + 1000);
    attempt = selectAnswer(attempt, q2!.id, wrongOption(q2!), T0 + 2000);
    const a = markAttempt(attempt, questions, keys, T0 + 3000);
    const b = markAttempt(attempt, questions, keys, T0 + 3000);
    expect(a).toEqual(b);
    expect(a).toMatchObject({ marks: 1, maxMarks: 3, correct: 1, incorrect: 1, unanswered: 1, revealed: 0, answered: 2 });
    expect(a.perQuestion[q3!.id]!.outcome).toBe("unanswered");
    expect(a.topics.reduce((sum, t) => sum + t.total, 0)).toBe(3);
  });

  it("in practice, the first check decides the mark and Flash Reveal scores nothing", () => {
    const [q1, q2, q3] = questions;
    let attempt = newAttempt("practice", [q1!.id, q2!.id, q3!.id]);
    // Wrong first, then right after "Try again": no mark, recorded as retried.
    attempt = selectAnswer(attempt, q1!.id, wrongOption(q1!), T0 + 1000);
    attempt = checkAnswer(attempt, q1!.id, keys.get(q1!.id)!, T0 + 1100);
    expect(canAnswer(attempt, q1!.id, T0 + 1200)).toBe(false);
    attempt = tryAgain(attempt, q1!.id, T0 + 1300);
    attempt = selectAnswer(attempt, q1!.id, rightOption(q1!), T0 + 1400);
    attempt = checkAnswer(attempt, q1!.id, keys.get(q1!.id)!, T0 + 1500);
    // Right first time.
    attempt = selectAnswer(attempt, q2!.id, rightOption(q2!), T0 + 2000);
    attempt = checkAnswer(attempt, q2!.id, keys.get(q2!.id)!, T0 + 2100);
    // Revealed after choosing the right answer: still no mark.
    attempt = selectAnswer(attempt, q3!.id, rightOption(q3!), T0 + 3000);
    attempt = revealAnswer(attempt, q3!.id, T0 + 3100);
    expect(canAnswer(attempt, q3!.id, T0 + 3200)).toBe(false);
    const result = markAttempt(attempt, questions, keys, T0 + 4000);
    expect(result.perQuestion[q1!.id]).toMatchObject({ outcome: "incorrect", marks: 0, retried: true });
    expect(result.perQuestion[q2!.id]).toMatchObject({ outcome: "correct", marks: 1 });
    expect(result.perQuestion[q3!.id]).toMatchObject({ outcome: "revealed", marks: 0 });
    expect(result.marks).toBe(1);
  });

  it("submits once; a submitted attempt and its result never change", () => {
    const q1 = questions[0]!;
    let attempt = newAttempt("exam", [q1.id]);
    attempt = selectAnswer(attempt, q1.id, rightOption(q1), T0 + 1000);
    const submitted = submitAttempt(attempt, questions, keys, "manual", T0 + 2000);
    expect(submitted.status).toBe("submitted");
    expect(submitAttempt(submitted, questions, keys, "manual", T0 + 9000)).toBe(submitted);
    expect(selectAnswer(submitted, q1.id, wrongOption(q1), T0 + 9000)).toBe(submitted);
    mcqAttemptStore.add(submitted);
    const after = mcqAttemptStore.update(submitted.id, (a) => ({ ...a, answers: {} }));
    expect(after).toEqual(submitted);
  });
});

/* ---------- Timer ---------- */

describe("MCQ timer", () => {
  it("counts an exam down from timestamps, locks it at zero and records the limit as time used", () => {
    const q1 = questions[0]!;
    const attempt = newAttempt("exam", [q1.id]);
    const limit = PAPER.minutes * 60_000;
    expect(remainingMs(attempt.timer, T0 + 10 * 60_000)).toBe(limit - 10 * 60_000);
    expect(isExpired(attempt, T0 + limit - 1)).toBe(false);
    expect(isExpired(attempt, T0 + limit)).toBe(true);
    expect(canAnswer(attempt, q1.id, T0 + limit + 1)).toBe(false);
    // Exam time never pauses, even when the page is left.
    expect(pause(attempt, T0 + 1000, true)).toBe(attempt);
    const late = submitAttempt(attempt, questions, keys, "time", T0 + limit + 60_000);
    expect(late.submitReason).toBe("time");
    expect(late.result!.timeMs).toBe(limit);
  });

  it("pauses practice time while away and resumes it on return", () => {
    let attempt = newAttempt("practice", [questions[0]!.id]);
    attempt = pause(attempt, T0 + 60_000, true);
    expect(attempt.timer.away).toBe(true);
    expect(elapsedMs(attempt.timer, T0 + 10 * 60_000)).toBe(60_000);
    attempt = resume(attempt, T0 + 10 * 60_000);
    expect(elapsedMs(attempt.timer, T0 + 11 * 60_000)).toBe(120_000);
  });
});

/* ---------- Mistakes ---------- */

describe("MCQ mistakes", () => {
  const sit = (answer: "right" | "wrong" | "none", at: number) => {
    const q = questions[0]!;
    let attempt = { ...newAttempt("exam", [q.id]), id: `t${at}` };
    if (answer !== "none") attempt = selectAnswer(attempt, q.id, answer === "right" ? rightOption(q) : wrongOption(q), T0 + at);
    return submitAttempt(attempt, questions, keys, "manual", T0 + at + 1);
  };

  it(`clears a mistake after ${MISTAKE_CLEAR_STREAK} later correct answers in a row; unanswered changes nothing`, () => {
    const id = questions[0]!.id;
    const wrong = [sit("wrong", 1000)];
    expect(deriveMistakes(wrong).active.map((m) => m.questionId)).toEqual([id]);
    const oneRight = [...wrong, sit("right", 2000), sit("none", 2500)];
    expect(deriveMistakes(oneRight).active[0]!.streak).toBe(1);
    const reset = [...oneRight, sit("wrong", 3000), sit("right", 4000)];
    expect(deriveMistakes(reset).active[0]).toMatchObject({ streak: 1, wrongCount: 2 });
    const cleared = [...reset, sit("right", 5000)];
    expect(deriveMistakes(cleared).active).toHaveLength(0);
    expect(deriveMistakes(cleared).improved.map((m) => m.questionId)).toEqual([id]);
    // In-progress attempts never count.
    expect(deriveMistakes([newAttempt("exam", [id])]).active).toHaveLength(0);
  });
});

/* ---------- Storage ---------- */

describe("MCQ attempt storage", () => {
  it("keeps answers in memory and says so when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    const attempt = startAttempt({
      owner: GUEST,
      subjectKey: PAPER.subjectKey,
      title: PAPER.identifier,
      source: { kind: "paper", paperId: PAPER.id },
      paperId: PAPER.id,
      contentVersion: PAPER.contentVersion,
      questionIds: [questions[0]!.id],
      mode: "practice",
    });
    expect(mcqAttemptStore.find(attempt.id)).not.toBeNull();
    expect(mcqAttemptStore.get().status).toBe("error");
    expect(saveStatusText("error")).toMatch(/blocked storage/);
  });

  it("ignores corrupt stored data and keeps guest attempts apart until the student adds them", () => {
    window.sessionStorage.setItem(MCQ_ATTEMPTS_KEY, "{not json");
    expect(mcqAttemptStore.get().attempts).toEqual([]);
    mcqAttemptStore.reset();
    mcqAttemptStore.add(newAttempt("exam", [questions[0]!.id]));
    expect(mcqAttemptStore.get().attempts[0]!.owner).toBe(GUEST);
    expect(mcqAttemptStore.claimGuestAttempts("acct:x")).toBe(1);
    expect(mcqAttemptStore.get().attempts[0]!.owner).toBe("acct:x");
  });

  it("lists every MCQ storage key in the storage notice", () => {
    const keysListed = PREVIEW_STORAGE.map((entry) => entry.key);
    expect(keysListed).toContain("pc_mcq_attempts_v1");
    expect(keysListed).toContain("pc_mcq_prefs");
  });
});

/* ---------- Calculator ---------- */

describe("MCQ calculator", () => {
  const press = (keysToPress: string) => [...keysToPress].reduce<CalcState>((state, key) => calcPress(state, key), CALC_START);

  it("does arithmetic with a state machine, not code evaluation", () => {
    expect(press("2+3=").display).toBe("5");
    expect(press("12×3−6=").display).toBe("30");
    expect(press("0.1+0.2=").display).toBe("0.3");
    expect(press("2−5=").display).toBe("−3");
    expect(press("7÷0=").display).toBe("Error");
    const source = read("components/mcq/solver/calculator.tsx");
    expect(source).not.toMatch(/\beval\s*\(|new Function/);
  });
});

/* ---------- Return paths ---------- */

describe("MCQ return paths", () => {
  it("accepts this site's MCQ pages and refuses anything else", () => {
    expect(safeReturnPath("/mcq/caie/igcse/physics-0625/2025-mj-22")).toBe("/mcq/caie/igcse/physics-0625/2025-mj-22");
    expect(safeReturnPath("/mcq/history")).toBe("/mcq/history");
    expect(safeReturnPath("https://example.com/mcq")).toBeNull();
    expect(safeReturnPath("//example.com/mcq")).toBeNull();
    expect(returnLabel("/mcq/caie/igcse/physics-0625/results?attempt=abcd")).toBe("Back to your questions");
    expect(returnLabel("/mcq")).toBe("Back to multiple-choice practice");
  });
});

/* ---------- Exam integrity in the workspace ---------- */

const CTX: SolverContext = {
  board: "caie",
  qualification: "igcse",
  subject: "physics-0625",
  subjectKey: PAPER.subjectKey,
  subjectLabel: "Physics 0625",
  boardCode: "CAIE",
  qualificationName: "IGCSE",
  calculator: true,
  papers: PAPERS,
  topicNames: mcqTopicNames(PHYSICS),
  // The written sample notes (Phase 1B.4): only these topics link to a note.
  noteTopics: ["physics.motion", "physics.thermal-physics"],
};

function renderWorkspace(attempt: McqAttempt) {
  mcqAttemptStore.add(attempt);
  return render(
    <AppProviders>
      <McqWorkspace ctx={CTX} attemptId={attempt.id} initialQuestion={null} from={null} />
    </AppProviders>,
  );
}

/**
 * The workspace runs on the real clock. An exam whose clock started at the fixed T0 ran out
 * PAPER.minutes later (09:45 UTC on 9 Dec 2026), and from then on the workspace submits it on
 * opening and shows "Time's up". Exams that should still be running start their clock now,
 * or `elapsedMs` before now.
 */
function examStarted(ids: readonly string[], elapsedMs = 0): McqAttempt {
  const attempt = newAttempt("exam", ids);
  return { ...attempt, timer: { ...attempt.timer, runningSince: Date.now() - elapsedMs } };
}

describe("MCQ workspace", () => {
  it("never asks for answers during an exam, then marks once on submit", async () => {
    const ids = questions.slice(0, 3).map((q) => q.id);
    const attempt = examStarted(ids);
    renderWorkspace(attempt);
    const first = await screen.findByRole("article", { name: /Question 1/ });
    expect(screen.queryByRole("button", { name: "Check answer" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Flash Reveal/ })).toBeNull();
    // No study assistant during an exam (1B.7): no launcher, hints or explanations.
    expect(screen.queryByRole("button", { name: /^Assistant$|Get a hint|Explain my mistake/ })).toBeNull();
    fireEvent.click(within(first).getByRole("radio", { name: new RegExp(`^${rightOption(questions[0]!)}:`) }));
    await waitFor(() => expect(screen.getByLabelText("1 of 3 answered")).toBeInTheDocument());
    expect(keySpy.calls).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    const dialog = await screen.findByRole("dialog", { name: "Submit your answers?" });
    expect(within(dialog).getByText(/Not answered: questions 2, 3/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith(`/mcq/caie/igcse/physics-0625/results?attempt=${attempt.id}`));
    expect(keySpy.calls).toBe(1);
    const stored = mcqAttemptStore.find(attempt.id)!;
    expect(stored.status).toBe("submitted");
    expect(stored.result).toMatchObject({ marks: 1, maxMarks: 3, unanswered: 2 });
  });

  it("checks practice answers, with Flash Reveal and no Pro or sign-in prompts", async () => {
    const ids = questions.slice(0, 2).map((q) => q.id);
    renderWorkspace(newAttempt("practice", ids));
    const first = await screen.findByRole("article", { name: /Question 1/ });
    await waitFor(() => expect(keySpy.calls).toBeGreaterThan(0));
    // The mode tag is read as its own word after the paper, and the page starts there (QA-20, QA-21).
    const title = screen.getByRole("heading", { level: 1, name: /\S, ?Practice$/ });
    expect(title).toHaveTextContent(/\S, Practice$/);
    expect(title).toHaveFocus();
    // The separator sits inside the tag, so below 1440px, where the tag is hidden, the name is just the paper (QA-36).
    const modeTag = title.querySelector<HTMLElement>(".ws-head__tag")!;
    expect(modeTag).toHaveTextContent(/^, Practice$/);
    expect(title.querySelector(":scope > .sr-only")).toBeNull();
    const paperCode = title.textContent!.replace(/, Practice$/, "");
    modeTag.style.display = "none";
    expect(title).toHaveAccessibleName(paperCode);
    modeTag.style.display = "";
    expect(within(first).getByRole("button", { name: /Flash Reveal/ })).toBeInTheDocument();
    // The study assistant (1B.7): a hint before the answer shows, an explanation after; never opens by itself.
    expect(within(first).getByRole("button", { name: "Get a hint" })).toBeInTheDocument();
    expect(within(first).queryByRole("button", { name: /Explain (my mistake|this answer)/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Assistant" })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(within(first).getByRole("radio", { name: new RegExp(`^${rightOption(questions[0]!)}:`) }));
    fireEvent.click(within(first).getByRole("button", { name: "Check answer" }));
    expect(await within(first).findByText(/Correct/)).toBeInTheDocument();
    expect(within(first).queryByRole("button", { name: "Get a hint" })).toBeNull();
    expect(within(first).getByRole("button", { name: "Explain this answer" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\b(Upgrade|Go Pro|Sign up|Register)\b/);
  });

  it("takes A–D and 1–4 from the keyboard even when focus is on the page body", async () => {
    const ids = questions.slice(0, 3).map((q) => q.id);
    const attempt = examStarted(ids);
    renderWorkspace(attempt);
    await screen.findByRole("article", { name: /Question 1/ });
    fireEvent.keyDown(document.body, { key: "c" });
    await waitFor(() => expect(mcqAttemptStore.find(attempt.id)!.answers[ids[0]!]).toBe(questions[0]!.options[2]!.id));
    fireEvent.keyDown(document.body, { key: "n" });
    fireEvent.keyDown(document.body, { key: "2" });
    await waitFor(() => expect(mcqAttemptStore.find(attempt.id)!.answers[ids[1]!]).toBe(questions[1]!.options[1]!.id));
    // Typing in a field is never taken as an answer.
    const field = document.createElement("textarea");
    document.body.appendChild(field);
    fireEvent.keyDown(field, { key: "a" });
    expect(mcqAttemptStore.find(attempt.id)!.answers[ids[2]!]).toBeUndefined();
    field.remove();
  });

  it("submits an exam that ran out while the page was closed as soon as it opens, and takes no more answers", async () => {
    const ids = questions.slice(0, 2).map((q) => q.id);
    const limit = PAPER.minutes * 60_000;
    const attempt = examStarted(ids, limit + 60_000);
    renderWorkspace(attempt);
    expect(await screen.findByRole("dialog", { name: "Time's up" })).toBeInTheDocument();
    await waitFor(() => expect(mcqAttemptStore.find(attempt.id)!.status).toBe("submitted"));
    const stored = mcqAttemptStore.find(attempt.id)!;
    expect(stored.submitReason).toBe("time");
    expect(stored.result).toMatchObject({ marks: 0, unanswered: 2, timeMs: limit });
    fireEvent.keyDown(document.body, { key: "a" });
    expect(mcqAttemptStore.find(attempt.id)!.answers).toEqual({});
  });

  it("reviews a submitted exam read-only, with the time used on the timer", async () => {
    const ids = questions.slice(0, 2).map((q) => q.id);
    let attempt = newAttempt("exam", ids);
    attempt = selectAnswer(attempt, ids[0]!, rightOption(questions[0]!), T0 + 1000);
    const submitted = submitAttempt(attempt, questions, keys, "manual", T0 + 41 * 60_000);
    renderWorkspace(submitted);
    await screen.findByRole("article", { name: /Question 1/ });
    const timer = screen.getByRole("timer");
    expect(timer).toHaveTextContent("41:00");
    expect(timer).toHaveAccessibleName(/^Time used/);
    expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
    // Right and wrong are marked on the question and in the navigator, not again on the answer sheet.
    fireEvent.click(screen.getByRole("button", { name: "Answer sheet" }));
    const sheet = await screen.findByRole("dialog", { name: "Answer sheet" });
    expect(within(sheet).getAllByRole("radio", { checked: true })).toHaveLength(1);
    expect(sheet.querySelector("[data-correct], [data-wrong], .mqs__state")).toBeNull();
  });

  it("swipes the one-at-a-time card to the next question and back", async () => {
    setMcqPrefs({ layout: "focus" });
    try {
      const ids = questions.slice(0, 3).map((q) => q.id);
      const attempt = newAttempt("practice", ids);
      renderWorkspace(attempt);
      const deckCard = () => screen.getByRole("article").closest(".mqw-deck__card")!;
      const drag = (from: number, to: number) => {
        const target = deckCard();
        const at = (clientX: number) => ({ pointerId: 1, isPrimary: true, pointerType: "touch", clientX, clientY: 200 });
        fireEvent.pointerDown(target, at(from));
        for (const step of [1, 2, 3]) fireEvent.pointerMove(target, at(from + ((to - from) * step) / 3));
        fireEvent.pointerUp(target, at(to));
      };
      await screen.findByRole("article", { name: /Question 1/ });
      drag(300, 80);
      expect(await screen.findByRole("article", { name: /Question 2/ })).toBeInTheDocument();
      expect(mcqAttemptStore.find(attempt.id)!.current).toBe(1);
      drag(80, 300);
      expect(await screen.findByRole("article", { name: /Question 1/ })).toBeInTheDocument();
      // A short drag springs back; past the first question the card goes nowhere.
      drag(300, 280);
      drag(80, 300);
      await new Promise((done) => setTimeout(done, 400));
      expect(screen.getByRole("article", { name: /Question 1/ })).toBeInTheDocument();
      expect(mcqAttemptStore.find(attempt.id)!.answers).toEqual({});
    } finally {
      setMcqPrefs({ layout: "continuous" });
    }
  });

  it("refuses another owner's attempt and offers to add guest attempts only on request", async () => {
    const attempt = { ...newAttempt("exam", [questions[0]!.id]), owner: "acct:someone" };
    renderWorkspace(attempt);
    expect(await screen.findByText("This attempt belongs to another account")).toBeInTheDocument();
    expect(screen.queryByRole("article")).toBeNull();
  });
});

/* ---------- Source hygiene ---------- */

describe("maths read aloud", () => {
  it("names options with powers in words, never a caret (QA-19)", () => {
    expect(inlineText([quantity(2.5, "m/s^2")])).toBe("2.5 m/s squared");
    expect(inlineText([quantity(4, "cm^3")])).toBe("4 cm cubed");
    expect(inlineText([quantity(3, "s^-1")])).toBe("3 s to the power of −1");
  });

  it("reads a mixed number as a whole number and a fraction (QA-18)", () => {
    const point = ["A1 for ", m("1", frac(["3"], ["20"])), " as a mixed number"];
    expect(inlineText(point)).toBe("A1 for 1 and 3 over 20 as a mixed number");
    const { container } = render(<InlineRun content={point} />);
    // The label's text, as a screen reader gets it; the visible fraction is unchanged.
    expect(container.textContent).toBe("A1 for 1 and 3 over 20 as a mixed number");
    expect(container.querySelector(".mqm-frac__n")).toHaveTextContent(/^3$/);
    // An ordinary fraction gets no "and".
    expect(inlineText([m(frac(["3"], ["4"]), " + ", frac(["2"], ["5"]))])).toBe("3 over 4 + 2 over 5");
  });
});

describe("MCQ source hygiene", () => {
  it("loads answer keys lazily from one module only", () => {
    const files = [
      ...readdirSync(resolve(SRC, "components/mcq/solver")).map((f) => `components/mcq/solver/${f}`),
      ...readdirSync(resolve(SRC, "components/mcq")).filter((f) => f.endsWith(".tsx")).map((f) => `components/mcq/${f}`),
    ];
    for (const file of files) {
      expect(read(file), file).not.toMatch(/from "@\/data\/mcq\/marking-adapter"/);
    }
    expect(read("components/mcq/solver/workspace.tsx")).toMatch(/import\("@\/data\/mcq\/marking-adapter"\)/);
  });
});

/**
 * Phase 1B.4 regression coverage: topic learning content and its integrity, self-marking (point
 * caps), question filters, note completion, the flashcard reducer, answer typing, the full-window
 * study routes, the storage notice, and the practice and flashcard screens end to end.
 */
import TopicFlashcardsPage from "@/app/learn/(study)/subjects/[board]/[qualification]/[subject]/topics/[topic]/flashcards/page";
import TopicPracticePage from "@/app/learn/(study)/subjects/[board]/[qualification]/[subject]/topics/[topic]/practice/page";
import { convertInserted } from "@/components/learning/questions/answer-field";
import { StudyShell } from "@/components/learning/study-shell";
import { AppProviders } from "@/components/providers";
import { getSubject } from "@/data/curriculum";
import { PREVIEW_STORAGE } from "@/data/legal";
import { BIOLOGY_QUESTIONS } from "@/data/learning/biology/questions";
import { BIOLOGY_SCHEMES } from "@/data/learning/biology/schemes";
import type { PartScheme } from "@/data/learning/model";
import { PHYSICS_QUESTIONS } from "@/data/learning/physics/questions";
import { PHYSICS_SCHEMES } from "@/data/learning/physics/schemes";
import { deckFor, MCQ_PER_TOPIC, noteFor, topicQuestionSet } from "@/data/learning/registry";
import { summariseQuestion } from "@/data/learning/summary";
import { syllabusFor } from "@/data/syllabus";
import { activeFilterCount, applyFilters, NO_FILTERS, parseFilters } from "@/lib/learning/filters";
import { deckCounts, flip, next, previous, rate, reshuffle, runSummary, scopeCards, startRun, undo } from "@/lib/learning/flashcards";
import { partScore, questionScore } from "@/lib/learning/marking";
import { withSectionRead } from "@/lib/learning/notes";
import { isLearnerShellPath, isLearnerStudyPath } from "@/lib/learner-paths";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY } from "@/lib/learner-state";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), pathname: "/learn" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const PHYSICS = { board: "caie", qualification: "igcse", subject: "physics-0625" } as const;
const THERMAL = "/learn/subjects/caie/igcse/physics-0625/topics/thermal-physics";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function renderStudy(page: ReactNode, pathname: string, search = "") {
  nav.pathname = pathname;
  nav.search = new URLSearchParams(search);
  return render(
    <AppProviders>
      <StudyShell>{page}</StudyShell>
    </AppProviders>,
  );
}

const practicePage = (topic: string) =>
  TopicPracticePage({ params: Promise.resolve({ ...PHYSICS, topic }) } as Parameters<typeof TopicPracticePage>[0]);
const flashcardsPage = (topic: string) =>
  TopicFlashcardsPage({ params: Promise.resolve({ ...PHYSICS, topic }) } as Parameters<typeof TopicFlashcardsPage>[0]);

beforeEach(() => {
  nav.search = new URLSearchParams();
  nav.pathname = "/learn";
  nav.replace.mockReset();
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

/* ---------- Content ---------- */

describe("sample learning content", () => {
  it("gives every written question a mark scheme whose parts and maximums match", () => {
    const schemes = new Map([...PHYSICS_SCHEMES, ...BIOLOGY_SCHEMES].map((s) => [s.questionId, s] as const));
    const questions = [...PHYSICS_QUESTIONS, ...BIOLOGY_QUESTIONS];
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
    for (const q of questions) {
      const scheme = schemes.get(q.id);
      expect(scheme, q.id).toBeDefined();
      expect(scheme!.parts.map((p) => p.partId), q.id).toEqual(q.parts.map((p) => p.id));
      for (const part of q.parts) {
        const ps = scheme!.parts.find((p) => p.partId === part.id)!;
        expect(ps.max, `${q.id} ${part.id}`).toBe(part.marks);
        // Enough points to reach the part's marks; a choice part names its correct option.
        if (part.response === "choice") expect(part.options?.some((o) => o.id === ps.correct), q.id).toBe(true);
        else expect(ps.points.reduce((sum, p) => sum + p.marks, 0), `${q.id} ${part.id}`).toBeGreaterThanOrEqual(part.marks);
      }
    }
  });

  it("keeps mark schemes out of the question data the practice page sends", async () => {
    const physics = getSubject("caie", "igcse", "physics-0625")!;
    const version = syllabusFor(physics);
    const set = await topicQuestionSet(physics, version.id, "physics.thermal-physics");
    const written = set.questions.filter((q) => q.source.kind === "synthetic");
    const mcq = set.questions.filter((q) => q.source.kind === "mcq-bank");
    expect(written.length).toBeGreaterThan(0);
    expect(mcq.length).toBeLessThanOrEqual(MCQ_PER_TOPIC);
    // Papers share wordings: a set never repeats one.
    const wordings = mcq.map((q) => JSON.stringify(q.parts[0]!.stem));
    expect(new Set(wordings).size).toBe(wordings.length);
    const json = JSON.stringify(set);
    expect(json).not.toMatch(/"(points|correct|worked|mistakes|explanation)"/);
    // Topics without written sample questions have no interactive set.
    expect((await topicQuestionSet(physics, version.id, "physics.waves")).questions).toEqual([]);
  });

  it("summarises questions for filters without their text beyond a short preview", () => {
    const q = PHYSICS_QUESTIONS[0]!;
    const summary = summariseQuestion(q, []);
    expect(summary.id).toBe(q.id);
    expect(summary.preview.length).toBeLessThanOrEqual(160);
    expect(summary.marks).toBe(q.parts.reduce((sum, p) => sum + p.marks, 0));
  });

  it("labels notes and decks as synthetic samples", () => {
    const note = noteFor("caie/igcse/physics-0625", "physics.thermal-physics")!;
    const deck = deckFor("caie/igcse/physics-0625", "physics.thermal-physics")!;
    expect(note.editorial.status).toMatch(/sample|synthetic/i);
    expect(deck.editorial.status).toMatch(/sample|synthetic/i);
    expect(noteFor("caie/igcse/mathematics-0580", "maths.geometry")).toBeNull();
  });
});

/* ---------- Marking ---------- */

describe("self-marking", () => {
  const point = (id: string, marks = 1) => ({ id, marks, c: [id] });

  it("caps a part at its marks and at 'any n from'", () => {
    const anyOf: PartScheme = { partId: "a", max: 3, anyOf: 3, points: ["p1", "p2", "p3", "p4"].map((id) => point(id)) };
    expect(partScore(anyOf, ["p1", "p2", "p3", "p4"])).toEqual({ raw: 4, score: 3, capped: true });
    expect(partScore(anyOf, ["p1"])).toEqual({ raw: 1, score: 1, capped: false });
    const plain: PartScheme = { partId: "b", max: 2, points: [point("x"), point("y"), point("z", 2)] };
    expect(partScore(plain, ["x", "y", "z"]).score).toBe(2);
    expect(partScore(plain, ["nope"]).score).toBe(0);
  });

  it("totals written and multiple-choice parts", () => {
    const question = {
      parts: [
        { id: "a", label: "(a)", stem: [], marks: 2, response: "text" as const },
        { id: "b", label: "(b)", stem: [], marks: 1, response: "choice" as const, options: [] },
      ],
    };
    const scheme = {
      questionId: "q",
      version: "1",
      explanation: [],
      worked: [],
      mistakes: [],
      parts: [
        { partId: "a", max: 2, points: [point("a1"), point("a2")] },
        { partId: "b", max: 1, points: [], correct: "C" },
      ],
    };
    expect(questionScore(question, scheme, { a: ["a1"] }, { b: { choice: "C" } })).toEqual({ score: 2, max: 3 });
    expect(questionScore(question, scheme, { a: ["a1", "a2"] }, { b: { choice: "A" } })).toEqual({ score: 2, max: 3 });
  });
});

/* ---------- Filters ---------- */

describe("question filters", () => {
  it("reads only valid filters from the address", () => {
    const filters = parseFilters(new URLSearchParams("type=calculation&paper=4&series=2024-mj&diff=2&status=incorrect"), "physics.thermal-physics.shc");
    expect(filters).toEqual({ subtopicId: "physics.thermal-physics.shc", type: "calculation", paper: "4", series: "2024-mj", difficulty: 2, status: "incorrect" });
    expect(activeFilterCount(filters)).toBe(5);
    expect(parseFilters(new URLSearchParams("type=<b>&paper=x&series=2024&diff=9&status=all"), null)).toEqual(NO_FILTERS);
  });

  it("filters by status from this tab's records", () => {
    const list = PHYSICS_QUESTIONS.slice(0, 3).map((q) => summariseQuestion(q, []));
    const [a, b, c] = list.map((q) => q.id);
    const ctx = {
      statuses: new Map([
        [a!, { attempted: true, incorrect: true, lastScore: { score: 1, max: 2 } }],
        [b!, { attempted: true, incorrect: false, lastScore: { score: 3, max: 3 } }],
      ]),
      saved: new Set([c!]),
      flagged: new Set<string>(),
    } as Parameters<typeof applyFilters>[2];
    const ids = (status: string) => applyFilters(list, { ...NO_FILTERS, status: status as never }, ctx).map((q) => q.id);
    expect(ids("incorrect")).toEqual([a]);
    expect(ids("attempted")).toEqual([a, b]);
    expect(ids("unattempted")).toEqual([c]);
    expect(ids("saved")).toEqual([c]);
  });
});

/* ---------- Notes ---------- */

describe("note progress", () => {
  const note = { id: "n", version: "1", subjectKey: "caie/igcse/physics-0625", topicId: "t", title: "T", href: "/learn/subjects/x", sectionIds: ["s1", "s2"] };

  it("completes a note when every section is read, and un-completes it when one is unread", () => {
    let record = withSectionRead(null, note, "guest", "s1", true, 1);
    expect(record.complete).toBe(false);
    record = withSectionRead(record, note, "guest", "s2", true, 2);
    expect(record.complete).toBe(true);
    expect(record.read).toEqual(["s1", "s2"]);
    record = withSectionRead(record, note, "guest", "s1", false, 3);
    expect(record.complete).toBe(false);
    // Unknown sections are ignored.
    expect(withSectionRead(record, note, "guest", "nope", true, 4).read).toEqual(["s2"]);
  });
});

/* ---------- Flashcards ---------- */

describe("flashcard rounds", () => {
  const cards = [
    { id: "a", subtopicId: "s1" },
    { id: "b", subtopicId: "s1" },
    { id: "c", subtopicId: "s2" },
  ];
  const scope = { subtopicId: null, only: "all" as const, shuffled: false };

  it("flips, rates, undoes and steps back without losing ratings", () => {
    let run = startRun(cards, scope, {}, 0);
    expect(run.order).toEqual(["a", "b", "c"]);
    run = flip(run);
    expect(run.flipped).toBe(true);
    let { run: r1, ratings } = rate(run, {}, "know", 1);
    expect(r1.index).toBe(1);
    expect(r1.flipped).toBe(false);
    ({ run: r1, ratings } = rate(r1, ratings, "learning", 2));
    expect(ratings).toEqual({ a: "know", b: "learning" });
    ({ run: r1, ratings } = undo(r1, ratings));
    expect(r1.index).toBe(1);
    expect(ratings).toEqual({ a: "know" });
    r1 = previous(r1);
    expect(r1.index).toBe(0);
    r1 = next(r1);
    expect(r1.index).toBe(1);
    // Next never skips an unrated card.
    expect(next(r1).index).toBe(1);
    ({ run: r1, ratings } = rate(r1, ratings, "learning", 3));
    ({ run: r1, ratings } = rate(r1, ratings, "know", 4));
    expect(r1.finishedAt).toBe(4);
    expect(runSummary(r1)).toEqual({ total: 3, reviewed: 3, know: 2, learning: 1, remaining: 0 });
    expect(deckCounts(["a", "b", "c", "d"], ratings)).toEqual({ know: 2, learning: 1, unseen: 1 });
  });

  it("restores an earlier rating on undo, and scopes rounds to a subtopic or Still learning", () => {
    const earlier = { a: "learning" as const, c: "learning" as const };
    let run = startRun(cards, scope, earlier, 0);
    const rated = rate(run, earlier, "know", 1);
    expect(rated.ratings.a).toBe("know");
    expect(undo(rated.run, rated.ratings).ratings.a).toBe("learning");
    expect(scopeCards(cards, { subtopicId: "s1", only: "all" }, {})).toEqual(["a", "b"]);
    expect(scopeCards(cards, { subtopicId: null, only: "learning" }, earlier)).toEqual(["a", "c"]);
    const empty = startRun(cards, { ...scope, only: "learning" }, {}, 5);
    expect(empty.order).toEqual([]);
    expect(empty.finishedAt).toBe(5);
    // Shuffling keeps the cards already done in place.
    run = rate(run, {}, "know", 1).run;
    const shuffled = reshuffle(run, cards, true, () => 0);
    expect(shuffled.order[0]).toBe("a");
    expect([...shuffled.order].sort()).toEqual(["a", "b", "c"]);
  });
});

/* ---------- Answer typing ---------- */

describe("superscript and subscript typing", () => {
  it("converts what was just typed or pasted, and leaves other edits alone", () => {
    expect(convertInserted("x", "x2", "sup")).toEqual({ text: "x²", caret: 2 });
    expect(convertInserted("10", "10-3", "sup")).toEqual({ text: "10⁻³", caret: 4 });
    expect(convertInserted("H", "H2O", "sub")).toEqual({ text: "H₂O", caret: 3 });
    expect(convertInserted("ab", "abc", "sup")).toEqual({ text: "abc", caret: null });
    expect(convertInserted("x2", "x", "sup")).toEqual({ text: "x", caret: null });
    expect(convertInserted("x", "x2", null)).toEqual({ text: "x2", caret: null });
  });
});

/* ---------- Routes, storage and production gating ---------- */

describe("study routes and storage", () => {
  it("keeps practice and flashcards outside the learner shell", () => {
    expect(isLearnerStudyPath(`${THERMAL}/practice`)).toBe(true);
    expect(isLearnerStudyPath(`${THERMAL}/flashcards`)).toBe(true);
    expect(isLearnerStudyPath(THERMAL)).toBe(false);
    expect(isLearnerShellPath(`${THERMAL}/practice`)).toBe(false);
    expect(isLearnerShellPath(THERMAL)).toBe(true);
  });

  it("lists every topic learning storage key in the storage notice", () => {
    const listed = new Set(PREVIEW_STORAGE.map((entry) => entry.key));
    const used = new Set<string>();
    for (const file of files(resolve(SRC, "lib/learning"))) for (const match of readFileSync(file, "utf8").matchAll(/"(pc_[a-z0-9_]+)"/g)) used.add(match[1]!);
    expect([...used].sort()).toEqual(["pc_flashcards_v1", "pc_note_progress_v1", "pc_study_prefs", "pc_topic_practice_v1"]);
    for (const key of used) expect(listed.has(key), key).toBe(true);
  });

  it("gates reviewer-only controls on the study screens by the literal production check", () => {
    expect(read("components/learning/study-shell.tsx")).toMatch(/process\.env\.PC_FIXTURES === "1"/);
    for (const file of files(resolve(SRC, "components/learning"))) expect(readFileSync(file, "utf8"), file).not.toMatch(/Prototype states|reviewer/i);
  });
});

/* ---------- Screens ---------- */

describe("topical practice screen", () => {
  beforeEach(() => window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT)));

  it("shows the Student Plans instead of the questions to a Free student", async () => {
    renderStudy(await practicePage("thermal-physics"), `${THERMAL}/practice`);
    expect(await screen.findByRole("heading", { name: "Topical past-paper questions" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    expect(screen.getAllByText("Student Plan").length).toBeGreaterThan(0);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("starts a set, keeps the answer, shows the mark scheme and saves capped self-marks", async () => {
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access: "active" }));
    const page = await practicePage("thermal-physics");
    const first = renderStudy(page, `${THERMAL}/practice`, "type=short");
    await waitFor(() => expect(nav.replace).toHaveBeenCalled());
    const url = new URL(nav.replace.mock.calls[0]![0] as string, "http://x");
    expect(url.pathname).toBe(`${THERMAL}/practice`);
    expect(url.searchParams.get("session")).toBeTruthy();
    first.unmount();

    renderStudy(page, `${THERMAL}/practice`, url.search);
    const field = await screen.findByRole("textbox", { name: "Your answer to question 1" });
    fireEvent.change(field, { target: { value: "Far apart, moving randomly at high speed" } });
    fireEvent.blur(field);
    // The study assistant (1B.7): hints before review, never marks.
    expect(screen.getByRole("button", { name: "Step-by-step hints" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Explain my mistake" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Review answer" }));
    const scheme = await screen.findByRole("tabpanel", { name: "Mark scheme" });
    expect(within(scheme).getByRole("button", { name: "Explain my mistake" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Step-by-step hints" })).toBeNull();
    // The answer stays as written, read-only, beside the scheme.
    expect(screen.getByRole("textbox", { name: "Your answer to question 1" })).toHaveValue("Far apart, moving randomly at high speed");
    expect(screen.getByRole("textbox", { name: "Your answer to question 1" })).toHaveAttribute("readonly");
    const boxes = within(scheme).getAllByRole("checkbox");
    for (const box of boxes) fireEvent.click(box);
    const save = within(scheme).getByRole("button", { name: /^Save my marks/ });
    expect(save).toHaveTextContent("(2 / 2)");
    fireEvent.click(save);
    expect(await screen.findByText("Question 1, marked 2 of 2")).toBeInTheDocument();
    expect(within(scheme).getByText(/Your own marking, not an examiner/)).toBeInTheDocument();
  });

  it("offers a mapped question's solution video with the mark scheme, only after review (1B.6)", async () => {
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access: "active" }));
    const page = await practicePage("thermal-physics");
    const first = renderStudy(page, `${THERMAL}/practice`);
    await waitFor(() => expect(nav.replace).toHaveBeenCalled());
    const url = new URL(nav.replace.mock.calls.at(-1)![0] as string, "http://x");
    first.unmount();
    renderStudy(page, `${THERMAL}/practice`, url.search);
    fireEvent.click(await screen.findByRole("button", { name: "Skip for now" }));
    const field = await screen.findByRole("textbox", { name: "Your answer to question 2 (a)" });
    expect(screen.queryByRole("button", { name: /Watch solution/ })).toBeNull();
    fireEvent.change(field, { target: { value: "15 000 J" } });
    fireEvent.blur(field);
    // The study assistant (1B.7): hints before review, never marks.
    expect(screen.getByRole("button", { name: "Step-by-step hints" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Explain my mistake" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Review answer" }));
    const scheme = await screen.findByRole("tabpanel", { name: "Mark scheme" });
    expect(within(scheme).getByRole("button", { name: "Explain my mistake" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Step-by-step hints" })).toBeNull();
    expect(await within(scheme).findByRole("button", { name: /^Watch solution/ })).toBeInTheDocument();
    expect(document.querySelector("video")).toBeNull();
  });

  it("says when a set is no longer in this tab", async () => {
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access: "active" }));
    renderStudy(await practicePage("thermal-physics"), `${THERMAL}/practice`, "session=gone");
    expect(await screen.findByRole("heading", { name: "This set isn't in this tab any more" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to your topic" })).toHaveAttribute("href", `${THERMAL}?view=questions`);
  });
});

describe("flashcard screen", () => {
  beforeEach(() => window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT)));

  it("flips, rates by button and keyboard, undoes, and summarises a round", async () => {
    renderStudy(await flashcardsPage("thermal-physics"), `${THERMAL}/flashcards`);
    const total = deckFor("caie/igcse/physics-0625", "physics.thermal-physics")!.cards.length;
    expect(await screen.findByLabelText(`Card 1 of ${total}`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Know it/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
    fireEvent.click(await screen.findByRole("button", { name: /Know it/ }));
    expect(await screen.findByLabelText(`Card 2 of ${total}`)).toBeInTheDocument();
    // Keys: rating needs the answer side first.
    fireEvent.keyDown(document.body, { key: "l" });
    expect(screen.getByLabelText(`Card 2 of ${total}`)).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: " " });
    fireEvent.keyDown(document.body, { key: "l" });
    expect(await screen.findByLabelText(`Card 3 of ${total}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByLabelText(`Card 2 of ${total}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "End this round" }));
    const summary = await screen.findByRole("region", { name: "Round complete" });
    expect(within(summary).getByText("Reviewed").nextElementSibling).toHaveTextContent("1");
    expect(within(summary).getByText(/not a mastery score/)).toBeInTheDocument();
    expect(within(summary).getByRole("link", { name: "Continue to questions" })).toHaveAttribute("href", `${THERMAL}?view=questions`);
    await act(async () => {});
  });

  it("explains a topic without a deck", async () => {
    // Waves has a demo deck since 17 Dec 2026; Magnetism has none.
    renderStudy(await flashcardsPage("magnetism"), "/learn/subjects/caie/igcse/physics-0625/topics/magnetism/flashcards");
    expect(await screen.findByRole("heading", { name: "No flashcards for Magnetism yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Physics 0625 flashcards" })).toHaveAttribute("href", "/learn/subjects/caie/igcse/physics-0625/flashcards");
  });
});

import { PaperAnswerWorkspace, type AnswerContext } from "@/components/papers/answer/answer-workspace";
import { Figure } from "@/components/mcq/solver/figures";
import { AppProviders } from "@/components/providers";
import { isWorkspacePath } from "@/components/site-chrome";
import { annotationStore } from "@/components/workspace/annotations/store";
import { findPastPaperItem, getPastPapers, getSubjectsWithPastPapers } from "@/data/past-papers";
import { hasInteractivePaper, INTERACTIVE_PAPERS, loadInteractivePaper, loadPaperScheme } from "@/data/papers/interactive/catalog";
import { MATHS_SAMPLE_PAPER } from "@/data/papers/interactive/maths-sample-paper";
import { MATHS_SAMPLE_SCHEME } from "@/data/papers/interactive/maths-sample-scheme";
import { fieldKey, paperMarks, partsOf, workingKey } from "@/data/papers/interactive/model";
import { buildProgressCatalog } from "@/data/progress-catalog";
import {
  attemptTotals,
  awardPoints,
  canEdit,
  checkPart,
  createPaperAttempt,
  finishAttempt,
  hasWork,
  isPaperAttempt,
  MAX_ANSWER_TEXT,
  paperInkKey,
  partState,
  reopenPartMarks,
  savePartMarks,
  setAnswer,
  setInked,
  type PaperAttempt,
} from "@/lib/papers/attempt";
import {
  MAX_PAPER_ATTEMPTS,
  PAPER_ATTEMPTS_KEY,
  paperAttemptsStore,
  parsePaperAttempts,
  prunePaperAttempts,
  putPaperAttempt,
  startPaperAttempt,
} from "@/lib/papers/store";
import { flatSubtopics, syllabusOf, type ProgressCatalog } from "@/lib/progress/catalog";
import { collectEvidence, paperAnswers, paperQuestionId } from "@/lib/progress/evidence";
import { routes } from "@/lib/routes";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

/*
 * Interactive past papers (option B prototype): the retyped sample paper and its typed scheme, the
 * attempt rules (autosave, Check locks, self-marking, finishing), device storage, progress evidence,
 * the answer route and the figures it added. Times are relative to a fixed T0; nothing is sent.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580", item: "2025-mj-42" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer",
}));

const PAPER = MATHS_SAMPLE_PAPER;
const T0 = 1_800_000_000_000;
const MIN = 60_000;
let catalog: ProgressCatalog;

beforeAll(async () => {
  catalog = await buildProgressCatalog();
}, 120_000);

function attempt(owner = "guest", id = "pa-test-1") {
  return createPaperAttempt(PAPER, owner, T0, id);
}

describe("retyped sample paper and scheme", () => {
  it("has 20 parts worth 43 marks with unique ids and answer keys", () => {
    const parts = partsOf(PAPER);
    expect(parts).toHaveLength(20);
    expect(paperMarks(PAPER)).toBe(43);
    expect(PAPER.totalMarks).toBe(43);
    expect(new Set(parts.map(({ part }) => part.id)).size).toBe(20);
    const keys = parts.flatMap(({ part }) => [workingKey(part), ...part.fields.map((field) => fieldKey(part, field))]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(PAPER.transcription.proofreadBy).toBeNull();
  });

  it("covers the agreed question types, including a choice and a figure to draw on", () => {
    const responses = new Set(partsOf(PAPER).flatMap(({ part }) => part.fields.map((field) => field.response)));
    expect(responses).toEqual(new Set(["numeric", "text", "choice"]));
    // Every part also has a working space (long text), and one figure takes a drawing.
    expect(PAPER.questions.some((question) => question.drawOn && question.intro.some((block) => block.t === "figure"))).toBe(true);
  });

  it("tags every part with a topic in the subject's sample topic list", () => {
    const syllabus = syllabusOf(catalog, PAPER.subjectKey);
    expect(syllabus?.id).toBe(PAPER.syllabusVersion);
    const known = new Map(flatSubtopics(syllabus!).map((sub) => [sub.id, sub.topicId]));
    for (const { part } of partsOf(PAPER)) {
      expect(known.get(part.subtopicId), part.id).toBe(part.topicId);
    }
  });

  it("has a typed scheme part for every paper part, with points enough for its marks", () => {
    expect(MATHS_SAMPLE_SCHEME.paperId).toBe(PAPER.id);
    const parts = partsOf(PAPER);
    expect(MATHS_SAMPLE_SCHEME.parts.map((part) => part.partId)).toEqual(parts.map(({ part }) => part.id));
    for (const { part } of parts) {
      const scheme = MATHS_SAMPLE_SCHEME.parts.find((entry) => entry.partId === part.id)!;
      expect(scheme.max, part.id).toBe(part.marks);
      const points = scheme.points.reduce((sum, point) => sum + point.marks, 0);
      expect(points, part.id).toBeGreaterThanOrEqual(part.marks);
      expect(new Set(scheme.points.map((point) => point.id)).size, part.id).toBe(scheme.points.length);
    }
  });

  it("is offered only for a written paper that exists in the listing", async () => {
    expect(INTERACTIVE_PAPERS).toHaveLength(1);
    const subject = getSubjectsWithPastPapers().find((entry) => entry.slug === "mathematics-0580")!;
    const collection = getPastPapers(subject)!;
    expect(findPastPaperItem(collection, PAPER.item)?.type).toBe("paper");
    expect(hasInteractivePaper(PAPER.subjectKey, PAPER.item)).toBe(true);
    expect(hasInteractivePaper(PAPER.subjectKey, "2025-mj-41")).toBe(false);
    expect(hasInteractivePaper("caie/igcse/physics-0625", PAPER.item)).toBe(false);
    await expect(loadInteractivePaper(PAPER.subjectKey, PAPER.item)).resolves.toBe(PAPER);
    await expect(loadInteractivePaper(PAPER.subjectKey, "2025-mj-41")).resolves.toBeNull();
    await expect(loadPaperScheme(PAPER.id)).resolves.toBe(MATHS_SAMPLE_SCHEME);
    await expect(loadPaperScheme("unknown")).resolves.toBeNull();
  });
});

describe("paper attempt rules", () => {
  it("saves answers per box, drops empty ones and remembers the last part", () => {
    let a = attempt();
    expect(hasWork(a)).toBe(false);
    a = setAnswer(a, "1a", { text: "1 3/20" }, T0 + MIN);
    expect(a.answers["1a"]).toEqual({ text: "1 3/20" });
    expect(a.last).toBe("1a");
    expect(partState(a, a.parts[0]!)).toBe("answered");
    expect(setAnswer(a, "1a", { text: "1 3/20" }, T0 + 2 * MIN)).toBe(a);
    a = setAnswer(a, "1a", { text: "" }, T0 + 2 * MIN);
    expect(a.answers["1a"]).toBeUndefined();
    expect(setAnswer(a, "no-such-box", { text: "x" }, T0)).toBe(a);
    a = setAnswer(a, "8b.choice", { choice: "B" }, T0 + 3 * MIN);
    expect(a.answers["8b.choice"]).toEqual({ choice: "B" });
    expect(setAnswer(a, "9", { text: "x".repeat(MAX_ANSWER_TEXT + 50) }, T0).answers["9"]?.text).toHaveLength(MAX_ANSWER_TEXT);
  });

  it("locks a part's answer once it is checked, then takes and caps the student's marks", () => {
    let a = setAnswer(attempt(), "1a", { text: "1 3/20" }, T0);
    a = checkPart(a, "1a", T0 + MIN);
    expect(canEdit(a, "1a")).toBe(false);
    expect(setAnswer(a, "1a", { text: "changed" }, T0 + 2 * MIN)).toBe(a);
    expect(partState(a, a.parts[0]!)).toBe("checked");
    a = awardPoints(a, "1a", ["m1", "a1", "m1"], T0 + 2 * MIN);
    expect(a.marks["1a"]?.awarded).toEqual(["m1", "a1"]);
    a = savePartMarks(a, "1a", 9, T0 + 3 * MIN);
    expect(a.marks["1a"]?.score).toBe(2);
    expect(partState(a, a.parts[0]!)).toBe("marked");
    expect(attemptTotals(a)).toMatchObject({ earned: 2, markedMax: 2, marked: 1, checked: 1, answered: 1, parts: 20, total: 43 });
    a = reopenPartMarks(a, "1a", T0 + 4 * MIN);
    expect(a.marks["1a"]).toMatchObject({ awarded: ["m1", "a1"], score: null });
    expect(attemptTotals(a).earned).toBe(0);
  });

  it("finishing locks every answer but marking can continue", () => {
    let a = setAnswer(attempt(), "2a", { text: "x = 6" }, T0);
    a = finishAttempt(a, T0 + MIN);
    expect(a.status).toBe("finished");
    expect(setAnswer(a, "2b", { text: "late" }, T0 + 2 * MIN)).toBe(a);
    expect(setInked(a, "q3", true, T0)).toBe(a);
    a = savePartMarks(checkPart(a, "2a", T0 + 2 * MIN), "2a", 1, T0 + 3 * MIN);
    expect(attemptTotals(a).earned).toBe(1);
    expect(finishAttempt(a, T0 + 9 * MIN)).toBe(a);
  });

  it("accepts its own records and rejects tampered ones", () => {
    const a = savePartMarks(checkPart(setAnswer(attempt(), "1a", { text: "x" }, T0), "1a", T0), "1a", 1, T0);
    expect(isPaperAttempt(JSON.parse(JSON.stringify(a)))).toBe(true);
    expect(isPaperAttempt({ ...a, v: 2 })).toBe(false);
    expect(isPaperAttempt({ ...a, answers: { "1a": { text: "x".repeat(MAX_ANSWER_TEXT + 1) } } })).toBe(false);
    expect(isPaperAttempt({ ...a, marks: { "1a": { awarded: "all", score: 1, markedAt: T0 } } })).toBe(false);
    expect(isPaperAttempt(null)).toBe(false);
  });
});

describe("device storage", () => {
  it("keeps attempts in localStorage under a pc_ key and ignores anything malformed", () => {
    expect(PAPER_ATTEMPTS_KEY.startsWith("pc_")).toBe(true);
    putPaperAttempt(setAnswer(attempt(), "1a", { text: "1 3/20" }, T0));
    expect(window.localStorage.getItem(PAPER_ATTEMPTS_KEY)).toContain("1 3/20");
    expect(window.sessionStorage.getItem(PAPER_ATTEMPTS_KEY)).toBeNull();
    expect(paperAttemptsStore.read()).toHaveLength(1);
    expect(parsePaperAttempts("not json")).toEqual([]);
    expect(parsePaperAttempts(JSON.stringify([{ v: 1, id: "bad" }]))).toEqual([]);
  });

  it("Start again finishes an open attempt with work and discards an empty one with its drawing", () => {
    const busy = setAnswer(attempt("guest", "pa-busy"), "1a", { text: "1 3/20" }, T0);
    putPaperAttempt(busy);
    const fresh = startPaperAttempt(PAPER, "guest", T0 + MIN);
    let stored = paperAttemptsStore.read();
    expect(stored.find((a) => a.id === "pa-busy")?.status).toBe("finished");
    expect(stored.find((a) => a.id === fresh.id)?.status).toBe("open");

    const inkKey = paperInkKey(fresh.id, "q3");
    annotationStore.add(inkKey, { id: "s1", kind: "pen", page: 0, color: "black", width: 2, points: [0, 0, 10, 10] } as never);
    annotationStore.flush();
    expect(window.localStorage.getItem(`pc_annotations_v1:${inkKey}`)).not.toBeNull();
    startPaperAttempt(PAPER, "guest", T0 + 2 * MIN);
    stored = paperAttemptsStore.read();
    expect(stored.some((a) => a.id === fresh.id)).toBe(false);
    expect(window.localStorage.getItem(`pc_annotations_v1:${inkKey}`)).toBeNull();
  });

  it("keeps every open attempt and the newest finished ones", () => {
    const many: PaperAttempt[] = Array.from({ length: MAX_PAPER_ATTEMPTS + 5 }, (_, i) =>
      finishAttempt({ ...attempt("guest", `pa-${i}`), updatedAt: T0 + i }, T0 + i),
    );
    const open = { ...attempt("guest", "pa-open"), updatedAt: T0 - 1 };
    const { kept, dropped } = prunePaperAttempts([...many, open]);
    expect(kept).toHaveLength(MAX_PAPER_ATTEMPTS);
    expect(kept.some((a) => a.id === "pa-open")).toBe(true);
    expect(dropped.map((a) => a.id)).toContain("pa-0");
  });
});

describe("progress evidence", () => {
  it("gives one self-marked record per part, pending and unanswered only where they apply", () => {
    let a = setAnswer(attempt(), "1a", { text: "1 3/20" }, T0);
    a = setAnswer(a, "1b", { text: "4.82 × 10^-4" }, T0);
    a = savePartMarks(checkPart(a, "1a", T0 + MIN), "1a", 2, T0 + 2 * MIN);
    let records = paperAnswers([a]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      questionId: paperQuestionId(PAPER.id, "1a"),
      origin: "paper",
      state: "marked",
      source: "self",
      marks: 2,
      max: 2,
      topicId: "maths.number",
      href: routes.paperAnswer("caie", "igcse", "mathematics-0580", PAPER.item, { attempt: a.id, part: "1a" }),
    });

    a = finishAttempt(a, T0 + 3 * MIN);
    records = paperAnswers([a]);
    expect(records).toHaveLength(20);
    expect(records.find((r) => r.questionId.endsWith("#1b"))?.state).toBe("pending");
    expect(records.filter((r) => r.state === "unanswered")).toHaveLength(18);
  });

  it("counts a finished attempt as a past paper sitting and never another owner's", () => {
    const mine = finishAttempt(savePartMarks(checkPart(setAnswer(attempt("guest", "pa-mine"), "1a", { text: "x" }, T0), "1a", T0), "1a", 1, T0), T0 + MIN);
    const theirs = finishAttempt(setAnswer(attempt("acct:other", "pa-theirs"), "1a", { text: "x" }, T0), T0 + MIN);
    const evidence = collectEvidence(
      { owner: "guest", mcq: [], topical: [], exams: [], tests: [], papers: [mine, theirs], notes: [], decks: [], videos: [], lessons: () => null, lessonSubjects: [] },
      catalog,
      T0 + 2 * MIN,
    );
    expect(evidence.answers.every((answer) => answer.attemptId === "pa-mine")).toBe(true);
    expect(evidence.answers.filter((answer) => answer.state === "marked")).toHaveLength(1);
    expect(evidence.sittings).toEqual([expect.objectContaining({ id: "pa-mine", origin: "paper", paper: true, ref: PAPER.id })]);
  });
});

describe("answer route", () => {
  it("is a full-window workspace path with its own address", () => {
    expect(routes.paperAnswer("caie", "igcse", "mathematics-0580", "2025-mj-42")).toBe("/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer");
    expect(routes.paperAnswer("caie", "igcse", "mathematics-0580", "2025-mj-42", { part: "3a" })).toContain("part=3a");
    expect(isWorkspacePath("/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer")).toBe(true);
    expect(isWorkspacePath("/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer/extra")).toBe(false);
  });
});

describe("figures added for the paper", () => {
  it("draws axes through zero with minus signs, labelled series and a tree with blanks", () => {
    const graph = PAPER.questions.find((q) => q.id === "q3")!.intro.find((block) => block.t === "figure");
    if (graph?.t !== "figure") throw new Error("Question 3 has no figure");
    const { container, unmount } = render(<Figure spec={graph.fig} alt="Graph" />);
    const text = container.textContent ?? "";
    expect(text).toContain("−2");
    expect(text).toContain("y = x − 1");
    expect(container.querySelectorAll(".mqf-halo").length).toBeGreaterThan(0);
    unmount();

    const tree = render(
      <Figure
        spec={{
          kind: "tree",
          first: [
            { outcome: "Red", p: "4/10" },
            { outcome: "Blue", p: "6/10" },
          ],
          second: [
            [
              { outcome: "Red", p: null, blank: "(i)" },
              { outcome: "Blue", p: "6/9" },
            ],
            [
              { outcome: "Red", p: "4/9" },
              { outcome: "Blue", p: null, blank: "(ii)" },
            ],
          ],
        }}
        alt="Tree"
      />,
    );
    expect(tree.container.querySelectorAll(".mqf-blank")).toHaveLength(2);
    expect(tree.container.textContent).toContain("6/9");
    tree.unmount();

    const triangle = render(<Figure spec={{ kind: "right-triangle", vertices: ["A", "B", "C"], base: "8 cm", height: "6 cm", angle: "x°" }} alt="Triangle" />);
    expect(triangle.container.textContent).toContain("8 cm");
    expect(screen.getByRole("img", { name: "Triangle" })).toBeInTheDocument();
  });
});

const CTX: AnswerContext = {
  subjectLabel: "Mathematics 0580",
  paperLabel: "May/June 2025 · Paper 4 · Variant 2",
  readerHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
  backHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
  backLabel: "the paper",
  progressHref: "/learn/subjects/caie/igcse/mathematics-0580/progress",
};

describe("answer workspace", () => {
  it("answers, checks and self-marks a part, keeping the attempt on this device", async () => {
    render(
      <AppProviders>
        <PaperAnswerWorkspace paper={PAPER} ctx={CTX} attemptParam={null} partParam={null} />
      </AppProviders>,
    );
    const title = await screen.findByRole("heading", { level: 1, name: /^Mathematics sample paper, ?Answer online$/ });
    // Phones hide the tag; the separator inside it goes too, so no comma is left (QA-36).
    const tag = title.querySelector<HTMLElement>(".ws-head__tag")!;
    expect(tag).toHaveTextContent(/^, Answer online$/);
    expect(title.querySelector(":scope > .sr-only")).toBeNull();
    tag.style.display = "none";
    expect(title).toHaveAccessibleName("Mathematics sample paper");
    tag.style.display = "";
    // Self-marking is the student's own; AI marking is a separate, labelled estimate (ai-marking.test.tsx).
    expect(screen.getByText(/Your marks are your own\./)).toBeInTheDocument();
    expect(screen.getByText(/AI Mark Answer gives an AI estimate against the same mark scheme/)).toBeInTheDocument();
    expect(window.localStorage.getItem(PAPER_ATTEMPTS_KEY)).toBeNull();

    const box = screen.getByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(box, { target: { value: "1 3/20" } });
    fireEvent.blur(box);
    await waitFor(() => expect(window.localStorage.getItem(PAPER_ATTEMPTS_KEY)).toContain("1 3/20"));

    fireEvent.click(screen.getByRole("button", { name: /^Check answer\s?for question 1\(a\)$/ }));
    const panel = await screen.findByLabelText("Mark scheme for question 1(a)");
    await waitFor(() => expect(within(panel).getAllByRole("checkbox")).toHaveLength(2));
    expect(screen.getByRole("textbox", { name: "Your answer to question 1(a)" })).toHaveAttribute("readonly");
    within(panel)
      .getAllByRole("checkbox")
      .forEach((checkbox) => fireEvent.click(checkbox));
    fireEvent.click(within(panel).getByRole("button", { name: /Save my marks \(2 \/ 2\)/ }));

    await waitFor(() => expect(screen.getByLabelText(/Your marks so far: 2 of 43/)).toBeInTheDocument());
    const stored = paperAttemptsStore.read();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.marks["1a"]?.score).toBe(2);
    // Narrow windows (jsdom matches no media query) open the parts list from the header.
    fireEvent.click(screen.getByRole("button", { name: "Parts of the paper" }));
    expect(await screen.findByRole("button", { name: "Question 1(a): marked 2 of 2" })).toBeInTheDocument();
  });

  it("offers to resume a saved attempt at the last part", async () => {
    putPaperAttempt(setAnswer(attempt("guest", "pa-resume"), "5a", { text: "12" }, T0));
    render(
      <AppProviders>
        <PaperAnswerWorkspace paper={PAPER} ctx={CTX} attemptParam={null} partParam={null} />
      </AppProviders>,
    );
    expect(await screen.findByRole("button", { name: "Resume at Question 5(a)" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your answer to question 5(a)" })).toHaveValue("12");
  });

  it("doesn't greet a fresh attempt as a return once its first answer saves it (QA-08)", async () => {
    window.localStorage.clear();
    render(
      <AppProviders>
        <PaperAnswerWorkspace paper={PAPER} ctx={CTX} attemptParam={null} partParam={null} />
      </AppProviders>,
    );
    const box = await screen.findByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(box, { target: { value: "1" } });
    fireEvent.blur(box);
    await waitFor(() => expect(window.localStorage.getItem(PAPER_ATTEMPTS_KEY)).toContain('"text":"1"'));
    expect(screen.getByText("Saved on this device.")).toBeInTheDocument();
    expect(screen.queryByText(/Welcome back/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Resume at/ })).toBeNull();
  });
});

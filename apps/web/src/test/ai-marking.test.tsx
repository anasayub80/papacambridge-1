import { aiPreviewStore } from "@/components/papers/answer/ai-marking";
import { PaperAnswerWorkspace, type AnswerContext } from "@/components/papers/answer/answer-workspace";
import { AppProviders } from "@/components/providers";
import type { PartScheme } from "@/data/learning/model";
import { MATHS_SAMPLE_PAPER } from "@/data/papers/interactive/maths-sample-paper";
import { MATHS_SAMPLE_SCHEME } from "@/data/papers/interactive/maths-sample-scheme";
import { partsOf, type PaperPart } from "@/data/papers/interactive/model";
import { aiMarkingAccess, aiMarkingPlansLink, samplePlanHolding, type AiMarkingViewer } from "@/lib/access/ai-marking-access";
import { resourceAccess, type PlanHolding } from "@/lib/access/resource-access";
import { countsTowardProgress } from "@/lib/assistant/marking/feedback";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY } from "@/lib/learner-state";
import {
  aiEstimate,
  aiOutcome,
  aiResultProblems,
  answerKey,
  checkAiResult,
  partAnswerText,
  requestAiMarking,
  type AiMarkingRequest,
  type AiMarkingResult,
} from "@/lib/papers/ai-marking";
import { markPrepared, PREPARED_ANSWERS, AI_MARKING_FIXTURE_MARKER } from "@/lib/papers/ai-marking-fixtures";
import { attemptTotals, createPaperAttempt, setAnswer } from "@/lib/papers/attempt";
import { paperAttemptsStore } from "@/lib/papers/store";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * AI marking in Answer Online (owner brief, 14 Dec 2026): the central access check, the estimate
 * (partial marks, capped at the part's marks), the checks every result passes, the honest
 * "mark it yourself" and "no mark scheme" results, the separation from self-marks and progress,
 * and the fixture boundary. The marker is the prepared sample one; nothing is sent anywhere.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ board: "caie", qualification: "igcse", subject: "mathematics-0580", item: "2025-mj-42" }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42/answer",
}));

const PAPER = MATHS_SAMPLE_PAPER;
const SCOPE = { board: "caie", qualification: "igcse" } as const;
const plan = (state: PlanHolding["state"], board: PlanHolding["board"] = "caie", qualification = "igcse"): PlanHolding => ({ state, board, qualification });
const signedIn = (holding: PlanHolding | null): AiMarkingViewer => ({ signedIn: true, plan: holding });
const partById = (id: string): PaperPart => partsOf(PAPER).find(({ part }) => part.id === id)!.part;
const schemeFor = (id: string): PartScheme => MATHS_SAMPLE_SCHEME.parts.find((entry) => entry.partId === id)!;
const request = (partId: string, fields: Record<string, string>, working = ""): AiMarkingRequest => ({
  paperId: PAPER.id,
  paperVersion: PAPER.version,
  schemeVersion: MATHS_SAMPLE_SCHEME.version,
  partId,
  answer: { fields, working },
});

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  aiPreviewStore.set("normal");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

/* ---------- Access (one central check) ---------- */

describe("aiMarkingAccess", () => {
  it("waits for the session, and closes for signed-out visitors and free students", () => {
    expect(aiMarkingAccess(null, SCOPE)).toEqual({ status: "checking" });
    expect(aiMarkingAccess({ signedIn: false, plan: plan("active") }, SCOPE)).toEqual({ status: "locked", reason: "guest" });
    expect(aiMarkingAccess(signedIn(null), SCOPE)).toEqual({ status: "locked", reason: "free" });
  });

  it("opens with a running Student Plan for the paper's own board and level, ending soon included", () => {
    expect(aiMarkingAccess(signedIn(plan("active")), SCOPE)).toEqual({ status: "open", ending: false });
    expect(aiMarkingAccess(signedIn(plan("expiring")), SCOPE)).toEqual({ status: "open", ending: true });
  });

  it("closes again when the plan has ended, and for another board's or level's plan", () => {
    expect(aiMarkingAccess(signedIn(plan("expired")), SCOPE)).toEqual({ status: "locked", reason: "expired" });
    expect(aiMarkingAccess(signedIn(plan("active", "edexcel")), SCOPE)).toEqual({ status: "locked", reason: "other-board" });
    expect(aiMarkingAccess(signedIn(plan("active", "caie", "as-a-level")), SCOPE)).toEqual({ status: "locked", reason: "other-level" });
  });

  it("leaves individually bought resources alone: owning one neither opens AI marking nor changes its own access", () => {
    const bought = { id: "caie-igcse-mathematics-0580-predicted-papers", board: "caie", qualification: "igcse", inPlan: true } as const;
    // A purchase keeps opening the resource after the plan ends, exactly as before AI marking existed.
    expect(resourceAccess({ signedIn: true, owned: [bought.id], plan: plan("expired") }, bought).state).toBe("owned");
    expect(resourceAccess({ signedIn: true, owned: [bought.id], plan: null }, bought).state).toBe("owned");
    // AI marking takes no purchases into account: a free student who bought something is still free here.
    expect(aiMarkingAccess(signedIn(null), SCOPE)).toEqual({ status: "locked", reason: "free" });
  });

  it("maps the prototype's sample plan to the student's study level, else the sample student's", () => {
    const fallback = { board: "caie", qualification: "igcse" } as const;
    expect(samplePlanHolding("free", { board: "caie", qualification: "igcse" }, fallback)).toBeNull();
    expect(samplePlanHolding("active", { board: "caie", qualification: "as-a-level" }, fallback)).toEqual(plan("active", "caie", "as-a-level"));
    expect(samplePlanHolding("expired", null, fallback)).toEqual(plan("expired"));
    expect(samplePlanHolding("expiring", { board: null, qualification: null }, fallback)).toEqual(plan("expiring"));
  });

  it("links to the plans page at the paper's board and level, naming no plan while inclusions are unconfirmed", () => {
    expect(aiMarkingPlansLink(SCOPE)).toEqual({ label: "See Student Plans", href: "/pricing?board=caie&level=igcse#plans" });
    // AS & A Level is sold as three plan levels: the student chooses.
    expect(aiMarkingPlansLink({ board: "caie", qualification: "as-a-level" }).href).toBe("/pricing?board=caie#plans");
  });
});

/* ---------- The estimate ---------- */

describe("aiEstimate", () => {
  const scheme: PartScheme = {
    partId: "x",
    max: 3,
    points: [
      { id: "p1", marks: 1, c: ["one"] },
      { id: "p2", marks: 2, c: ["two"] },
      { id: "p3", marks: 1, c: ["three"] },
    ],
  };

  it("adds each point's marks, counting what a partly achieved point earns", () => {
    expect(aiEstimate(scheme, [{ pointId: "p1", awarded: 1 }, { pointId: "p2", awarded: 1 }, { pointId: "p3", awarded: 0 }])).toEqual({ raw: 2, score: 2, capped: false });
  });

  it("caps at the part's marks and at 'any n from', never above a point's own marks or below 0", () => {
    expect(aiEstimate(scheme, [{ pointId: "p1", awarded: 1 }, { pointId: "p2", awarded: 2 }, { pointId: "p3", awarded: 1 }])).toEqual({ raw: 4, score: 3, capped: true });
    expect(aiEstimate({ ...scheme, anyOf: 2 }, [{ pointId: "p1", awarded: 1 }, { pointId: "p2", awarded: 2 }])).toEqual({ raw: 3, score: 2, capped: true });
    expect(aiEstimate(scheme, [{ pointId: "p2", awarded: 9 }, { pointId: "p1", awarded: -4 }, { pointId: "invented", awarded: 5 }])).toEqual({ raw: 2, score: 2, capped: false });
  });
});

/* ---------- Every result is checked against the scheme and the answer ---------- */

describe("checkAiResult", () => {
  const ask = request("1a", { "1a": "23/20" }, "15/20 + 8/20 = 23/20");
  const good: Extract<AiMarkingResult, { kind: "estimate" }> = {
    kind: "estimate",
    origin: "service",
    partId: "1a",
    schemeVersion: MATHS_SAMPLE_SCHEME.version,
    max: 2,
    estimate: 1,
    points: [
      { pointId: "m1", status: "achieved", awarded: 1, reason: ["Method shown."], evidence: "15/20 + 8/20" },
      { pointId: "a1", status: "not-achieved", awarded: 0, reason: ["Not a mixed number."] },
    ],
    summary: ["1 of 2."],
    feedback: { correct: [], wrong: [], improve: [] },
  };

  it("shows a result that matches the scheme, the answer and its own total", () => {
    expect(aiResultProblems(good, schemeFor("1a"), ask)).toEqual([]);
    expect(checkAiResult(good, schemeFor("1a"), ask)).toBe(good);
  });

  it("never shows invented points, marks without evidence, or totals that don't add up", () => {
    const bad = (change: Partial<typeof good>) => checkAiResult({ ...good, ...change }, schemeFor("1a"), ask);
    const invented = bad({ points: [...good.points, { pointId: "x9", status: "achieved", awarded: 1, reason: ["?"], evidence: "23/20" }] });
    expect(invented).toMatchObject({ kind: "manual", reason: "failed-checks" });
    expect(bad({ points: [{ ...good.points[0]!, evidence: undefined }, good.points[1]!] })).toMatchObject({ kind: "manual", reason: "failed-checks" });
    // Evidence must be words from this answer, not from anywhere.
    expect(bad({ points: [{ ...good.points[0]!, evidence: "1 3/20" }, good.points[1]!] })).toMatchObject({ kind: "manual", reason: "failed-checks" });
    expect(bad({ estimate: 2 })).toMatchObject({ kind: "manual" });
    expect(bad({ max: 3 })).toMatchObject({ kind: "manual" });
    expect(bad({ points: [good.points[0]!] })).toMatchObject({ kind: "manual" });
    expect(bad({ points: [{ ...good.points[0]!, status: "partial" }, good.points[1]!] })).toMatchObject({ kind: "manual" });
    expect(bad({ points: [good.points[0]!, { ...good.points[1]!, status: "achieved" }] })).toMatchObject({ kind: "manual" });
    expect(bad({ schemeVersion: "older" })).toMatchObject({ kind: "manual" });
  });

  it("makes no estimate without a mark scheme, and invents none", () => {
    expect(checkAiResult(good, null, ask)).toEqual({ kind: "no-scheme", partId: "1a" });
    expect(checkAiResult(good, { partId: "1a", max: 2, points: [] }, ask)).toEqual({ kind: "no-scheme", partId: "1a" });
  });
});

/* ---------- The sample marker (fixtures) ---------- */

describe("prepared sample results", () => {
  it("passes every prepared estimate through the same checks, against the real sample scheme", () => {
    for (const entry of PREPARED_ANSWERS) {
      const scheme = schemeFor(entry.partId);
      expect(entry.sample).toBe(AI_MARKING_FIXTURE_MARKER);
      const ask = request(entry.partId, entry.fields, entry.working);
      const result = markPrepared(ask);
      if (entry.result.kind === "unreliable") {
        expect(result).toMatchObject({ kind: "manual", reason: "unreliable" });
        continue;
      }
      expect(result.kind, entry.id).toBe("estimate");
      if (result.kind !== "estimate") continue;
      expect(aiResultProblems(result, scheme, ask), entry.id).toEqual([]);
      // Every point of the scheme gets a result; none outside it.
      expect(result.points.map((point) => point.pointId).sort()).toEqual(scheme.points.map((point) => point.id).sort());
    }
  });

  it("supports partial marks: 1(a) scores 1 of 2 and 5(a) 1 of 4 with a partly achieved point", () => {
    const improper = markPrepared(request("1a", { "1a": "23/20" }, "15/20 + 8/20 = 23/20"));
    expect(improper).toMatchObject({ kind: "estimate", estimate: 1, max: 2 });
    const mean = markPrepared(request("5a", { "5a": "11.9" }, "2.5 x 4 + 7.5 x 9 + 12.5 x 12 + 17.5 x 7 + 22.5 x 3 = 417.5. 417.5 / 35 = 11.93"));
    expect(mean).toMatchObject({ kind: "estimate", estimate: 1, max: 4 });
    expect(mean.kind === "estimate" && mean.points.map((point) => point.status)).toEqual(["partial", "not-achieved", "achieved", "not-achieved"]);
  });

  it("accepts the scheme's alternatives (another reason in 8(b), $30 in 11(a)) and refuses No without a reason", () => {
    expect(markPrepared(request("8b", { "8b.choice": "No", "8b.reason": "101 - 3 = 98, and 98 is not a multiple of 4" }))).toMatchObject({ estimate: 1 });
    expect(markPrepared(request("11a", { "11a": "30" }, "33.60 ÷ 1.12 = 30"))).toMatchObject({ estimate: 3, max: 3 });
    expect(markPrepared(request("8b", { "8b.choice": "No", "8b.reason": "" }))).toMatchObject({ kind: "estimate", estimate: 0 });
  });

  it("asks the student to mark anything else themselves, never borrowing a prepared mark", () => {
    expect(markPrepared(request("1a", { "1a": "1 3/20" }, "my own working"))).toMatchObject({ kind: "manual", reason: "not-prepared" });
    expect(markPrepared(request("2a", { "2a": "6" }, "3x = 18"))).toMatchObject({ kind: "manual", reason: "not-prepared" });
    expect(markPrepared({ ...request("1a", { "1a": "1 3/20" }, "15/20 + 8/20 = 23/20"), paperId: "another/paper" })).toMatchObject({ kind: "manual" });
    // Case, spacing and the ×, ÷ and minus signs don't stop a prepared answer from being recognised.
    expect(markPrepared(request("1a", { "1a": " 1  3/20 " }, "15/20 +  8/20 = 23/20."))).toMatchObject({ kind: "estimate", estimate: 2 });
  });

  it("says when an answer can't be marked reliably (10(b) without brackets), and marks the bracketed edit", () => {
    expect(markPrepared(request("10b", { "10b": "√A ÷ 4π" }, "r² = A ÷ 4π"))).toMatchObject({ kind: "manual", reason: "unreliable" });
    expect(markPrepared(request("10b", { "10b": "√(A ÷ 4π)" }, "r² = A ÷ 4π"))).toMatchObject({ kind: "estimate", estimate: 2 });
  });

  it("sends only the part and its answer: no name, email, account or attempt", () => {
    const attempt = setAnswer(createPaperAttempt(PAPER, "acct:sample", 1, "pa-1"), "1a", { text: "1 3/20" }, 2);
    const ask = request("1a", partAnswerText(partById("1a"), attempt).fields, "");
    expect(Object.keys(ask).sort()).toEqual(["answer", "paperId", "paperVersion", "partId", "schemeVersion"]);
    expect(JSON.stringify(ask)).not.toMatch(/acct:|pa-1|student@example\.com|Sample Student/);
  });

  it("refuses to mark outside the fixture environment, and previews a missing scheme and a failure for reviewers", async () => {
    await expect(requestAiMarking(request("1a", { "1a": "1 3/20" }, "15/20 + 8/20 = 23/20"), schemeFor("1a"), "no-scheme")).resolves.toEqual({ kind: "no-scheme", partId: "1a" });
    await expect(requestAiMarking(request("1a", { "1a": "1 3/20" }, ""), schemeFor("1a"), "fail")).rejects.toThrow();
    vi.stubEnv("PC_FIXTURES", "0");
    await expect(requestAiMarking(request("1a", { "1a": "1 3/20" }, "15/20 + 8/20 = 23/20"), schemeFor("1a"))).rejects.toThrow(/isn't available/);
  });
});

/* ---------- Kept apart from self-marks, totals and progress ---------- */

describe("separation", () => {
  it("records an estimate as an AI estimate, which progress never counts", () => {
    const result = markPrepared(request("1a", { "1a": "23/20" }, "15/20 + 8/20 = 23/20"));
    const outcome = aiOutcome(result, `${PAPER.id}#1a`);
    expect(outcome).toMatchObject({ source: "ai-estimate", score: 1, max: 2 });
    expect(countsTowardProgress(outcome!)).toBe(false);
    expect(aiOutcome({ kind: "no-scheme", partId: "1a" }, "q")).toBeNull();
  });

  it("notices a changed answer (and ignores spacing and case)", () => {
    const base = setAnswer(createPaperAttempt(PAPER, "guest", 1, "pa-x"), "1a", { text: "23/20" }, 2);
    const part = partById("1a");
    const same = setAnswer(base, "1a", { text: " 23/20 " }, 3);
    const changed = setAnswer(base, "1a", { text: "1 3/20" }, 3);
    expect(answerKey(partAnswerText(part, same))).toBe(answerKey(partAnswerText(part, base)));
    expect(answerKey(partAnswerText(part, changed))).not.toBe(answerKey(partAnswerText(part, base)));
    // A choice is sent as its option's text.
    const chose = setAnswer(base, "8b.choice", { choice: "B" }, 4);
    expect(partAnswerText(partById("8b"), chose).fields["8b.choice"]).toBe("No");
  });
});

/* ---------- The workspace ---------- */

const CTX: AnswerContext = {
  subjectLabel: "Mathematics 0580",
  paperLabel: "May/June 2025 · Paper 4 · Variant 2",
  readerHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
  backHref: "/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42",
  backLabel: "the paper",
  progressHref: "/learn/subjects/caie/igcse/mathematics-0580/progress",
};

function asStudent(access: "free" | "active" | "expiring" | "expired" | null) {
  if (access === null) return;
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access }));
}

async function openPaper(access: "free" | "active" | "expiring" | "expired" | null) {
  asStudent(access);
  render(
    <AppProviders>
      <PaperAnswerWorkspace paper={PAPER} ctx={CTX} attemptParam={null} partParam={null} />
    </AppProviders>,
  );
  await screen.findByRole("heading", { level: 1, name: /Mathematics sample paper/ });
}

function answer1a(working: string, text: string) {
  const work = screen.getByRole("textbox", { name: "Working for question 1(a) (optional)" });
  fireEvent.change(work, { target: { value: working } });
  fireEvent.blur(work);
  const box = screen.getByRole("textbox", { name: "Your answer to question 1(a)" });
  fireEvent.change(box, { target: { value: text } });
  fireEvent.blur(box);
}

const part1a = () => document.getElementById("pa-part-1a")!;
const aiButton = () => within(part1a()).getByRole("button", { name: /^AI Mark Answer\s?for question 1\(a\)/ });

describe("AI Mark Answer in the answer workspace", () => {
  it("marks a paid student's answer, shows each point and the estimate, and leaves their own marks alone", async () => {
    await openPaper("active");
    answer1a("15/20 + 8/20 = 23/20", "23/20");
    await waitFor(() => expect(paperAttemptsStore.read()[0]?.answers["1a"]?.text).toBe("23/20"));

    fireEvent.click(aiButton());
    const panel = await within(part1a()).findByRole("region", { name: "AI marking for question 1(a)" });
    await waitFor(() => expect(panel).toHaveAttribute("data-kind", "estimate"));
    expect(within(panel).getByText("AI estimate — check the mark scheme")).toBeInTheDocument();
    expect(within(panel).getByText("Sample result")).toBeInTheDocument();
    expect(panel).toHaveTextContent(/1 \/ 2\s*marks/);
    expect(within(panel).getByText(/Achieved · 1 of 1 mark/)).toBeInTheDocument();
    expect(within(panel).getByText(/Not achieved · 0 of 1 mark/)).toBeInTheDocument();
    expect(within(panel).getByText("What you did well")).toBeInTheDocument();
    expect(within(panel).getByText("How to improve")).toBeInTheDocument();
    expect(within(panel).getByText(/Not an official or examiner’s mark/)).toBeInTheDocument();
    // Announced politely; focus stays on the action.
    expect(within(part1a()).getByRole("status")).toHaveTextContent("AI estimate for question 1(a): 1 of 2 marks. Marking points: 1 achieved, 1 not achieved.");

    // Self-marks, the attempt and the running total are untouched.
    const stored = paperAttemptsStore.read()[0]!;
    expect(stored.marks).toEqual({});
    expect(stored.checked).toEqual([]);
    expect(attemptTotals(stored).earned).toBe(0);
    expect(screen.getByLabelText(/Your marks so far: 0 of 43/)).toBeInTheDocument();
    expect(window.localStorage.getItem("pc_paper_attempts_v1")).not.toMatch(/ai-estimate|estimate/);

    // Manual marking stays: the mark scheme opens with nothing ticked.
    fireEvent.click(within(panel).getByRole("button", { name: /Mark it yourself/ }));
    const scheme = await screen.findByLabelText("Mark scheme for question 1(a)", { selector: ".pa-scheme" });
    await waitFor(() => expect(within(scheme).getAllByRole("checkbox")).toHaveLength(2));
    within(scheme)
      .getAllByRole("checkbox")
      .forEach((checkbox) => expect(checkbox).not.toBeChecked());
    expect(within(scheme).getByRole("button", { name: /Save my marks \(0 \/ 2\)/ })).toBeInTheDocument();
  });

  it("clears a stale estimate when the answer changes, and marks the edited answer again", async () => {
    await openPaper("active");
    answer1a("15/20 + 8/20 = 23/20", "23/20");
    fireEvent.click(aiButton());
    await waitFor(() => expect(part1a().querySelector(".pa-ai")).toHaveAttribute("data-kind", "estimate"));

    const box = screen.getByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(box, { target: { value: "1 3/20" } });
    fireEvent.blur(box);
    expect(await within(part1a()).findByText(/^You changed your answer, so its AI estimate was cleared\./)).toBeInTheDocument();
    expect(within(part1a()).getByRole("status")).toHaveTextContent("Your answer to question 1(a) changed, so its AI estimate was cleared.");
    expect(part1a().querySelector("[data-kind=estimate]")).toBeNull();

    fireEvent.click(aiButton());
    await waitFor(() => expect(part1a().querySelector(".pa-ai")).toHaveTextContent(/2 \/ 2\s*marks/));
  });

  it("says honestly when it can't mark an answer, and when there's no mark scheme", async () => {
    await openPaper("active");
    answer1a("3/4 + 2/5 = 1.15", "1.15");
    fireEvent.click(aiButton());
    const manual = await within(part1a()).findByText("Mark this answer yourself");
    expect(manual.closest(".pa-ai")).toHaveTextContent("No estimate was made, so no marks were given.");
    expect(part1a().querySelector(".pa-ai__num")).toBeNull();

    act(() => aiPreviewStore.set("no-scheme"));
    const box = screen.getByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(box, { target: { value: "1 3/20" } });
    fireEvent.blur(box);
    fireEvent.click(aiButton());
    expect(await within(part1a()).findByText("No mark scheme to mark against")).toBeInTheDocument();
  });

  it("asks for an answer first instead of marking an empty part", async () => {
    await openPaper("active");
    fireEvent.click(aiButton());
    expect(await within(part1a()).findByText("Write your answer first")).toBeInTheDocument();
  });

  it.each([
    ["free students", "free" as const, "AI marking needs a Student Plan"],
    ["students whose plan has ended", "expired" as const, "Your Student Plan has ended, so AI marking is off"],
    ["signed-out visitors", null, "AI marking needs a Student Plan"],
  ])("shows %s why AI marking is closed, with the way to a plan, and keeps self-marking", async (_who, access, title) => {
    await openPaper(access);
    answer1a("15/20 + 8/20 = 23/20", "1 3/20");
    const button = aiButton();
    expect(button).toHaveAccessibleName(/^AI Mark Answer\s?for question 1\(a\), needs a Student Plan$/);
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const note = await within(part1a()).findByText(title);
    const region = note.closest("section")!;
    expect(within(region).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing?board=caie&level=igcse#plans");
    expect(within(region).queryByRole("link", { name: "Sign in" }) !== null).toBe(access === null);
    expect(part1a().querySelector("[data-kind=estimate]")).toBeNull();
    // Self-marking works as before.
    fireEvent.click(within(part1a()).getByRole("button", { name: /^Check answer\s?for question 1\(a\)$/ }));
    expect(await screen.findByLabelText("Mark scheme for question 1(a)", { selector: ".pa-scheme" })).toBeInTheDocument();
  });

  it("says AI marking isn't available yet in an ordinary build, for every student", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    await openPaper("free");
    expect(screen.getByText("AI marking isn’t available yet.")).toBeInTheDocument();
    answer1a("15/20 + 8/20 = 23/20", "1 3/20");
    fireEvent.click(within(part1a()).getByRole("button", { name: /^AI Mark Answer\s?for question 1\(a\), not available yet$/ }));
    expect(await within(part1a()).findByText("AI marking isn’t available yet")).toBeInTheDocument();
    expect(part1a().querySelector("[data-kind]")).toBeNull();
    // No reviewer previews or prepared answers outside the fixture environment.
    expect(screen.queryByText("Prepared answers (prototype)")).toBeNull();
  });
});

/* ---------- Fixture boundary ---------- */

describe("fixture boundary", () => {
  const SRC = resolve(import.meta.dirname, "..");
  function sourceFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name !== "test") sourceFiles(path, out);
      } else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(path);
    }
    return out;
  }

  it("loads the prepared results only from the marker, behind the literal guard", () => {
    const importers = sourceFiles(SRC).filter((file) => /(?:from\s+|import\()"[^"]*ai-marking-fixtures"/.test(readFileSync(file, "utf8")));
    expect(importers.map((file) => relative(SRC, file))).toEqual(["lib/papers/ai-marking.ts"]);
    const marker = readFileSync(resolve(SRC, "lib/papers/ai-marking.ts"), "utf8");
    expect(marker.match(/if \(process\.env\.PC_FIXTURES === "1"\) \{[\s\S]*?import\("\.\/ai-marking-fixtures"\)/g)).toHaveLength(2);
  });

  it("fails the bundle check if the fixture marker ships", () => {
    const script = readFileSync(resolve(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8");
    expect(script).toContain(JSON.stringify(AI_MARKING_FIXTURE_MARKER));
    for (const label of ["Preview states (dev only)", "Prepared answers (prototype)", "Slow marking (processing state)"]) expect(script).toContain(JSON.stringify(label));
  });
});

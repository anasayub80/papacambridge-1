/**
 * The Mark My Answers landing page (owner brief, 19 Dec 2026, Phase 4), at `/features/mark-my-answers`:
 * public, accurate about access (Premium, every Student Plan), no prices, and demonstrating marking in
 * the answer workspace with its own components: the mark scheme, ticks, saved marks and the total, and
 * AI Mark Answer with sample results written in advance (labelled), all in memory.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { markMyAnswersDemoSetup, NO_SAMPLE_RESULT } from "@/data/features/mark-my-answers-demo";
import { MARK_MY_ANSWERS_PAGE } from "@/data/features/mark-my-answers-page";
import { loadInteractivePaper, loadPaperScheme } from "@/data/papers/interactive/catalog";
import { partsOf } from "@/data/papers/interactive/model";
import { aiEstimate, checkAiResult, partAnswerText } from "@/lib/papers/ai-marking";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/mark-my-answers",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("mark-my-answers"));
  return render(<AppProviders>{page}</AppProviders>);
}

function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

/** A question's heading in the paper ("Question 1"; the word is a separate run of text). */
const questionHeading = (n: number) => new RegExp(`^Question\\s*${n}$`);
/** A name built from visible text and a screen-reader-only run ("Check answer" + " for question 1(a)"): any spacing between runs. */
const loose = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*")}$`);

const storage = () => ({ local: { ...window.localStorage }, session: { ...window.sessionStorage } });

async function demoReady() {
  const demo = within(screen.getByRole("region", { name: "Try marking" }));
  await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: questionHeading(1) })).toBeInTheDocument(), { timeout: 20_000 });
  return demo;
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("Mark My Answers landing page", () => {
  it("has its own title, description and canonical address", async () => {
    const meta = await generateMetadata(params("mark-my-answers"));
    expect(meta.title).toBe("Mark My Answers: mark past paper answers with feedback");
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/mark-my-answers");
  });

  it("is one page with one h1 and the brief's sections in order (no recorded screens)", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Mark your answers, point by point." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Try marking",
      "Why mark your answers here",
      "How it works",
      "Everything in Mark My Answers",
      "Included in every Student Plan",
      "Related features",
      "Questions about Mark My Answers",
      "Mark your next paper.",
    ]);
  });

  it("says it is Premium and in every Student Plan, from the plans, with no price", async () => {
    const { container } = await renderPage();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Mark My Answers·Premium");
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Go, Plus, Pro and Ultra");
    const access = screen.getByRole("region", { name: "Included in every Student Plan" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In every plan: Go, Plus, Pro and Ultra")).toBeInTheDocument();
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b|Free for everyone/i);
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Open Mark My Answers/ })[0]).toHaveAttribute("href", "/boards/caie/past-papers"));
  });

  it("describes AI marking as an estimate beside the student's own marks, and claims no coverage", () => {
    const copy = JSON.stringify(MARK_MY_ANSWERS_PAGE);
    expect(copy).not.toMatch(/every past paper|all past papers|any past paper|official mark scheme|every subject|every board|guarantee|full papers/i);
    expect(copy).not.toMatch(/\$\s?\d|USD|£|per month|\d+%/);
    expect(MARK_MY_ANSWERS_PAGE.faqs.find((faq) => faq.id === "reliable")!.a).toMatch(/an estimate, not an official mark/);
    expect(MARK_MY_ANSWERS_PAGE.faqs.find((faq) => faq.id === "schemes")!.a).toMatch(/synthetic samples written by PapaCambridge for CAIE IGCSE Mathematics 0580/);
    expect(MARK_MY_ANSWERS_PAGE.benefits.items).toHaveLength(3);
    for (const line of MARK_MY_ANSWERS_PAGE.hero.title) expect(line.length).toBeLessThanOrEqual(22);
  });

  it("writes sample AI results that pass the same checks against the mark scheme as a real result", async () => {
    const setup = markMyAnswersDemoSetup()!;
    expect(setup.results.map((result) => result.partId)).toEqual(["1a", "1b", "2a", "2b"]);
    const paper = (await loadInteractivePaper(setup.subjectKey, setup.item))!;
    const scheme = (await loadPaperScheme(setup.paperId))!;
    const estimates: Record<string, number> = {};
    for (const { part } of partsOf(paper).filter(({ part }) => setup.results.some((result) => result.partId === part.id))) {
      const sample = setup.results.find((result) => result.partId === part.id)!;
      const partScheme = scheme.parts.find((entry) => entry.partId === part.id)!;
      const request = { paperId: paper.id, paperVersion: paper.version, schemeVersion: scheme.version, partId: part.id, answer: partAnswerText(part, { answers: setup.answers }) };
      const estimate = aiEstimate(partScheme, sample.points).score;
      const result = checkAiResult(
        { kind: "estimate", origin: "sample", partId: part.id, schemeVersion: scheme.version, max: partScheme.max, estimate, points: sample.points, summary: sample.summary, feedback: sample.feedback },
        partScheme,
        request,
      );
      expect(result.kind, part.id).toBe("estimate");
      estimates[part.id] = estimate;
    }
    // Mixed results on purpose: full marks, none, full marks, and a dropped accuracy mark.
    expect(estimates).toEqual({ "1a": 2, "1b": 0, "2a": 2, "2b": 1 });
  });

  it("demonstrates marking: check an answer, tick the points, save the marks, see the total", { timeout: 40_000 }, async () => {
    await renderPage();
    const demo = await demoReady();
    expect(demo.getByText("Synthetic sample")).toBeInTheDocument();
    // A sample student's answers are already written in.
    expect(demo.getByRole("textbox", { name: "Your answer to question 1(a)" })).toHaveValue("1 3/20");
    const tile = () => demo.getByRole("button", { name: /^Question 1\(a\): / });
    expect(tile()).toHaveAccessibleName("Question 1(a): answered, 2 marks");

    await act(async () => {
      fireEvent.click(demo.getByRole("button", { name: loose("Check answer for question 1(a)") }));
    });
    const scheme = await waitFor(() => demo.getByRole("region", { name: loose("Mark scheme for question 1(a)") }), { timeout: 10_000 });
    // Checking locks the answer, so the marks describe what was written.
    expect(demo.getByRole("textbox", { name: "Your answer to question 1(a)" })).toHaveAttribute("readonly");
    const points = within(scheme).getAllByRole("checkbox");
    expect(points).toHaveLength(2);
    fireEvent.click(points[0]!);
    fireEvent.click(points[1]!);
    fireEvent.click(within(scheme).getByRole("button", { name: "Save my marks (2 / 2)" }));
    await waitFor(() => expect(tile()).toHaveAccessibleName("Question 1(a): marked 2 of 2"));
    expect(demo.getByText("1 of 4 parts marked · 4 answered")).toBeInTheDocument();
    expect(document.querySelector(".fl-ans .pa-navi__marks")).toHaveTextContent("2 of 7 marks");

    // Start again: the sample answers come back, unmarked.
    fireEvent.click(demo.getByRole("button", { name: "Start again" }));
    await waitFor(() => expect(tile()).toHaveAccessibleName("Question 1(a): answered, 2 marks"));
    expect(document.querySelector(".fl-ans .pa-navi__marks")).toHaveTextContent("0 of 7 marks");
  });

  it("shows AI marking's sample result for the sample answer, labelled, without touching the student's marks", { timeout: 40_000 }, async () => {
    await renderPage();
    const demo = await demoReady();
    fireEvent.click(demo.getByRole("button", { name: loose("Next question") }));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: questionHeading(2) })).toBeInTheDocument());

    await act(async () => {
      fireEvent.click(demo.getByRole("button", { name: loose("AI Mark Answer for question 2(b)") }));
    });
    const panel = await waitFor(() => demo.getByRole("region", { name: "AI marking for question 2(b)" }), { timeout: 10_000 });
    await waitFor(() => expect(within(panel).getByText(/AI estimated result/)).toBeInTheDocument(), { timeout: 10_000 });
    expect(within(panel).getByText("Sample result")).toBeInTheDocument();
    expect(within(panel).getByText("Written in advance, not AI")).toBeInTheDocument();
    expect(panel).toHaveTextContent("1 / 2 marks");
    expect(within(panel).getByText("What you did well")).toBeInTheDocument();
    expect(within(panel).getByText("What was incorrect or missing")).toBeInTheDocument();
    expect(within(panel).getByText("How to improve")).toBeInTheDocument();
    expect(within(within(panel).getByRole("region", { name: "Marking points" })).getAllByRole("listitem")).toHaveLength(2);
    // An estimate never ticks a point or changes the total.
    expect(demo.getByRole("button", { name: /^Question 2\(b\): / })).toHaveAccessibleName("Question 2(b): answered, 2 marks");
    expect(document.querySelector(".fl-ans .pa-navi__marks")).toHaveTextContent("0 of 7 marks");

    // A changed answer clears the estimate; marking it again gets no sample result.
    const answer = demo.getByRole("textbox", { name: "Your answer to question 2(b)" });
    fireEvent.change(answer, { target: { value: "2x² − 5x − 12" } });
    fireEvent.blur(answer);
    await waitFor(() => expect(demo.getByRole("region", { name: "AI marking for question 2(b)" })).toHaveTextContent(/You changed your answer, so its AI estimate was cleared/));
    await act(async () => {
      fireEvent.click(demo.getByRole("button", { name: loose("AI Mark Answer for question 2(b)") }));
    });
    await waitFor(() => expect(demo.getByRole("region", { name: "AI marking for question 2(b)" })).toHaveTextContent("Mark this answer yourself"));
    expect(demo.getByRole("region", { name: "AI marking for question 2(b)" })).toHaveTextContent(String(NO_SAMPLE_RESULT[0]));
    expect(demo.queryByText("Prepared answers (prototype)")).not.toBeInTheDocument();
  });

  it("never writes the demo's answers or marks to the attempts or drawing stores", { timeout: 40_000 }, async () => {
    await renderPage();
    const demo = await demoReady();
    const before = storage();
    await act(async () => {
      fireEvent.click(demo.getByRole("button", { name: loose("Check answer for question 1(b)") }));
    });
    const scheme = await waitFor(() => demo.getByRole("region", { name: loose("Mark scheme for question 1(b)") }), { timeout: 10_000 });
    fireEvent.click(within(scheme).getByRole("button", { name: "Save my marks (0 / 1)" }));
    await act(async () => {
      fireEvent.click(demo.getByRole("button", { name: loose("AI Mark Answer for question 1(a)") }));
    });
    await waitFor(() => expect(demo.getByRole("region", { name: "AI marking for question 1(a)" })).toHaveTextContent("2 / 2 marks"), { timeout: 10_000 });
    expect(storage()).toEqual(before);
    expect(Object.keys(window.localStorage).filter((key) => /paper|annotation|ai_marking/i.test(key))).toEqual([]);
    const source = ["mark-my-answers-demo.tsx", "paper-answer-demo.tsx"]
      .map((file) => readFileSync(resolve(import.meta.dirname, "../components/features/demos", file), "utf8"))
      .join("\n");
    expect(source).not.toMatch(/lib\/papers\/store|annotations\/store|ai-marking-fixtures|answer-workspace/);
    expect(readFileSync(resolve(import.meta.dirname, "../data/features/mark-my-answers-demo.ts"), "utf8")).not.toMatch(/from "@\/lib\/papers\/ai-marking-fixtures"/);
  });
});

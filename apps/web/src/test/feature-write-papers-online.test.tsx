/**
 * The Write Papers Online landing page (owner brief, 19 Dec 2026, Phase 4), at
 * `/features/write-papers-online`: public, accurate about access (Premium, every Student Plan), no
 * prices, and demonstrating the answer workspace with its own components on the synthetic sample
 * paper, in memory only.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { WRITE_PAPERS_ONLINE_PAGE } from "@/data/features/write-papers-online-page";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/write-papers-online",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("write-papers-online"));
  return render(<AppProviders>{page}</AppProviders>);
}

function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

/** Everything the page's demo could have stored, as key → value. */
/** A question's heading in the paper ("Question 1"; the word is a separate run of text). */
const questionHeading = (n: number) => new RegExp(`^Question\\s*${n}$`);
/** A name built from visible text and a screen-reader-only run ("Check answer" + " for question 1(a)"): any spacing between runs. */
const loose = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*")}$`);

const storage = () => ({ local: { ...window.localStorage }, session: { ...window.sessionStorage } });

async function demoReady() {
  const demo = within(screen.getByRole("region", { name: "Try answering" }));
  await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: questionHeading(1) })).toBeInTheDocument(), { timeout: 20_000 });
  return demo;
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("Write Papers Online landing page", () => {
  it("has its own title, description and canonical address", async () => {
    const meta = await generateMetadata(params("write-papers-online"));
    expect(meta.title).toBe("Write Papers Online: answer past papers in your browser");
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/write-papers-online");
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Past papers, answered online." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Try answering",
      "Why answer online",
      "How it works",
      "Everything in the answer workspace",
      "A paper on a phone",
      "Included in every Student Plan",
      "Related features",
      "Questions about Write Papers Online",
      "Answer your next paper online.",
    ]);
  });

  it("says it is Premium and in every Student Plan, from the plans, with no price", async () => {
    const { container } = await renderPage();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Write Papers Online·Premium");
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Go, Plus, Pro and Ultra");
    const access = screen.getByRole("region", { name: "Included in every Student Plan" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In every plan: Go, Plus, Pro and Ultra")).toBeInTheDocument();
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b|Free for everyone/i);
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Open Write Papers Online/ })[0]).toHaveAttribute("href", "/boards/caie/past-papers"));
    expect(screen.getByRole("link", { name: "Try answering" })).toHaveAttribute("href", "#demo");
  });

  it("names the retyped paper as a synthetic sample, and claims no coverage", () => {
    const papers = WRITE_PAPERS_ONLINE_PAGE.faqs.find((faq) => faq.id === "papers")!;
    expect(papers.a).toMatch(/synthetic sample for CAIE IGCSE Mathematics 0580\.$/);
    const copy = JSON.stringify(WRITE_PAPERS_ONLINE_PAGE);
    expect(copy).not.toMatch(/every past paper|all past papers|any past paper|official|every subject|every board|guarantee|AI mark/i);
    expect(copy).not.toMatch(/\$\s?\d|USD|£|per month|\d+%/);
    expect(WRITE_PAPERS_ONLINE_PAGE.benefits.items).toHaveLength(3);
    expect(WRITE_PAPERS_ONLINE_PAGE.faqs.length).toBeGreaterThanOrEqual(5);
    for (const line of WRITE_PAPERS_ONLINE_PAGE.hero.title) expect(line.length).toBeLessThanOrEqual(22);
  });

  it("shows the answer recording on a phone, with alt text", async () => {
    const { container } = await renderPage();
    const images = container.querySelectorAll<HTMLImageElement>(".fl-screens img");
    expect(images).toHaveLength(10);
    expect(images[0]).toHaveAttribute("alt", "Write Papers Online on a phone: write your working");
    for (const image of images) expect(image).toHaveAttribute("loading", "lazy");
  });

  it("demonstrates the workspace itself: type working and an answer, move between parts and questions", { timeout: 40_000 }, async () => {
    await renderPage();
    const demo = await demoReady();
    expect(demo.getByText("Synthetic sample")).toBeInTheDocument();
    // Answering only: no AI marking on this page's demo.
    expect(demo.queryByRole("button", { name: /AI Mark Answer/ })).not.toBeInTheDocument();
    const tile = () => demo.getByRole("button", { name: /^Question 1\(a\): / });
    expect(tile()).toHaveAccessibleName("Question 1(a): not answered, 2 marks");

    const working = demo.getByRole("textbox", { name: "Working for question 1(a) (optional)" });
    fireEvent.change(working, { target: { value: "15/20 + 8/20 = 23/20" } });
    fireEvent.blur(working);
    const answer = demo.getByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(answer, { target: { value: "1 3/20" } });
    fireEvent.blur(answer);
    await waitFor(() => expect(tile()).toHaveAccessibleName("Question 1(a): answered, 2 marks"));
    expect(demo.getByText("0 of 6 parts marked · 1 answered")).toBeInTheDocument();

    // The typing tools: superscript typing turns 2 into ².
    const powers = demo.getByRole("textbox", { name: "Your answer to question 1(b)" });
    fireEvent.change(powers, { target: { value: "4.82 × 10" } });
    fireEvent.click(within(powers.closest<HTMLElement>(".lpa")!).getByRole("button", { name: /Superscript typing/ }));
    fireEvent.change(powers, { target: { value: "4.82 × 10-4" } });
    expect(powers).toHaveValue("4.82 × 10⁻⁴");

    // The navigator opens another question at the chosen part; Next and Previous move by question.
    await act(async () => {
      fireEvent.click(demo.getByRole("button", { name: /^Question 2\(b\): / }));
    });
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: questionHeading(2) })).toBeInTheDocument());
    expect(document.activeElement?.id).toBe("pa-h-2b");
    fireEvent.click(demo.getByRole("button", { name: loose("Next question") }));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: questionHeading(4) })).toBeInTheDocument());
    expect(demo.getByRole("button", { name: loose("Next question") })).toBeDisabled();
    // A figure to read from: the triangle of question 4.
    expect(demo.getByRole("textbox", { name: "Your answer to question 4(a), AC =" })).toBeInTheDocument();

    // Start again: an empty attempt, back at question 1.
    fireEvent.click(demo.getByRole("button", { name: "Start again" }));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: questionHeading(1) })).toBeInTheDocument());
    expect(tile()).toHaveAccessibleName("Question 1(a): not answered, 2 marks");
    expect(demo.getByRole("textbox", { name: "Your answer to question 1(a)" })).toHaveValue("");
  });

  it("never writes the demo's answers to the attempts or drawing stores", { timeout: 40_000 }, async () => {
    await renderPage();
    const demo = await demoReady();
    const before = storage();
    const answer = demo.getByRole("textbox", { name: "Your answer to question 1(a)" });
    fireEvent.change(answer, { target: { value: "1 3/20" } });
    fireEvent.blur(answer);
    fireEvent.click(demo.getByRole("button", { name: /^Check answer\s*for question 1\(a\)$/ }));
    await waitFor(() => expect(demo.getByRole("region", { name: loose("Mark scheme for question 1(a)") })).toBeInTheDocument(), { timeout: 10_000 });
    expect(storage()).toEqual(before);
    expect(Object.keys(window.localStorage).filter((key) => /paper|annotation/i.test(key))).toEqual([]);
    const source = ["write-papers-online-demo.tsx", "paper-answer-demo.tsx"]
      .map((file) => readFileSync(resolve(import.meta.dirname, "../components/features/demos", file), "utf8"))
      .join("\n");
    expect(source).not.toMatch(/lib\/papers\/store|annotations\/store|ai-marking-fixtures|answer-workspace/);
  });
});

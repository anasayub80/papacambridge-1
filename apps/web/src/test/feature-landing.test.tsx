/**
 * The MCQ Solver landing page (owner brief, 19 Dec 2026: the reference feature page, sections 1–10),
 * at `/features/mcq-solver`: public, server-rendered, described for search, accurate about access,
 * board-aware in its links, and demonstrating the solver with its own components on synthetic data.
 */
import FeaturePage, { generateMetadata, generateStaticParams } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { MCQ_SOLVER_PAGE } from "@/data/features/mcq-solver-page";
import { featurePagePath, featureToolHref, liveFeatures, type FeatureId } from "@/data/features/registry";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/mcq-solver",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("mcq-solver"));
  return render(<AppProviders>{page}</AppProviders>);
}

/** The page's visible words: without the structured data's script. */
function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("feature landing pages", () => {
  it("builds only the live pages ahead, and 404s any other feature address", async () => {
    expect(generateStaticParams()).toEqual(liveFeatures().map((entry) => ({ feature: entry.slug })));
    expect(generateStaticParams()).toContainEqual({ feature: "mcq-solver" });
    await expect(FeaturePage(params("not-a-feature"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await generateMetadata(params("not-a-feature"))).toMatchObject({ title: "Page not found" });
  });

  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("mcq-solver"));
    expect(meta.title).toBe("MCQ Solver: solve multiple-choice papers online");
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/mcq-solver");
    expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, description: meta.description, url: "/features/mcq-solver" });
    // No image until a domain is approved (no fallback origin), and no robots override: the site stays noindex.
    expect(meta.openGraph).not.toHaveProperty("images");
    expect(meta).not.toHaveProperty("robots");
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Multiple choice, marked as you go." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Try a question",
      "Why practise here",
      "How it works",
      "Everything in the solver",
      "A paper, start to finish",
      "Free for everyone",
      "Related features",
      "Questions about MCQ Solver",
      "Start a paper now.",
    ]);
  });

  it("says it is free, and which plans list it, from the access rules and the plans", async () => {
    const { container } = await renderPage();
    const access = screen.getByRole("region", { name: "Free for everyone" });
    expect(within(access).getByText("Free for everyone", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In every plan: Go, Plus, Pro and Ultra")).toBeInTheDocument();
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Free for everyone · Also in every Student Plan");
    // No price, amount, discount or limit anywhere on the page.
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b/i);
  });

  it("keeps the chosen board in every tool and plans link", async () => {
    await renderPage();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Open MCQ Solver/ })[0]).toHaveAttribute("href", "/mcq?board=caie"));
    for (const link of screen.getAllByRole("link", { name: /^Open MCQ Solver/ })) expect(link).toHaveAttribute("href", "/mcq?board=caie");
    for (const link of screen.getAllByRole("link", { name: /^Explore Student Plans/ })) expect(link).toHaveAttribute("href", "/pricing?board=caie#plans");
    expect(screen.getByRole("link", { name: "Try a question" })).toHaveAttribute("href", "#demo");
  });

  it("links related features to their tools on the board, premium ones marked", async () => {
    await renderPage();
    const related = within(screen.getByRole("region", { name: "Related features" })).getByRole("list");
    // Each opens its landing page once live, else its tool on the chosen board.
    const expected = (id: FeatureId) => featurePagePath(id) ?? featureToolHref(id, "caie");
    await waitFor(() => expect(within(related).getByRole("link", { name: /^Flashcards/ })).toHaveAttribute("href", expected("flashcards")));
    expect(within(related).getByRole("link", { name: /^Write Papers Online/ })).toHaveAttribute("href", expected("write-papers-online"));
    expect(within(related).getByRole("link", { name: /^Mark My Answers/ })).toHaveAttribute("href", expected("mark-my-answers"));
    expect(within(related).getByRole("link", { name: /^Track Your Progress/ })).toHaveAttribute("href", expected("track-your-progress"));
    expect(within(related).getByRole("link", { name: /^Flashcards/ })).toHaveTextContent("Free");
    expect(within(related).getByRole("link", { name: /^Track Your Progress/ })).toHaveTextContent("Premium");
  });

  it("describes the page as a free web application and lists its questions, as structured data", async () => {
    const { container } = await renderPage();
    const script = container.querySelector('script[type="application/ld+json"]')!;
    const data = JSON.parse(script.textContent!) as Record<string, unknown>[];
    expect(data[0]).toMatchObject({ "@type": "WebApplication", isAccessibleForFree: true, offers: { price: "0" }, url: "https://papacambridge.com/features/mcq-solver" });
    expect(data[0]).not.toHaveProperty("aggregateRating");
    expect(data[1]).toMatchObject({ "@type": "FAQPage" });
    expect((data[1]!.mainEntity as unknown[]).length).toBe(MCQ_SOLVER_PAGE.faqs.length);
  });

  it("shows the recorded screens of the solver, with alt text and the recording note", async () => {
    const { container } = await renderPage();
    const screens = within(screen.getByRole("region", { name: "A paper, start to finish" }));
    const images = container.querySelectorAll<HTMLImageElement>(".fl-screens img");
    // Five steps, each in both themes (only the active theme's is shown and fetched).
    expect(images).toHaveLength(10);
    for (const image of images) {
      expect(image.getAttribute("alt")).toMatch(/^MCQ Solver on a phone: /);
      expect(image).toHaveAttribute("loading", "lazy");
    }
    expect(screens.getByText(/Recorded from the PapaCambridge prototype/)).toBeInTheDocument();
  });

  it("names the prepared papers as synthetic samples, and claims no coverage", () => {
    const papers = MCQ_SOLVER_PAGE.faqs.find((faq) => faq.id === "papers")!;
    expect(papers.a).toMatch(/synthetic samples for CAIE IGCSE Physics 0625 and CAIE IGCSE Biology 0610/);
    const copy = JSON.stringify(MCQ_SOLVER_PAGE);
    expect(copy).not.toMatch(/every past paper|all past papers|official|every subject|every board|guarantee/i);
  });

  it("demonstrates the solver itself: choose, check, see feedback, move between questions", { timeout: 30_000 }, async () => {
    await renderPage();
    const demo = within(screen.getByRole("region", { name: "Try a question" }));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: /^Question 1\s*of 5$/ })).toBeInTheDocument(), { timeout: 20_000 });
    expect(demo.getByText("Synthetic sample")).toBeInTheDocument();
    // The solver's card, without Save (nothing is saved here) or the study assistant.
    expect(demo.queryByRole("button", { name: /^Save Question/ })).not.toBeInTheDocument();
    expect(demo.queryByRole("button", { name: "Get a hint" })).not.toBeInTheDocument();
    const options = within(demo.getByRole("radiogroup", { name: /^Question 1\s*of 5$/ })).getAllByRole("radio");
    expect(options.length).toBeGreaterThanOrEqual(4);
    fireEvent.click(options[0]!);
    expect(options[0]).toHaveAttribute("aria-checked", "true");
    await act(async () => {
      fireEvent.click(demo.getByRole("button", { name: "Check answer" }));
    });
    await waitFor(() => expect(demo.getByRole("region", { name: /^Feedback for question \d+$/ })).toBeInTheDocument(), { timeout: 10_000 });
    expect(demo.getByRole("status")).toHaveTextContent(/^(Correct|Not quite)/);
    // The navigator chooses a question.
    fireEvent.click(demo.getByRole("button", { name: /^Question 3:/ }));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: /^Question 3\s*of 5$/ })).toBeInTheDocument());
    expect(demo.getByText("Question 3 of 5", { selector: ".fl-mcq__place" })).toBeInTheDocument();
    // Start again clears the in-memory attempt.
    fireEvent.click(demo.getByRole("button", { name: "Start again" }));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: /^Question 1\s*of 5$/ })).toBeInTheDocument());
    expect(demo.getByText(/0/, { selector: ".mqn__count strong" })).toBeInTheDocument();
  });

  it("never writes the demo's answers to the solver's stores", { timeout: 30_000 }, async () => {
    await renderPage();
    const demo = within(screen.getByRole("region", { name: "Try a question" }));
    await waitFor(() => expect(demo.getByRole("radiogroup", { name: /^Question 1\s*of 5$/ })).toBeInTheDocument(), { timeout: 20_000 });
    const before = { local: Object.keys(window.localStorage), session: Object.keys(window.sessionStorage) };
    fireEvent.click(within(demo.getByRole("radiogroup", { name: /^Question 1\s*of 5$/ })).getAllByRole("radio")[1]!);
    expect(Object.keys(window.localStorage).filter((key) => !before.local.includes(key))).toEqual([]);
    expect(Object.keys(window.sessionStorage).filter((key) => !before.session.includes(key))).toEqual([]);
    const source = readFileSync(resolve(import.meta.dirname, "../components/features/demos/mcq-solver-demo.tsx"), "utf8");
    expect(source).not.toMatch(/attempt-store|lib\/mcq\/saved|lib\/mcq\/progress/);
    // Rough work and drawings stay in memory (the annotation store writes nothing under `memory/`).
    expect(source).toContain("const INK_PREFIX = `${MEMORY_KEY_PREFIX}feature-demo/mcq/`;");
    expect(source).toContain("inkBase={`${INK_PREFIX}${attempt.id}`}");
  });
});

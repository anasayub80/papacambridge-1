/**
 * The Flashcards landing page (owner brief, 19 Dec 2026, sections 1–10; the MCQ Solver page is the
 * reference), at `/features/flashcards`: public, described for search, free with a sign-in, board-aware
 * in its links, and demonstrating flashcards with the study screen's own card on a synthetic sample
 * deck held in memory.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { flashcardsDemoSetup } from "@/data/features/flashcards-demo";
import { FLASHCARDS_PAGE } from "@/data/features/flashcards-page";
import { featurePagePath, featureToolHref } from "@/data/features/registry";
import { deckFor } from "@/data/learning/registry";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/flashcards",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("flashcards"));
  return render(<AppProviders>{page}</AppProviders>);
}

/** The page's visible words: without the structured data's script. */
function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

/** Every key and value in both storage areas. */
const storage = () => ({ local: { ...window.localStorage }, session: { ...window.sessionStorage } });

/** The demo, once its first card is on screen. */
async function openDemo() {
  await renderPage();
  const demo = within(screen.getByRole("region", { name: "Try a deck" }));
  await waitFor(() => expect(demo.getByText("Card 1 of 6")).toBeInTheDocument(), { timeout: 20_000 });
  return demo;
}

/** The side of the card a student can read (the other one is inert). */
const side = (demo: ReturnType<typeof within>, name: "Question side" | "Answer side") => demo.getByRole("region", { name });

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("the Flashcards landing page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("flashcards"));
    expect(meta.title).toBe("Flashcards: revise key concepts topic by topic");
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/flashcards");
    expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, description: meta.description, url: "/features/flashcards" });
    expect(meta.openGraph).not.toHaveProperty("images");
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Test yourself, one card at a time." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Try a deck",
      "Why revise with flashcards",
      "How it works",
      "Everything in Flashcards",
      "Free to use",
      "Related features",
      "Questions about Flashcards",
      "Start a deck now.",
    ]);
  });

  it("says it is free, with a sign-in and no plan, and shows no price", async () => {
    const { container } = await renderPage();
    const access = screen.getByRole("region", { name: "Free to use" });
    expect(within(access).getByText("Free for everyone", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText(/sign in first/)).toBeInTheDocument();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent(/^Flashcards\s*·\s*Free$/);
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Free for everyone");
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b/i);
  });

  it("opens the tool on the chosen board, and links the related features", async () => {
    await renderPage();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Open Flashcards/ })[0]).toHaveAttribute("href", "/learn/flashcards?board=caie"));
    for (const link of screen.getAllByRole("link", { name: /^Open Flashcards/ })) expect(link).toHaveAttribute("href", "/learn/flashcards?board=caie");
    expect(screen.getByRole("link", { name: "Try a deck" })).toHaveAttribute("href", "#demo");
    const related = within(screen.getByRole("region", { name: "Related features" })).getByRole("list");
    expect(within(related).getByRole("link", { name: /^MCQ Solver/ })).toHaveAttribute("href", "/features/mcq-solver");
    // Each related feature opens its landing page once live, else its tool on the board.
    const progress = featurePagePath("track-your-progress") ?? featureToolHref("track-your-progress", "caie");
    await waitFor(() => expect(within(related).getByRole("link", { name: /^Track Your Progress/ })).toHaveAttribute("href", progress));
    expect(within(related).getByRole("link", { name: /^Track Your Progress/ })).toHaveTextContent("Premium");
    expect(within(related).getByRole("link", { name: /^Basic Annotation/ })).toHaveAttribute("href", featurePagePath("basic-annotation") ?? featureToolHref("basic-annotation", "caie"));
  });

  it("describes the page as a free web application and lists its questions, as structured data", async () => {
    const { container } = await renderPage();
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!) as Record<string, unknown>[];
    expect(data[0]).toMatchObject({ "@type": "WebApplication", isAccessibleForFree: true, offers: { price: "0" }, url: "https://papacambridge.com/features/flashcards" });
    expect(data[1]).toMatchObject({ "@type": "FAQPage" });
    expect((data[1]!.mainEntity as unknown[]).length).toBe(FLASHCARDS_PAGE.faqs.length);
  });

  it("keeps to the brief's shape and claims no prices, figures or coverage", () => {
    const page = FLASHCARDS_PAGE;
    expect(page.metaDescription.length).toBeLessThanOrEqual(160);
    for (const line of page.hero.title) expect(line.length).toBeLessThanOrEqual(22);
    expect(page.benefits.items).toHaveLength(3);
    expect(page.steps.items.length).toBeGreaterThanOrEqual(3);
    expect(page.steps.items.length).toBeLessThanOrEqual(4);
    expect(page.capabilities.groups.length).toBeGreaterThanOrEqual(2);
    expect(page.capabilities.groups.length).toBeLessThanOrEqual(4);
    for (const group of page.capabilities.groups) expect(group.items.length).toBeGreaterThanOrEqual(3);
    for (const group of page.capabilities.groups) expect(group.items.length).toBeLessThanOrEqual(5);
    expect(page.faqs.length).toBeGreaterThanOrEqual(5);
    expect(page.faqs.length).toBeLessThanOrEqual(6);
    expect(page.screens).toBeUndefined();
    const copy = JSON.stringify(page);
    expect(copy).not.toMatch(/\d/);
    expect(copy).not.toMatch(/price|per month|unlimited|every subject|every topic|all topics|every board|official|guarantee|endorsed/i);
    // The sample decks are named as such, and access is the registry's: free, after sign-in.
    expect(page.faqs.find((faq) => faq.id === "decks")!.a).toMatch(/synthetic samples/);
    expect(page.faqs.find((faq) => faq.id === "account")!.a).toMatch(/sign in/);
  });

  it("prepares the demo from the synthetic deck that ships in every build, as plain data", () => {
    const setup = flashcardsDemoSetup()!;
    expect(setup).not.toBeNull();
    expect(setup.title).toBe("Motion flashcards");
    expect(setup.detail).toBe("IGCSE Physics 0625 · 6 cards");
    expect(setup.cards.map((card) => card.kind)).toEqual(["definition", "formula", "formula", "fact", "qa", "diagram"]);
    expect(JSON.parse(JSON.stringify(setup))).toEqual(setup);
    expect(deckFor("caie/igcse/physics-0625", "physics.motion")!.editorial.status).toBe("synthetic");
    // Not the fixture-only demo decks (data/learning/demo), which a default production build drops.
    const code = readFileSync(resolve(import.meta.dirname, "../data/features/flashcards-demo.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/learning\/demo|PC_FIXTURES/);
  });

  it("demonstrates flipping a card, revealing the answer and rating it", { timeout: 30_000 }, async () => {
    const demo = await openDemo();
    expect(demo.getByText("Synthetic sample")).toBeInTheDocument();
    expect(demo.getByText("Motion flashcards")).toBeInTheDocument();
    // Nothing here saves or links into the learner area.
    expect(demo.queryByRole("button", { name: /Save card/ })).not.toBeInTheDocument();
    expect(demo.queryByRole("link")).not.toBeInTheDocument();
    // Card 1: the question side, then the answer after Show answer.
    expect(side(demo, "Question side")).toHaveTextContent("Define speed.");
    expect(side(demo, "Answer side")).toHaveAttribute("inert");
    fireEvent.click(demo.getByRole("button", { name: "Show answer" }));
    expect(side(demo, "Answer side")).not.toHaveAttribute("inert");
    expect(side(demo, "Answer side")).toHaveTextContent("The distance travelled per unit time.");
    expect(side(demo, "Question side")).toHaveAttribute("inert");
    // Show the question again, and back.
    fireEvent.click(demo.getByRole("button", { name: "Show the question again" }));
    expect(side(demo, "Answer side")).toHaveAttribute("inert");
    fireEvent.click(demo.getByRole("button", { name: "Show answer" }));
    const rating = within(demo.getByRole("group", { name: "How well do you know this card?" }));
    fireEvent.click(rating.getByRole("button", { name: "Know it" }));
    expect(demo.getByText("Card 2 of 6")).toBeInTheDocument();
    expect(demo.getByText(/This round: 1 know it · 0 still learning · 5 to go/)).toBeInTheDocument();
    expect(demo.getByRole("status")).toHaveTextContent("Marked as know it.");
    // Card 2: a formula, flipped by clicking the card itself.
    expect(side(demo, "Question side")).toHaveTextContent("What is the equation for speed?");
    fireEvent.click(side(demo, "Question side").closest(".lfc-card")!);
    expect(side(demo, "Answer side")).toHaveTextContent("speed = distance ÷ time");
    fireEvent.click(within(demo.getByRole("group", { name: "How well do you know this card?" })).getByRole("button", { name: "Still learning" }));
    expect(demo.getByText("Card 3 of 6")).toBeInTheDocument();
    // Previous, Undo and the arrow keys (inside the demo only).
    fireEvent.click(demo.getByRole("button", { name: "Previous" }));
    expect(demo.getByText("Card 2 of 6")).toBeInTheDocument();
    fireEvent.keyDown(demo.getByRole("button", { name: "Previous" }), { key: "ArrowRight" });
    expect(demo.getByText("Card 3 of 6")).toBeInTheDocument();
    fireEvent.keyDown(demo.getByRole("button", { name: "Undo" }), { key: "ArrowLeft" });
    expect(demo.getByText("Card 2 of 6")).toBeInTheDocument();
    fireEvent.click(demo.getByRole("button", { name: "Undo" }));
    expect(demo.getByText(/This round: 1 know it · 0 still learning · 5 to go/)).toBeInTheDocument();
    // Start again clears the round and every rating.
    fireEvent.click(demo.getByRole("button", { name: "Start again" }));
    expect(demo.getByText("Card 1 of 6")).toBeInTheDocument();
    expect(demo.getByText(/This round: 0 know it · 0 still learning · 6 to go/)).toBeInTheDocument();
  });

  it("ends a round with a summary, then practises only the cards still being learnt", { timeout: 30_000 }, async () => {
    const demo = await openDemo();
    const rateCard = (name: "Know it" | "Still learning") => {
      fireEvent.click(demo.getByRole("button", { name: "Show answer" }));
      fireEvent.click(within(demo.getByRole("group", { name: "How well do you know this card?" })).getByRole("button", { name }));
    };
    rateCard("Know it");
    rateCard("Still learning");
    rateCard("Know it");
    rateCard("Know it");
    rateCard("Still learning");
    // The last card is a diagram, with its description for screen readers.
    expect(demo.getByRole("img", { name: /Speed–time graph/ })).toBeInTheDocument();
    rateCard("Know it");
    const summary = within(demo.getByRole("region", { name: "Round complete" }));
    expect(summary.getByText("Reviewed").nextElementSibling).toHaveTextContent("6");
    expect(summary.getByText("Still learning").nextElementSibling).toHaveTextContent("2");
    expect(summary.getByText(/Whole deck so far: 4 know it · 2 still learning · 0 not rated/)).toBeInTheDocument();
    fireEvent.click(summary.getByRole("button", { name: "Practise the 2 still learning" }));
    expect(demo.getByText("Card 1 of 2")).toBeInTheDocument();
    expect(demo.getByText(/· Still learning only/)).toBeInTheDocument();
    expect(demo.getByRole("button", { name: "Still learning only" })).toHaveAttribute("aria-pressed", "true");
  });

  it("lets a student write an answer first and compare it with the card", { timeout: 30_000 }, async () => {
    const demo = await openDemo();
    fireEvent.click(demo.getByRole("button", { name: "Write your answer first" }));
    const box = demo.getByRole("textbox", { name: "Your answer to this card" });
    fireEvent.change(box, { target: { value: "How far you go each second" } });
    fireEvent.blur(box);
    fireEvent.click(demo.getByRole("button", { name: "Show answer" }));
    expect(demo.getByRole("region", { name: "Your answer" })).toHaveTextContent("How far you go each second");
  });

  it("binds no letter or window-wide keys on the page", { timeout: 30_000 }, async () => {
    const demo = await openDemo();
    // The study screen's K, L, U and Space shortcuts are not bound here.
    await act(async () => {
      for (const key of [" ", "Enter", "k", "l", "u", "p", "ArrowRight"]) fireEvent.keyDown(window, { key });
    });
    expect(side(demo, "Answer side")).toHaveAttribute("inert");
    expect(demo.getByText("Card 1 of 6")).toBeInTheDocument();
    fireEvent.click(demo.getByRole("button", { name: "Show answer" }));
    fireEvent.keyDown(document.body, { key: "k" });
    expect(demo.getByText("Card 1 of 6")).toBeInTheDocument();
  });

  it("never writes the demo's round, ratings or answers to storage", { timeout: 30_000 }, async () => {
    const demo = await openDemo();
    const before = storage();
    fireEvent.click(demo.getByRole("button", { name: "Shuffle" }));
    fireEvent.click(demo.getByRole("button", { name: "Write your answer first" }));
    const box = demo.getByRole("textbox", { name: "Your answer to this card" });
    fireEvent.change(box, { target: { value: "An answer" } });
    fireEvent.blur(box);
    fireEvent.click(demo.getByRole("button", { name: "Show answer" }));
    fireEvent.click(within(demo.getByRole("group", { name: "How well do you know this card?" })).getByRole("button", { name: "Still learning" }));
    fireEvent.click(demo.getByRole("button", { name: "End this round" }));
    expect(demo.getByRole("region", { name: "Round complete" })).toBeInTheDocument();
    expect(storage()).toEqual(before);
    expect(Object.keys(window.sessionStorage)).not.toContain("pc_flashcards_v1");
    expect(Object.keys(window.sessionStorage)).not.toContain("pc_wishlist_v1");
    const code = readFileSync(resolve(import.meta.dirname, "../components/features/demos/flashcards-demo.tsx"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/saveDeck|deckRecords|useOwnedRecords|toggleSavedLearning|lib\/learning\/saved|attempt-store/);
  });
});

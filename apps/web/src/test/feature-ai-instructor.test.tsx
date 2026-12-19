/**
 * The AI Instructor 24/7 Calling landing page (owner brief, 19 Dec 2026, Phases 4 and 5), at
 * `/features/ai-instructor`: a Premium plan benefit that is not built, so the page says it is coming
 * soon, claims only what the plans state, and shows a labelled design preview of a proposed call
 * window that plays a scripted lesson as captions, with no sound, microphone, recording or storage.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import AiInstructorDemo from "@/components/features/demos/ai-instructor-demo";
import { AppProviders } from "@/components/providers";
import { aiInstructorDemoSetup } from "@/data/features/ai-instructor-demo";
import { AI_INSTRUCTOR_PAGE } from "@/data/features/ai-instructor-page";
import { MCQ_SOLVER_PAGE } from "@/data/features/mcq-solver-page";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/ai-instructor",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("ai-instructor"));
  return render(<AppProviders>{page}</AppProviders>);
}

function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

const storageKeys = () => [...Object.keys(window.localStorage), ...Object.keys(window.sessionStorage).map((key) => `session:${key}`)].sort();

const realMatchMedia = window.matchMedia;
/** Answers `prefers-reduced-motion: reduce` with `reduce`, every other query with false. */
function preferReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

/** Moves fake time on in small acts, so each caption's effect can set the next timer. */
function advance(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 250) {
    act(() => {
      vi.advanceTimersByTime(250);
    });
  }
}

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

afterEach(() => {
  window.matchMedia = realMatchMedia;
  vi.useRealTimers();
});

describe("the AI Instructor 24/7 Calling page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("ai-instructor"));
    expect(meta.title).toBe(AI_INSTRUCTOR_PAGE.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.title).not.toBe(MCQ_SOLVER_PAGE.metaTitle);
    expect(meta.alternates?.canonical).toBe("/features/ai-instructor");
    expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, url: "/features/ai-instructor" });
  });

  it("is one page with one h1, says it is Premium and coming soon, and offers the plans, not a tool", async () => {
    const { container } = await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "A lesson on call, at any hour." })).toBeInTheDocument();
    const eyebrow = container.querySelector(".fl-hero__eyebrow")!;
    expect(eyebrow).toHaveTextContent("AI Instructor 24/7 Calling·Premium");
    expect(within(eyebrow as HTMLElement).getByText("Coming soon")).toBeInTheDocument();
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Pro and Ultra · Not available yet");
    // Nothing to open: the plans instead, on the chosen board.
    expect(screen.queryByRole("link", { name: /^Open / })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Explore Student Plans/ })[0]).toHaveAttribute("href", "/pricing?board=caie#plans"));
    expect(screen.getByRole("link", { name: "Preview a call" })).toHaveAttribute("href", "#demo");

    const access = screen.getByRole("region", { name: "A Student Plan benefit" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In Pro and Ultra", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("Coming soon", { selector: "dd" })).toBeInTheDocument();

    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Preview a call",
      "Why call an instructor",
      "How it will work",
      "What’s planned",
      "A Student Plan benefit",
      "Related features",
      "Questions about AI Instructor 24/7 Calling",
      "Coming soon to Student Plans.",
    ]);
    // The demo is labelled a design preview; no price anywhere.
    expect(within(screen.getByRole("region", { name: "Preview a call" })).getAllByText("Design preview")[0]).toBeInTheDocument();
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount/i);
  });

  it("lists its questions as structured data, and no web application (nothing is built to use)", async () => {
    const { container } = await renderPage();
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!) as Record<string, unknown>[];
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ "@type": "FAQPage" });
    expect((data[0]!.mainEntity as unknown[]).length).toBe(AI_INSTRUCTOR_PAGE.faqs.length);
  });

  it("claims only what the plans state: no availability, prices, numbers, models or providers", () => {
    const page = AI_INSTRUCTOR_PAGE;
    expect(page.soon).toBe(true);
    expect(page.demo?.preview).toBe(true);
    expect(page.benefits.items).toHaveLength(3);
    expect(page.steps.items.length).toBeGreaterThanOrEqual(3);
    expect(page.steps.items.length).toBeLessThanOrEqual(4);
    expect(page.capabilities.groups.length).toBeGreaterThanOrEqual(2);
    for (const group of page.capabilities.groups) expect(group.items.length).toBeGreaterThanOrEqual(3);
    expect(page.faqs.length).toBeGreaterThanOrEqual(5);
    expect(page.faqs.length).toBeLessThanOrEqual(6);
    for (const line of page.hero.title) expect(line.length).toBeLessThanOrEqual(22);
    expect(page.faqs.find((faq) => faq.q === "Is it available now?")!.a).toMatch(/^No, it’s coming soon\. It’s listed in the Pro and Ultra Student Plans\./);
    const copy = JSON.stringify(page);
    expect(copy).not.toMatch(/\$\s?\d|USD|per month|discount|unlimited|minutes?\b|hours? a\b|languages?|GPT|OpenAI|Anthropic|Claude|Gemini|Llama|is available now|available today|guarantee/i);
    expect(copy).not.toMatch(/\b\d+\s?(%|calls?|lessons?)\b/i);
  });

  it("previews a call: start it, mute, turn captions off, end it and start again", { timeout: 20_000 }, async () => {
    await renderPage();
    const demo = within(screen.getByRole("region", { name: "Preview a call" }));
    const start = await demo.findByRole("button", { name: "Start sample call" }, { timeout: 10_000 });
    expect(demo.getByText("Sample topic: density · Physics")).toBeInTheDocument();
    expect(demo.getByText("6 steps")).toBeInTheDocument();
    fireEvent.click(start);

    const controls = demo.getByRole("group", { name: "Call controls" });
    const mute = within(controls).getByRole("button", { name: "Mute" });
    expect(mute).toHaveFocus();
    expect(within(controls).getByText("00:00")).toBeInTheDocument();
    expect(demo.getByText(/Today’s idea is density/)).toBeInTheDocument();
    expect(demo.getByText("Step 1 of 6")).toBeInTheDocument();
    expect(demo.getByRole("listitem", { current: "step" })).toHaveTextContent("Welcome");

    expect(mute).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(mute);
    expect(mute).toHaveAttribute("aria-pressed", "true");
    expect(demo.getByText("You · Muted")).toBeInTheDocument();

    const captions = within(controls).getByRole("button", { name: "Captions" });
    expect(captions).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(captions);
    expect(captions).toHaveAttribute("aria-pressed", "false");
    expect(demo.getByText("Captions off")).toBeInTheDocument();
    expect(demo.queryByText(/Today’s idea is density/)).not.toBeInTheDocument();

    fireEvent.click(within(controls).getByRole("button", { name: "End call" }));
    const summary = demo.getByRole("heading", { level: 3, name: "What this sample lesson covers" });
    expect(summary).toHaveFocus();
    expect(demo.getByText(/You ended at step 1 of 6\. Nothing was recorded or sent\./)).toBeInTheDocument();
    expect(demo.queryByRole("group", { name: "Call controls" })).not.toBeInTheDocument();

    const again = demo.getAllByRole("button", { name: "Start again" });
    fireEvent.click(again[again.length - 1]!);
    expect(demo.getByRole("button", { name: "Start sample call" })).toHaveFocus();
  });

  it("moves the captions on by themselves, and Pause holds them", () => {
    vi.useFakeTimers();
    preferReducedMotion(false);
    render(<AiInstructorDemo setup={aiInstructorDemoSetup()} />);
    fireEvent.click(screen.getByRole("button", { name: "Start sample call" }));
    expect(screen.getByText("Step 1 of 6")).toBeInTheDocument();
    advance(8000);
    expect(screen.getByText("Step 2 of 6")).toBeInTheDocument();
    expect(screen.getByText("So is a heavy object always dense?")).toBeInTheDocument();
    expect(screen.getByText("00:08")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByText("Paused")).toBeInTheDocument();
    advance(30_000);
    expect(screen.getByText("Step 2 of 6")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    // To the end of the lesson, where it stops and says how to finish.
    advance(60_000);
    expect(screen.getByText("Step 6 of 6")).toBeInTheDocument();
    expect(screen.getByText(/End the call to see its summary/)).toBeInTheDocument();
  });

  it("with reduced motion, waits for Next instead of moving on", () => {
    vi.useFakeTimers();
    preferReducedMotion(true);
    render(<AiInstructorDemo setup={aiInstructorDemoSetup()} />);
    fireEvent.click(screen.getByRole("button", { name: "Start sample call" }));
    expect(screen.queryByRole("button", { name: "Pause" })).not.toBeInTheDocument();
    advance(30_000);
    expect(screen.getByText("Step 1 of 6")).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Next" });
    for (let step = 2; step <= 6; step += 1) {
      fireEvent.click(next);
      expect(screen.getByText(`Step ${step} of 6`)).toBeInTheDocument();
    }
    expect(next).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(next);
    expect(screen.getByText("Step 6 of 6")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "End call" }));
    expect(screen.getByText("Nothing was recorded or sent.")).toBeInTheDocument();
    expect(screen.getByText("Complete")).toBeInTheDocument();
  });

  it("never asks for the microphone, plays sound, stores or sends anything", () => {
    const getUserMedia = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    preferReducedMotion(true);
    const before = storageKeys();
    render(<AiInstructorDemo setup={aiInstructorDemoSetup()} />);
    fireEvent.click(screen.getByRole("button", { name: "Start sample call" }));
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    fireEvent.click(screen.getByRole("button", { name: "Captions" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "End call" }));
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageKeys()).toEqual(before);
    fetchSpy.mockRestore();
    const source = readFileSync(resolve(import.meta.dirname, "../components/features/demos/ai-instructor-demo.tsx"), "utf8");
    expect(source).not.toMatch(/getUserMedia|AudioContext|new Audio|<audio|<video|speechSynthesis|SpeechRecognition|fetch\(|localStorage|sessionStorage|use[A-Z]\w*Store/);
  });
});

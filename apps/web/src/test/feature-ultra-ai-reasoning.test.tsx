/**
 * The Ultra AI Reasoning landing page (owner brief, 19 Dec 2026, Phases 4 and 5), at
 * `/features/ultra-ai-reasoning`: a Premium plan benefit that is not built, so the page says it is
 * coming soon, claims only what the plans state, names no model or provider, and shows a labelled design
 * preview of planned output (written in advance) that reveals step-by-step working.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import UltraAiReasoningDemo from "@/components/features/demos/ultra-ai-reasoning-demo";
import { AppProviders } from "@/components/providers";
import { AI_INSTRUCTOR_PAGE } from "@/data/features/ai-instructor-page";
import { ULTRA_AI_REASONING_PAGE } from "@/data/features/ultra-ai-reasoning-page";
import { ultraAiReasoningDemoSetup } from "@/data/features/ultra-ai-reasoning-demo";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/ultra-ai-reasoning",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("ultra-ai-reasoning"));
  return render(<AppProviders>{page}</AppProviders>);
}

function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

const storageKeys = () => [...Object.keys(window.localStorage), ...Object.keys(window.sessionStorage).map((key) => `session:${key}`)].sort();

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("the Ultra AI Reasoning page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("ultra-ai-reasoning"));
    expect(meta.title).toBe(ULTRA_AI_REASONING_PAGE.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.title).not.toBe(AI_INSTRUCTOR_PAGE.metaTitle);
    expect(meta.description).not.toBe(AI_INSTRUCTOR_PAGE.metaDescription);
    expect(meta.alternates?.canonical).toBe("/features/ultra-ai-reasoning");
    expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, url: "/features/ultra-ai-reasoning" });
  });

  it("is one page with one h1, says it is Premium, in Ultra and coming soon, and offers the plans", async () => {
    const { container } = await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Hard questions, step by step." })).toBeInTheDocument();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Ultra AI Reasoning·PremiumComing soon");
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Ultra · Not available yet");
    expect(screen.queryByRole("link", { name: /^Open / })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Explore Student Plans/ })[0]).toHaveAttribute("href", "/pricing?board=caie#plans"));
    expect(screen.getByRole("link", { name: "Preview the working" })).toHaveAttribute("href", "#demo");

    const access = screen.getByRole("region", { name: "Part of a Student Plan" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In Ultra", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("Coming soon", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText(/Listed with the Student Plan named here\./)).toBeInTheDocument();

    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Preview the working",
      "Why step by step",
      "How it will work",
      "What the plan describes",
      "Part of a Student Plan",
      "Related features",
      "Questions about Ultra AI Reasoning",
      "Worked answers, coming soon.",
    ]);
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount/i);
  });

  it("lists its questions as structured data, and no web application", async () => {
    const { container } = await renderPage();
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!) as Record<string, unknown>[];
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ "@type": "FAQPage" });
  });

  it("claims only what the plans state, and names no model or provider", () => {
    const page = ULTRA_AI_REASONING_PAGE;
    expect(page.soon).toBe(true);
    expect(page.demo?.preview).toBe(true);
    expect(page.demo?.note).toMatch(/not real AI output/);
    expect(page.benefits.items).toHaveLength(3);
    expect(page.steps.items.length).toBeGreaterThanOrEqual(3);
    expect(page.steps.items.length).toBeLessThanOrEqual(4);
    for (const group of page.capabilities.groups) expect(group.items.length).toBeGreaterThanOrEqual(3);
    expect(page.faqs.length).toBeGreaterThanOrEqual(5);
    expect(page.faqs.length).toBeLessThanOrEqual(6);
    for (const line of page.hero.title) expect(line.length).toBeLessThanOrEqual(22);
    expect(page.faqs.find((faq) => faq.q === "Is it available now?")!.a).toMatch(/^No, it’s coming soon\. It’s listed in the Ultra Student Plan\./);
    const copy = JSON.stringify(page);
    expect(copy).not.toMatch(/\$\s?\d|USD|per month|discount|unlimited|GPT|OpenAI|Anthropic|Claude|Gemini|Llama|Mistral|DeepSeek|is available now|available today|guarantee/i);
    expect(copy).not.toMatch(/\b\d+\s?(%|questions?|steps?|subjects?)\b/i);
    // The page differs from the AI Instructor page in every section's words.
    expect(page.hero.title).not.toEqual(AI_INSTRUCTOR_PAGE.hero.title);
    expect(page.benefits.title).not.toBe(AI_INSTRUCTOR_PAGE.benefits.title);
    expect(page.capabilities.title).not.toBe(AI_INSTRUCTOR_PAGE.capabilities.title);
    expect(page.access.title).not.toBe(AI_INSTRUCTOR_PAGE.access.title);
  });

  it("previews the working: one step at a time, then the answer, then start again", { timeout: 20_000 }, async () => {
    await renderPage();
    const demo = within(screen.getByRole("region", { name: "Preview the working" }));
    const go = await demo.findByRole("button", { name: "Work through it" }, { timeout: 10_000 });
    expect(demo.getAllByText("Design preview").length).toBeGreaterThanOrEqual(2);
    expect(demo.getByText("Written in advance to show the planned layout. Not AI output.")).toBeInTheDocument();
    expect(demo.getByText("6 steps")).toBeInTheDocument();
    expect(demo.queryByRole("heading", { level: 4 })).not.toBeInTheDocument();

    go.focus();
    fireEvent.click(go);
    expect(demo.getByRole("heading", { level: 4, name: "Step 1: Read the question" })).toBeInTheDocument();
    expect(demo.getByText("Step 1 of 6")).toBeInTheDocument();
    // The same button moves on, and keeps focus.
    expect(go).toHaveTextContent("Next step");
    expect(go).toHaveFocus();
    expect(demo.getByText("Step 2", { selector: ".fl-rsn__hidden" })).toHaveTextContent("Step 2, not shown yet");

    fireEvent.click(go);
    expect(demo.getByRole("heading", { level: 4, name: "Step 2: Choose an equation for stage 1" })).toBeInTheDocument();
    expect(demo.getByText("Step 2 of 6: Choose an equation for stage 1.")).toBeInTheDocument();
    expect(demo.queryByRole("group", { name: "Answer" })).not.toBeInTheDocument();

    fireEvent.click(demo.getByRole("button", { name: "Show all steps" }));
    expect(demo.getAllByRole("heading", { level: 4 })).toHaveLength(6);
    const answer = demo.getByRole("group", { name: "Answer" });
    expect(answer).toHaveFocus();
    expect(answer).toHaveTextContent("(a)2.5 m/s2");
    expect(answer).toHaveTextContent("(b)80 m");
    expect(demo.queryByRole("button", { name: "Next step" })).not.toBeInTheDocument();

    const again = demo.getAllByRole("button", { name: "Start again" });
    fireEvent.click(again[again.length - 1]!);
    expect(demo.getByRole("button", { name: "Work through it" })).toHaveFocus();
    expect(demo.queryByRole("heading", { level: 4 })).not.toBeInTheDocument();
  });

  it("stepping to the last step shows the answer and moves focus to it", () => {
    render(<UltraAiReasoningDemo setup={ultraAiReasoningDemoSetup()} />);
    const go = screen.getByRole("button", { name: "Work through it" });
    for (let step = 1; step <= 6; step += 1) fireEvent.click(go);
    expect(screen.getByRole("group", { name: "Answer" })).toHaveFocus();
    expect(screen.getByText("All 6 steps shown, with the answer.")).toBeInTheDocument();
    // The bar's Start again resets too.
    fireEvent.click(screen.getAllByRole("button", { name: "Start again" })[0]!);
    expect(screen.getByText("6 steps")).toBeInTheDocument();
  });

  it("never sends, stores or saves anything", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const before = storageKeys();
    render(<UltraAiReasoningDemo setup={ultraAiReasoningDemoSetup()} />);
    fireEvent.click(screen.getByRole("button", { name: "Work through it" }));
    fireEvent.click(screen.getByRole("button", { name: "Show all steps" }));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageKeys()).toEqual(before);
    fetchSpy.mockRestore();
    const source = readFileSync(resolve(import.meta.dirname, "../components/features/demos/ultra-ai-reasoning-demo.tsx"), "utf8");
    expect(source).not.toMatch(/fetch\(|localStorage|sessionStorage|use[A-Z]\w*Store|lib\/assistant/);
  });
});

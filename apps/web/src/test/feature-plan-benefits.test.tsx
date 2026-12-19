/**
 * The plan-benefit landing pages (owner brief, 19 Dec 2026, Phase 4; owner answer 5): the three AI
 * usage levels and Ad-Free Study Experience. Accurate to the plans (no numbers, no prices), honest
 * that the site shows no advertising, and the AI levels' comparison built from the plans themselves.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { aiUsageDemoSetup } from "@/data/features/ai-usage-demo";
import { featurePageContent } from "@/data/features/page-content";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/higher-ai-usage-limits",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage(slug: string) {
  const page = await FeaturePage(params(slug));
  return render(<AppProviders>{page}</AppProviders>);
}

/** The page's visible words: without the structured data's script. */
function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

const AI_PAGES = [
  { slug: "enhanced-ai-usage", id: "enhanced-ai-usage", level: "Enhanced AI Usage", plan: "Plus" },
  { slug: "higher-ai-usage-limits", id: "higher-ai-usage", level: "Higher AI Usage Limits", plan: "Pro" },
  { slug: "near-unlimited-ai-usage", id: "near-unlimited-ai-usage", level: "Near-Unlimited AI Usage", plan: "Ultra" },
] as const;

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("AI usage level pages", () => {
  it("compares the plans' AI levels and tools from the plans themselves", () => {
    const setup = aiUsageDemoSetup("Higher AI Usage Limits")!;
    expect(setup.initial).toBe("pro");
    expect(setup.steps).toBe(4);
    expect(setup.plans.map((plan) => [plan.name, plan.step, plan.level])).toEqual([
      ["Go", 1, null],
      ["Plus", 2, "Enhanced AI Usage"],
      ["Pro", 3, "Higher AI Usage Limits"],
      ["Ultra", 4, "Near-Unlimited AI Usage"],
    ]);
    // The tools each plan lists, as the plans list them.
    for (const plan of setup.plans) {
      const tier = STUDENT_PLAN_TIERS.find((item) => item.id === plan.id)!;
      for (const tool of plan.tools) expect(tool.included, `${plan.name} ${tool.name}`).toBe(tier.includes.includes(tool.name));
    }
    const included = (name: string) => setup.plans.find((plan) => plan.name === name)!.tools.filter((tool) => tool.included).map((tool) => tool.name);
    expect(included("Go")).toEqual(["Mark My Answers", "Study Assistant"]);
    expect(included("Plus")).toEqual(["Mark My Answers", "Study Assistant"]);
    expect(included("Pro")).toEqual(["Mark My Answers", "Study Assistant", "AI Instructor 24/7 Calling"]);
    expect(included("Ultra")).toEqual(["Mark My Answers", "Study Assistant", "AI Instructor 24/7 Calling", "Ultra AI Reasoning"]);
    expect(setup.note).toMatch(/^Every plan has a limit on how much you can use PapaCambridge AI\./);
    expect(setup.plans[0]!.detail).toBe("Every plan has a limit on how much you can use PapaCambridge AI.");
  });

  it.each(AI_PAGES)("$level: its own words, its plan chosen first, no plans' numbers or prices", async ({ slug, id, level, plan }) => {
    const meta = await generateMetadata(params(slug));
    const content = featurePageContent(id)!;
    expect(meta.title).toBe(content.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe(`/features/${slug}`);

    const { container } = await renderPage(slug);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    // No tool to open: the plans are the call to action, on the chosen board.
    expect(screen.queryByRole("link", { name: /^Open / })).toBeNull();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Explore Student Plans/ })[0]).toHaveAttribute("href", "/pricing?board=caie#plans"));
    expect(within(screen.getByRole("region", { name: content.access.title })).getByText(`With a Student Plan`)).toBeInTheDocument();

    // The comparison loads on the page with this level's plan chosen.
    const demo = within(screen.getByRole("region", { name: "Compare AI across the plans" }));
    const group = await demo.findByRole("radiogroup", { name: "Choose a plan" });
    expect(within(group).getByRole("radio", { name: plan })).toHaveAttribute("aria-checked", "true");
    expect(demo.getByRole("heading", { level: 3, name: level })).toBeInTheDocument();

    const text = visibleText(container);
    expect(text).not.toMatch(/[$£€]\s?\d|\d+\s?(%|x\b|×|times|messages|credits|per (day|month))/i);
    expect(text).not.toMatch(/\bunlimited AI\b/);
  });

  it("switches plans with the keyboard, the level and tools following", async () => {
    await renderPage("enhanced-ai-usage");
    const demo = within(screen.getByRole("region", { name: "Compare AI across the plans" }));
    const plus = await demo.findByRole("radio", { name: "Plus" });
    expect(plus).toHaveAttribute("tabindex", "0");
    expect(demo.getByRole("radio", { name: "Go" })).toHaveAttribute("tabindex", "-1");
    fireEvent.keyDown(plus, { key: "ArrowRight" });
    expect(demo.getByRole("radio", { name: "Pro" })).toHaveAttribute("aria-checked", "true");
    expect(demo.getByRole("heading", { level: 3, name: "Higher AI Usage Limits" })).toBeInTheDocument();
    expect(demo.getByText("Level 3 of 4")).toBeInTheDocument();
    expect(demo.getAllByText(/^Included in Pro/)).toHaveLength(3);
    // AI Instructor 24/7 Calling is in Pro's list but not built yet.
    expect(demo.getByText("Included in Pro · Coming soon")).toBeInTheDocument();
    fireEvent.click(demo.getByRole("radio", { name: "Go" }));
    expect(demo.getByRole("heading", { level: 3, name: "The plan’s AI usage limit" })).toBeInTheDocument();
    expect(demo.getAllByText(/^Not in Go/)).toHaveLength(2);
    fireEvent.keyDown(demo.getByRole("radio", { name: "Go" }), { key: "End" });
    expect(demo.getByRole("radio", { name: "Ultra" })).toHaveAttribute("aria-checked", "true");
    expect(demo.getByText("Level 4 of 4, the highest")).toBeInTheDocument();
  });

  it("never calls a level unlimited, and marks the AI tools not built yet as coming soon", () => {
    for (const { id } of AI_PAGES) {
      const words = JSON.stringify(featurePageContent(id));
      // "Near-unlimited" and "not unlimited" only (the plans' own words), and the question "Is it unlimited?".
      expect(words, id).not.toMatch(/(?<!near-|not |Is it )unlimited/i);
      const items = featurePageContent(id)!.capabilities.groups.flatMap((group) => group.items);
      for (const item of items.filter((line) => /^(AI Instructor 24\/7 Calling|Ultra AI Reasoning):/.test(line))) {
        expect(item, id).toMatch(/\(coming soon\)$/);
      }
    }
  });
});

describe("Ad-Free Study Experience page", () => {
  it("says plainly that the site shows no advertising, with no demonstration to stage", async () => {
    const { container } = await renderPage("ad-free");
    expect(screen.getByRole("heading", { level: 1, name: "Study without interruptions." })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /demo|preview/i })).toBeNull();
    expect(container.querySelector("#demo")).toBeNull();
    const faq = screen.getByRole("button", { name: "Does PapaCambridge show advertising now?" });
    fireEvent.click(faq);
    expect(screen.getByText("No. The site shows no advertising today.")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Included in every Student Plan" })).getByText(/In every plan: Go, Plus, Pro and Ultra/)).toBeInTheDocument();
    expect(visibleText(container)).not.toMatch(/[$£€]\s?\d/);
    // Not a web application: nothing to open, so the structured data is its questions only.
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(data.map((item: { "@type": string }) => item["@type"])).toEqual(["FAQPage"]);
  });
});

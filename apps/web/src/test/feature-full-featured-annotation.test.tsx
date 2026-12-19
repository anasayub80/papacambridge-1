/**
 * The Full Featured Annotation landing page (owner brief, 19 Dec 2026, Phases 4, 5 and 8; the owner's
 * "Advanced Annotation") at `/features/full-featured-annotation`: premium, as every Student Plan lists
 * it, described only as built (what it adds over Basic Annotation is not decided), with the same
 * in-memory demonstration of the reader's annotation tools.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { annotationStore } from "@/components/workspace/annotations/store";
import { BASIC_ANNOTATION_PAGE } from "@/data/features/basic-annotation-page";
import { FULL_FEATURED_ANNOTATION_PAGE } from "@/data/features/full-featured-annotation-page";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/full-featured-annotation",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("full-featured-annotation"));
  return render(<AppProviders>{page}</AppProviders>);
}

function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("Full Featured Annotation landing page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("full-featured-annotation"));
    expect(meta.title).toBe(FULL_FEATURED_ANNOTATION_PAGE.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/full-featured-annotation");
    expect(meta.openGraph).toMatchObject({ type: "website", url: "/features/full-featured-annotation" });
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Annotate papers as you work." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Try the tools",
      "Why annotate as you work",
      "How it works",
      "The full set of tools",
      "Annotating on a phone",
      "Included in every Student Plan",
      "Related features",
      "Questions about Full Featured Annotation",
      "Annotate your next paper.",
    ]);
  });

  it("is premium: a benefit of every Student Plan, from the plans themselves, with no price", async () => {
    const { container } = await renderPage();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Full Featured Annotation·Premium");
    expect(container.querySelector(".fl-hero__eyebrow .premium-mark")).not.toBeNull();
    const access = screen.getByRole("region", { name: "Included in every Student Plan" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In every plan: Go, Plus, Pro and Ultra")).toBeInTheDocument();
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Go, Plus, Pro and Ultra");
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b/i);
    // Structured data: a web application, not offered as free.
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!) as Record<string, unknown>[];
    expect(data[0]).toMatchObject({ "@type": "WebApplication", isAccessibleForFree: false, url: "https://papacambridge.com/features/full-featured-annotation" });
    expect(data[0]).not.toHaveProperty("offers");
  });

  it("opens the paper selection on the chosen board, and links Basic Annotation as free", async () => {
    await renderPage();
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Open Full Featured Annotation/ })[0]).toHaveAttribute("href", "/boards/caie/past-papers"));
    for (const link of screen.getAllByRole("link", { name: /^Explore Student Plans/ })) expect(link).toHaveAttribute("href", "/pricing?board=caie#plans");
    const related = within(screen.getByRole("region", { name: "Related features" })).getByRole("list");
    expect(within(related).getByRole("link", { name: /^Basic Annotation/ })).toHaveAttribute("href", "/features/basic-annotation");
    expect(within(related).getByRole("link", { name: /^Basic Annotation/ })).toHaveTextContent("Free");
  });

  it("claims only what is built: no saving to an account, syncing, export or download, and no difference from Basic", () => {
    const page = FULL_FEATURED_ANNOTATION_PAGE;
    expect(page.benefits.items).toHaveLength(3);
    expect(page.faqs.length).toBeGreaterThanOrEqual(5);
    expect(page.faqs.length).toBeLessThanOrEqual(6);
    for (const line of page.hero.title) expect(line.length, line).toBeLessThanOrEqual(22);
    const copy = JSON.stringify(page);
    expect(copy).not.toMatch(/sync|export|download|cloud|account|unlike basic|more than basic|basic annotation|every past paper|official|guarantee|\$\d|\d+%/i);
    // The plans' own words for the benefit, and plan names left to the page's access facts.
    expect(page.hero.lede).toMatch(/every Student Plan/);
    expect(copy).not.toMatch(/\b(Go|Plus|Pro|Ultra)\b/);
    // Its own words: no sentence of the free page reused as a heading.
    expect(page.metaDescription).not.toBe(BASIC_ANNOTATION_PAGE.metaDescription);
  });
});

describe("Full Featured Annotation demo", () => {
  it("loads the same in-memory demonstration, labelled as a synthetic sample", { timeout: 30_000 }, async () => {
    annotationStore.reset();
    await renderPage();
    const region = screen.getByRole("region", { name: "Try the tools" });
    await waitFor(() => expect(within(region).getByRole("toolbar", { name: "Annotation tools" })).toBeInTheDocument(), { timeout: 20_000 });
    const demo = within(region);
    expect(demo.getByText("Synthetic sample")).toBeInTheDocument();
    expect(demo.getByRole("button", { name: "Start again" })).toBeInTheDocument();
    // The text note tool, from the keyboard's Add note, writes nothing to storage.
    fireEvent.click(demo.getByRole("radio", { name: "Text note" }));
    fireEvent.click(demo.getByRole("button", { name: "Add note" }));
    const field = await demo.findByRole("textbox", { name: "Note on page 1" });
    fireEvent.change(field, { target: { value: "Units" } });
    fireEvent.blur(field);
    expect(demo.getByRole("button", { name: "Note on page 1: Units" })).toBeInTheDocument();
    await act(() => new Promise((done) => setTimeout(done, 600)));
    expect(Object.keys(window.sessionStorage).filter((key) => key.startsWith("pc_annotations"))).toEqual([]);
    expect(Object.keys(window.localStorage).filter((key) => key.startsWith("pc_annotations"))).toEqual([]);
  });
});

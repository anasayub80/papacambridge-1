/**
 * The Track Your Progress landing page (owner brief, 19 Dec 2026, Phase 4 and 5), at
 * `/features/track-your-progress`: premium (a benefit of every Student Plan), described only by what
 * My progress does, and demonstrating My progress's own views on an invented sample student held in
 * memory: no learner store, no catalog request, nothing written to the browser's storage.
 */
import FeaturePage, { generateMetadata } from "@/app/features/[feature]/page";
import { AppProviders } from "@/components/providers";
import { progressDemoSetup } from "@/data/features/track-your-progress-demo";
import { TRACK_YOUR_PROGRESS_PAGE } from "@/data/features/track-your-progress-page";
import { DEVELOPING_FROM, MIN_QUESTIONS, STRONGER_FROM } from "@/lib/progress/aggregate";
import { MISTAKE_CLEAR_STREAK } from "@/lib/mcq/progress";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features/track-your-progress",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (feature: string) => ({ params: Promise.resolve({ feature }) }) as Parameters<typeof generateMetadata>[0];

async function renderPage() {
  const page = await FeaturePage(params("track-your-progress"));
  return render(<AppProviders>{page}</AppProviders>);
}

/** The page's visible words: without the structured data's script. */
function visibleText(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("script").forEach((script) => script.remove());
  return copy.textContent ?? "";
}

const storage = () => ({ local: { ...window.localStorage }, session: { ...window.sessionStorage } });

/** The demo, once its views are on screen. */
async function openDemo() {
  const region = screen.getByRole("region", { name: "Explore a sample" });
  const demo = within(region);
  await waitFor(() => expect(demo.getByRole("navigation", { name: "Progress views" })).toBeInTheDocument(), { timeout: 20_000 });
  return { region, demo };
}

const pane = (demo: ReturnType<typeof within>) => demo.getByRole("region", { name: /^(Overview|Strengths and weaknesses|Mistakes) · / });

/** One of the views' own links (Overview, Strengths and weaknesses, Mistakes). */
const viewLink = (demo: ReturnType<typeof within>, name: RegExp) => within(demo.getByRole("navigation", { name: "Progress views" })).getByRole("link", { name });

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Track Your Progress landing page", () => {
  it("has its own title, description, canonical address and Open Graph", async () => {
    const meta = await generateMetadata(params("track-your-progress"));
    expect(meta.title).toBe(TRACK_YOUR_PROGRESS_PAGE.metaTitle);
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe("/features/track-your-progress");
    expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, description: meta.description, url: "/features/track-your-progress" });
  });

  it("is one page with one h1 and the brief's sections in order", async () => {
    await renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "See your gaps. Revise what’s next." })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).filter((heading) => heading.id.startsWith("fl-")).map((heading) => heading.textContent);
    expect(sections).toEqual([
      "Explore a sample",
      "Why track your progress",
      "How it works",
      "Everything in My progress",
      "In every Student Plan",
      "Related features",
      "Questions about Track Your Progress",
      "Start with your weakest topic.",
    ]);
  });

  it("says it is premium and which plans include it, from the plans, with no price anywhere", async () => {
    const { container } = await renderPage();
    expect(container.querySelector(".fl-hero__eyebrow")).toHaveTextContent("Track Your Progress·Premium");
    expect(container.querySelector(".fl-hero__access")).toHaveTextContent("Included in Go, Plus, Pro and Ultra");
    const access = screen.getByRole("region", { name: "In every Student Plan" });
    expect(within(access).getByText("With a Student Plan", { selector: "dd" })).toBeInTheDocument();
    expect(within(access).getByText("In every plan: Go, Plus, Pro and Ultra")).toBeInTheDocument();
    expect(visibleText(container)).not.toMatch(/\$\s?\d|USD|per month|discount|\bunlimited\b/i);
    // A premium tool: no "free" offer in the structured data either.
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!) as Record<string, unknown>[];
    expect(data[0]).toMatchObject({ "@type": "WebApplication", isAccessibleForFree: false, url: "https://papacambridge.com/features/track-your-progress" });
    expect(data[0]).not.toHaveProperty("offers");
  });

  it("opens the dashboard and the plans on the chosen board", async () => {
    await renderPage();
    for (const link of screen.getAllByRole("link", { name: /^Open Track Your Progress/ })) expect(link).toHaveAttribute("href", "/learn/progress");
    await waitFor(() => expect(screen.getAllByRole("link", { name: /^Explore Student Plans/ })[0]).toHaveAttribute("href", "/pricing?board=caie#plans"));
    expect(screen.getByRole("link", { name: "Explore a sample" })).toHaveAttribute("href", "#demo");
  });

  it("follows the copy rules: sizes, counts, British English, no invented figures", () => {
    const page = TRACK_YOUR_PROGRESS_PAGE;
    for (const line of page.hero.title) expect(line.length, line).toBeLessThanOrEqual(22);
    expect(page.benefits.items).toHaveLength(3);
    expect(page.steps.items.length).toBeGreaterThanOrEqual(3);
    expect(page.steps.items.length).toBeLessThanOrEqual(4);
    expect(page.capabilities.groups.length).toBeGreaterThanOrEqual(2);
    expect(page.capabilities.groups.length).toBeLessThanOrEqual(4);
    for (const group of page.capabilities.groups) expect(group.items.length, group.title).toBeGreaterThanOrEqual(3);
    for (const group of page.capabilities.groups) expect(group.items.length, group.title).toBeLessThanOrEqual(5);
    expect(page.faqs.length).toBeGreaterThanOrEqual(5);
    expect(page.faqs.length).toBeLessThanOrEqual(6);
    expect(page.screens).toBeUndefined();
    const copy = JSON.stringify(page);
    expect(copy).not.toMatch(/\$\s?\d|USD|price|discount|unlimited|every (past )?paper|all past papers|official|every subject|every board|guarantee|predicted grade|revolutionary|seamless|unlock/i);
    expect(copy).not.toMatch(/\b(color|practicing|analyze|personalized)\b/i);
  });

  it("quotes the dashboard's own rules, read from the code that applies them", () => {
    const answer = (id: string) => TRACK_YOUR_PROGRESS_PAGE.faqs.find((faq) => faq.id === id)!.a;
    expect(answer("categories")).toContain(`below ${Math.round(DEVELOPING_FROM * 100)}% of the marks is Needs practice`);
    expect(answer("categories")).toContain(`${Math.round(STRONGER_FROM * 100)}% or more Stronger`);
    expect(answer("categories")).toContain(`at least ${MIN_QUESTIONS} different questions`);
    expect(answer("mistakes")).toContain(`After ${MISTAKE_CLEAR_STREAK} full-mark answers`);
    expect(TRACK_YOUR_PROGRESS_PAGE.benefits.items[2]!.text).toContain(`${MISTAKE_CLEAR_STREAK} full-mark answers in a row`);
  });

  it("prepares an invented, labelled sample: two sample subjects, their sample topic lists, no study resources", () => {
    const setup = progressDemoSetup()!;
    expect(setup).not.toBeNull();
    expect(setup.subjects).toEqual(["caie/igcse/physics-0625", "caie/igcse/biology-0610"]);
    expect(setup.title).toMatch(/^Sample student/);
    for (const syllabus of Object.values(setup.catalog.syllabuses)) {
      expect(syllabus.official).toBe(false);
      expect(syllabus.label).toBe("Sample topic list");
    }
    // Nothing to open from the demo: no notes, decks, videos, papers or written questions.
    for (const subject of Object.values(setup.catalog.subjects)) expect(subject).toEqual({ s: expect.any(String), f: 0 });
    expect(setup.catalog).toMatchObject({ mcq: {}, papers: {}, written: {}, videos: {} });
    // Plain data the server hands to the client.
    expect(JSON.parse(JSON.stringify(setup))).toEqual(setup);
    // Every topic of each subject has some practice, so no topic links out of the demo.
    for (const key of setup.subjects) {
      const topics = setup.catalog.syllabuses[setup.catalog.subjects[key]!.s]!.topics.length;
      const practised = new Set(setup.sittings.filter((s) => s.subjectKey === key).flatMap((s) => s.answers.map((a) => a[0])));
      expect(practised.size, key).toBe(topics);
    }
  });

  it("demonstrates My progress itself: the overview, a subject, strengths and weaknesses, mistakes and Start again", { timeout: 40_000 }, async () => {
    await renderPage();
    const { demo } = await openDemo();
    expect(demo.getByText("Synthetic sample")).toHaveClass("tag", "tag--amber");
    expect(demo.getByText("Sample student · My progress")).toBeInTheDocument();

    // Overview: the summary, the focus topics, the topic counts, recent results and both weekly charts.
    for (const title of ["Summary", "Topics to focus on", "Topics", "Recent results", "Over time"]) {
      expect(demo.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
    expect(demo.getByText("Questions answered and marked", { selector: ".prg-key dt" })).toBeInTheDocument();
    expect(demo.getAllByRole("figure")).toHaveLength(2);
    expect(demo.getAllByRole("img", { name: /^Share of marks by week/ })).toHaveLength(2);
    expect(pane(demo).querySelectorAll(".prg-focus__item").length).toBeGreaterThan(0);

    // A subject's progress link chooses that subject here instead of leaving the page.
    fireEvent.click(demo.getByRole("link", { name: "Physics 0625" }));
    await waitFor(() => expect(pane(demo)).toHaveAccessibleName("Overview · Physics 0625"));
    expect(demo.getByRole("link", { name: "Clear filters" })).toBeInTheDocument();
    fireEvent.click(demo.getByRole("link", { name: "Clear filters" }));
    await waitFor(() => expect(pane(demo)).toHaveAccessibleName("Overview · All subjects"));

    // Strengths and weaknesses: every category has topics, and a filter shows only its own.
    fireEvent.click(viewLink(demo, /^Strengths and weaknesses$/));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: "Strengths and weaknesses" })).toBeInTheDocument());
    expect(viewLink(demo, /^Strengths and weaknesses$/)).toHaveAttribute("aria-current", "page");
    const pills = within(demo.getByRole("group", { name: "Show topics" }));
    for (const label of ["Needs practice", "Developing", "Stronger", "Improving", "Not enough practice yet"]) {
      const count = Number(pills.getByRole("link", { name: new RegExp(`^${label}`) }).querySelector(".count")!.textContent);
      expect(count, label).toBeGreaterThan(0);
    }
    fireEvent.click(pills.getByRole("link", { name: /^Needs practice/ }));
    await waitFor(() => expect(pills.getByRole("link", { name: /^Needs practice/ })).toHaveAttribute("aria-current", "page"));
    const rows = pane(demo).querySelectorAll(".prg-topic");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.querySelector(".prg-topic__tags")).toHaveTextContent(/^Needs practice/);
    // A topic's subtopics open in place.
    const subtopics = within(rows[0] as HTMLElement).getByText("Subtopics", { exact: false }).closest("details")!;
    fireEvent.click(subtopics.querySelector("summary")!);
    expect(subtopics).toHaveAttribute("open");

    // Mistakes: questions in every state, unanswered ones apart.
    fireEvent.click(viewLink(demo, /^Mistakes/));
    await waitFor(() => expect(demo.getByRole("heading", { level: 2, name: "Mistakes" })).toBeInTheDocument());
    const states = within(demo.getByRole("group", { name: "Show mistakes" }));
    for (const label of ["To work on", "Needs review", "Practising", "Improved", "Unanswered"]) {
      expect(Number(states.getByRole("link", { name: new RegExp(`^${label}`) }).querySelector(".count")!.textContent), label).toBeGreaterThan(0);
    }
    expect(pane(demo).querySelectorAll(".prg-mistake").length).toBeGreaterThan(0);
    fireEvent.click(states.getByRole("link", { name: /^Improved/ }));
    await waitFor(() => expect(within(pane(demo)).getAllByText("Improved", { selector: ".prg-cat" }).length).toBeGreaterThan(0));

    // Start again: back to the overview for all subjects.
    fireEvent.click(demo.getByRole("button", { name: "Start again" }));
    await waitFor(() => expect(pane(demo)).toHaveAccessibleName("Overview · All subjects"));
    expect(viewLink(demo, /^Overview$/)).toHaveAttribute("aria-current", "page");
  });

  it("keeps every link inside the demo, and leaves out the ones that would open the learner's own tools", { timeout: 40_000 }, async () => {
    await renderPage();
    const { region, demo } = await openDemo();
    const hidden = ".prg-bulk, .prg-unpractised, .lempty__action";
    const check = () => {
      for (const link of region.querySelectorAll<HTMLAnchorElement>(".fl-prg a[href]")) {
        if (link.closest(hidden)) continue;
        expect(link.getAttribute("href"), link.textContent ?? "").toMatch(/^#demo(\?|$)|^\/learn\/subjects\/caie\/igcse\/(physics-0625|biology-0610)\/progress$/);
      }
    };
    check();
    fireEvent.click(viewLink(demo, /^Strengths and weaknesses$/));
    await waitFor(() => expect(demo.getByRole("group", { name: "Show topics" })).toBeInTheDocument());
    check();
    fireEvent.click(viewLink(demo, /^Mistakes/));
    await waitFor(() => expect(demo.getByRole("group", { name: "Show mistakes" })).toBeInTheDocument());
    check();
    // A click on a demo link never reaches the router: its default is prevented.
    const link = viewLink(demo, /^Overview$/);
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    act(() => {
      link.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    const css = readFileSync(resolve(import.meta.dirname, "../app/features/demos/track-your-progress.css"), "utf8");
    expect(css).toContain(".fl-prg .prg-bulk, .fl-prg .prg-unpractised, .fl-prg .lempty__action { display: none; }");
  });

  it("never reads the learner's records or writes to the browser's storage", { timeout: 40_000 }, async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const before = storage();
    await renderPage();
    const { demo } = await openDemo();
    fireEvent.click(viewLink(demo, /^Strengths and weaknesses$/));
    await waitFor(() => expect(demo.getByRole("group", { name: "Show topics" })).toBeInTheDocument());
    fireEvent.click(viewLink(demo, /^Mistakes/));
    await waitFor(() => expect(demo.getByRole("group", { name: "Show mistakes" })).toBeInTheDocument());
    fireEvent.click(demo.getByRole("button", { name: "Start again" }));
    await waitFor(() => expect(pane(demo)).toHaveAccessibleName("Overview · All subjects"));
    const after = storage();
    // Only the site's own theme preference may appear; nothing about progress, attempts or the learner.
    const added = (from: Record<string, string>, to: Record<string, string>) => Object.keys(to).filter((key) => from[key] !== to[key]);
    expect(added(before.local, after.local).filter((key) => !/theme/i.test(key))).toEqual([]);
    expect(added(before.session, after.session).filter((key) => !/theme/i.test(key))).toEqual([]);
    expect(fetchSpy.mock.calls.map(([input]) => String(input)).filter((url) => /progress-catalog/.test(url))).toEqual([]);
    const source = readFileSync(resolve(import.meta.dirname, "../components/features/demos/track-your-progress-demo.tsx"), "utf8");
    expect(source).not.toMatch(/use-progress|attempt-store|learning\/records|assessment\/store|test-store|papers\/store|video\/progress|learner-context|localStorage|sessionStorage/);
    expect(source).not.toMatch(/PC_FIXTURES|sample-scenarios|learner-fixtures/);
  });
});

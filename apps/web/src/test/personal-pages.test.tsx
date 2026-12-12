import LearnerMocksPage from "@/app/learn/(shell)/subjects/[board]/[qualification]/[subject]/mocks/page";
import { LearnerShell } from "@/components/learner/learner-shell";
import { LEARNER_NAV_ITEMS, SUBJECT_DESTINATIONS } from "@/components/learner/nav-config";
import { PlannerPage } from "@/components/planner/planner-page";
import { ProgressPage } from "@/components/progress/progress-page";
import { AppProviders } from "@/components/providers";
import type { LearnerToolId } from "@/data/learner-access";
import { buildProgressCatalog } from "@/data/progress-catalog";
import { routes } from "@/lib/routes";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY } from "@/lib/learner-state";
import type { ProgressCatalog } from "@/lib/progress/catalog";
import { CATALOG_PATH } from "@/lib/progress/use-progress";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Phase 1B.11G: My progress leads with its key figures and the study planner with the week, while the
 * full breakdown and the plan's setup stay one click away. Sample progress is the dev-only fixture.
 */

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), pathname: "/learn/progress" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SLOW = { timeout: 10_000 };
let catalog: ProgressCatalog;

beforeAll(async () => {
  catalog = await buildProgressCatalog();
}, 120_000);

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  nav.push.mockClear();
  nav.search = new URLSearchParams();
  // Only the same-origin progress catalog is ever requested.
  fetchSpy = vi.fn((url: string) =>
    url === CATALOG_PATH ? Promise.resolve(new Response(JSON.stringify(catalog), { status: 200 })) : Promise.reject(new Error(`unexpected request ${url}`)),
  );
  vi.stubGlobal("fetch", fetchSpy);
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access: "active", progress: "sample" }));
});
afterEach(() => {
  for (const [url] of fetchSpy.mock.calls) expect(url).toBe(CATALOG_PATH);
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

function renderPortal(page: ReactNode, pathname: string) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <LearnerShell>{page}</LearnerShell>
    </AppProviders>,
  );
}

describe("My progress overview (1B.11G)", () => {
  it("leads with a few key figures, keeps the two kinds of marking apart and folds the full breakdown", async () => {
    renderPortal(<ProgressPage />, "/learn/progress");
    const summary = await screen.findByRole("region", { name: "Summary" }, SLOW);
    const key = summary.querySelector("dl.prg-key")!;
    expect(key).not.toBeNull();
    const figures = within(key as HTMLElement).getAllByRole("term").map((term) => term.textContent);
    expect(figures.length).toBeGreaterThanOrEqual(3);
    expect(figures.length).toBeLessThanOrEqual(4);
    expect(figures).toContain("Questions answered and marked");
    expect(figures).toContain("Days with study");
    // Answer-key and self-marked shares are never merged into one figure.
    expect(figures.filter((k) => /Marked by/.test(k ?? "")).every((k) => /answer key|by you/.test(k ?? ""))).toBe(true);
    expect(within(summary).getByText(/Marks from the answer key and your own marking are kept apart/)).toBeInTheDocument();
    const more = within(summary).getByText("Full breakdown");
    expect(more.tagName).toBe("SUMMARY");
    expect(more.closest("details")).not.toHaveAttribute("open");
    // Every evidence group is still there, inside the breakdown.
    for (const group of ["Answers and marks", "Completed assessments", "Resources finished", "Study activity"]) {
      expect(within(more.closest("details")!).getByRole("heading", { name: group })).toBeInTheDocument();
    }
    // Actionable sections come before the chart.
    const order = [...document.querySelectorAll(".lsec__title")].map((heading) => heading.textContent);
    expect(order.indexOf("Summary")).toBe(0);
    expect(order.indexOf("Over time")).toBe(order.length - 1);
  });
});

describe("Study planner (1B.11G)", () => {
  it("leads with the week and today, with setup and replanning in one Plan options menu", async () => {
    nav.pathname = "/learn/planner";
    renderPortal(<PlannerPage />, "/learn/planner");
    fireEvent.click(await screen.findByRole("button", { name: "Skip setup and use the usual week" }, SLOW));
    const options = await screen.findByRole("button", { name: "Plan options" }, SLOW);
    expect(screen.getByRole("button", { name: "Add a task" })).toBeInTheDocument();
    // Nothing but Add a task and the menu sits in the header.
    expect(screen.queryByRole("link", { name: "Edit plan" })).toBeNull();
    fireEvent.click(options);
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Replan remaining tasks" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Subjects in the plan" })).toHaveAttribute("href", "/learn/planner?step=subjects");
    expect(within(menu).getByRole("menuitem", { name: "Exam goals" })).toHaveAttribute("href", "/learn/planner?step=goals");
    expect(within(menu).getByRole("menuitem", { name: "Free time" })).toHaveAttribute("href", "/learn/planner?step=time");
    // The week comes before exam goals and the notes about the plan.
    const week = screen.getByRole("heading", { level: 2, name: /^Week of / });
    const goals = screen.queryByRole("heading", { level: 2, name: "Exam goals" }) ?? screen.getByText(/No exam dates yet/);
    expect(week.compareDocumentPosition(goals) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("heading", { level: 3, name: /today|Today/ })).toBeInTheDocument());
  });
});

describe("Feature discoverability (1B.11H)", () => {
  it("keeps every study tool one destination away: a subject tile, the sidebar or the topic toolbar", () => {
    const onTiles = new Set<string>(SUBJECT_DESTINATIONS.flatMap((destination) => destination.tools));
    // The two tools that aren't subject tiles have their own fixed places.
    const elsewhere: Partial<Record<LearnerToolId, string>> = { "study-planner": "sidebar", "study-assistant": "topic toolbar" };
    // Every learner tool, checked by the compiler: a new tool fails typecheck until it is listed here.
    const tools = {
      "revision-notes": 1, flashcards: 1, "revision-videos": 1, "crash-courses": 1, "past-papers": 1, "mcq-solver": 1, "topic-questions": 1,
      "mock-exams": 1, "solving-videos": 1, strengths: 1, mistakes: 1, "custom-tests": 1, progress: 1, "study-assistant": 1, "study-planner": 1,
    } satisfies Record<LearnerToolId, 1>;
    for (const tool of Object.keys(tools) as LearnerToolId[]) expect(onTiles.has(tool) || tool in elsewhere, tool).toBe(true);
    expect(LEARNER_NAV_ITEMS.map((item) => item.href)).toContain(routes.learnPlanner());
    // No tool sits on two tiles.
    const all = SUBJECT_DESTINATIONS.flatMap((destination) => destination.tools);
    expect(new Set(all).size).toBe(all.length);
  });

  it("offers custom tests from Mock exams and tests, where the subject page sends students", async () => {
    nav.pathname = "/learn/subjects/caie/igcse/physics-0625/mocks";
    renderPortal(
      await LearnerMocksPage({ params: Promise.resolve({ board: "caie", qualification: "igcse", subject: "physics-0625" }) } as Parameters<typeof LearnerMocksPage>[0]),
      "/learn/subjects/caie/igcse/physics-0625/mocks",
    );
    const links = await screen.findAllByRole("link", { name: "Build a custom test" }, SLOW);
    expect(links[0]).toHaveAttribute("href", "/learn/subjects/caie/igcse/physics-0625/tests");
  });
});

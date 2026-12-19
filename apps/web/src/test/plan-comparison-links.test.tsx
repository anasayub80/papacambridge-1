import { AppProviders } from "@/components/providers";
import { BenefitLinksProvider } from "@/components/pricing/benefit-links";
import { PlanCard } from "@/components/pricing/plan-cards";
import { PlanComparisonTable } from "@/components/pricing/plan-comparison";
import { benefitPageLinks, FEATURES, featurePageForBenefit, featurePagePath } from "@/data/features/registry";
import { NO_ADDONS, planQuote, STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { isCourseCategory } from "@/data/course-model";
import { featurePageHref, planComparison, type ComparisonRow } from "@/data/plan-comparison";
import { isProductType } from "@/data/products";
import { render, screen, waitFor, within } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * "Compare Student Plans": each feature's name opens its page (owner, 18 Dec 2026, "for premium features
 * user can click on these & go there if they have supported plans"). The page applies the usual access
 * rule, so the link itself grants and checks nothing.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams("level=igcse"),
  usePathname: () => "/pricing",
}));

beforeEach(() => window.localStorage.clear());

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const rows = (): ComparisonRow[] => planComparison().categories.flatMap((category) => [...category.rows]);
const row = (name: string) => rows().find((entry) => entry.name === name)!;

/** The app's page file for a site path, by the folders the routes live in. */
function pageFile(href: string): string {
  const path = href.split(/[?#]/)[0]!;
  const known: Record<string, string> = {
    "/products": "app/products/page.tsx",
    "/courses": "app/courses/page.tsx",
    "/mcq": "app/mcq/page.tsx",
    "/learn/progress": "app/learn/(shell)/progress/page.tsx",
    "/boards": "app/boards/page.tsx",
  };
  if (known[path]) return known[path]!;
  if (/^\/boards\/[a-z-]+\/past-papers$/.test(path)) return "app/boards/[board]/past-papers/page.tsx";
  throw new Error(`no page known for ${href}`);
}

const renderTable = (board: string | null = "caie") => {
  if (board) window.localStorage.setItem("pc_selected_board", board);
  // As the plans page renders it: each benefit's landing page handed down (Phase 6).
  return render(
    <AppProviders>
      <BenefitLinksProvider links={benefitPageLinks()}>
        <PlanComparisonTable comparison={planComparison()} />
      </BenefitLinksProvider>
    </AppProviders>,
  );
};

describe("Compare Student Plans: each feature opens its page (owner, 18 Dec 2026)", () => {
  it("links every benefit that has a page of its own, and leaves the rest as text", () => {
    const unlinked = rows().filter((entry) => !entry.page).map((entry) => entry.name);
    expect(unlinked).toEqual([
      "Ad-Free Study Experience",
      "Study Assistant",
      // The guardian portal is a prototype kept apart from public code (parent-boundary.test.ts).
      "Parent / Guardian Dashboard",
      "AI Instructor 24/7 Calling",
      "Enhanced AI Usage",
      "Higher AI Usage Limits",
      "Ultra AI Reasoning",
      "Near-Unlimited AI Usage",
    ]);
    expect(rows().filter((entry) => entry.page)).toHaveLength(14);
  });

  it("opens each feature where the site already offers it, for the student's board", () => {
    const at = (name: string, board: "caie" | "edexcel" | null) => featurePageHref(row(name).page!, board);
    expect(at("Bulk Downloading", "caie")).toBe("/products?type=compiled-past-papers&board=caie");
    expect(at("Topical Past Papers", "caie")).toBe("/products?type=topical-papers&board=caie");
    expect(at("Topical Solved Past Papers", "edexcel")).toBe("/products?type=topical-solved-papers&board=edexcel");
    expect(at("Yearly Solved Past Papers", "caie")).toBe("/products?type=yearly-solved-papers&board=caie");
    expect(at("Practice/Mock Papers", "caie")).toBe("/products?type=practice-papers&board=caie");
    expect(at("Revision Notes", "caie")).toBe("/products?type=notes-and-books&board=caie");
    expect(at("Full Syllabus Video Courses", "caie")).toBe("/courses?category=full-syllabus&board=caie");
    expect(at("Topical Solved Past Papers Video Courses", "caie")).toBe("/courses?category=topical-solved-past-papers&board=caie");
    expect(at("Yearly Solved Past Papers Video Courses", "caie")).toBe("/courses?category=yearly-solved-past-papers&board=caie");
    for (const tool of ["Write Papers Online", "Full Featured Annotation", "Mark My Answers"]) {
      expect(at(tool, "caie"), tool).toBe("/boards/caie/past-papers");
      expect(at(tool, null), tool).toBe("/boards");
    }
    expect(at("MCQ Solver", "caie")).toBe("/mcq?board=caie");
    expect(at("Track Your Progress", "caie")).toBe("/learn/progress");
    // Without a board the address is the same page for every board.
    expect(at("Bulk Downloading", null)).toBe("/products?type=compiled-past-papers");
    expect(at("MCQ Solver", null)).toBe("/mcq");
  });

  it("sends every link to a page the site has, with a real product category or course category, and nothing about access in it", () => {
    for (const entry of rows().filter((item) => item.page)) {
      for (const board of ["caie", null] as const) {
        const href = featurePageHref(entry.page!, board);
        expect(existsSync(resolve(SRC, pageFile(href))), `${entry.name}: ${href}`).toBe(true);
        const params = new URL(href, "https://example.test").searchParams;
        if (params.has("type")) expect(isProductType(params.get("type")), href).toBe(true);
        if (params.has("category")) expect(isCourseCategory(params.get("category")), href).toBe(true);
        expect([...params.keys()].every((key) => ["type", "category", "board"].includes(key)), href).toBe(true);
      }
    }
  });

  it("renders each name as a link named by the feature, with a bare decorative chevron, and adds the board once the page knows it", async () => {
    renderTable("caie");
    const table = screen.getByRole("table", { name: /feature by feature/ });
    const link = within(table).getByRole("link", { name: "Mark My Answers" });
    // A feature's landing page once live (feature landing pages brief, Phase 6), else where the site offers it.
    await waitFor(() => expect(link).toHaveAttribute("href", featurePageForBenefit("Mark My Answers") ?? "/boards/caie/past-papers"));
    expect(within(table).getByRole("link", { name: "Topical Past Papers" })).toHaveAttribute("href", "/products?type=topical-papers&board=caie");
    expect(within(table).getByRole("link", { name: "MCQ Solver" })).toHaveAttribute("href", "/features/mcq-solver");
    // The chevron is decorative, and the name stays one piece of text (rows are found by it).
    const chevron = link.querySelector(".spc-cmp__go")!;
    expect(chevron).toHaveAttribute("aria-hidden", "true");
    expect(chevron.querySelector("svg")).not.toBeNull();
    expect(within(table).getByText("Mark My Answers")).toBe(link);
    // The name link sits in the row header, beside its footnote, never wrapping it (no nested links).
    expect(link.closest("th")).toHaveAttribute("scope", "row");
    for (const anchor of table.querySelectorAll("a")) expect(anchor.querySelector("a")).toBeNull();
    // A benefit with neither a landing page nor a page of its own stays text.
    for (const entry of rows()) {
      const landing = featurePageForBenefit(entry.name);
      if (landing || entry.page) continue;
      expect(within(table).queryByRole("link", { name: entry.name }), entry.name).toBeNull();
      expect(within(table).getByText(entry.name)).toBeInTheDocument();
    }
    // "Also sold on its own" stays where a product exists.
    expect(within(table).getAllByRole("link", { name: "Also sold on its own" })).toHaveLength(5);
  });

  it("keeps the board out of the server's HTML, so it never differs from the first render", () => {
    window.localStorage.setItem("pc_selected_board", "caie");
    const html = renderToString(
      <AppProviders>
        <BenefitLinksProvider links={benefitPageLinks()}>
          <PlanComparisonTable comparison={planComparison()} />
        </BenefitLinksProvider>
      </AppProviders>,
    );
    expect(html).toContain('href="/products?type=compiled-past-papers"');
    // A landing page has one address for every board.
    expect(html).toContain('href="/features/mcq-solver"');
    expect(html).not.toContain("board=caie");
  });

  it("styles the link quietly: the name's own colour, no box, and no movement when motion is reduced", () => {
    const css = readFileSync(resolve(SRC, "app/pricing/pricing.css"), "utf8");
    const rule = (selector: string) => css.match(new RegExp(`\\${selector} \\{([^}]*)\\}`))?.[1] ?? "";
    expect(rule(".spc-cmp__name")).toMatch(/color: inherit/);
    expect(rule(".spc-cmp__name")).not.toMatch(/background|border:|box-shadow|padding/);
    // The chevron never sits alone on a line: no wrapping inside it, and a word joiner before it.
    expect(rule(".spc-cmp__go")).toMatch(/white-space: nowrap/);
    expect(css).toContain('.spc-cmp__go::before { content: "\\2060"; }');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.spc-cmp__name:hover \.spc-cmp__go svg \{ transform: none; \}/);
  });
});

describe("Plan cards and the comparison open each feature's landing page (feature landing pages brief, 19 Dec 2026, Phase 6)", () => {
  it("finds the landing page through the feature registry, for every benefit a feature names", () => {
    for (const entry of FEATURES.filter((item) => item.access.benefit)) {
      expect(featurePageForBenefit(entry.access.benefit!), entry.id).toBe(featurePagePath(entry.id));
    }
    expect(featurePageForBenefit("MCQ Solver")).toBe("/features/mcq-solver");
    expect(featurePageForBenefit("Bulk Downloading")).toBeNull();
    // What the plans page hands down: every benefit with a live landing page, and only those.
    const links = benefitPageLinks();
    for (const [name, page] of Object.entries(links)) expect(featurePageForBenefit(name), name).toBe(page);
    expect(links["MCQ Solver"]).toBe("/features/mcq-solver");
    expect(read("app/pricing/page.tsx")).toContain("<BenefitLinksProvider links={benefitPageLinks()}>");
  });

  it("links nothing where no plans page hands the links down (the guardian checkout shares the cards)", () => {
    const tier = STUDENT_PLAN_TIERS[0]!;
    const { container } = render(
      <AppProviders>
        <PlanCard tier={tier} quote={planQuote(tier, NO_ADDONS)} chosen={false} onChoose={() => {}} />
      </AppProviders>,
    );
    expect(container.querySelectorAll("a.spc-card__link")).toHaveLength(0);
    expect(screen.getByText("MCQ Solver")).toBeInTheDocument();
    // The shared pricing parts never load the feature registry (which reads the learner access rules).
    for (const file of ["components/pricing/plan-cards.tsx", "components/pricing/plan-comparison.tsx", "components/pricing/benefit-links.tsx"]) {
      expect(read(file), file).not.toMatch(/data\/features\/registry/);
    }
  });

  it("links each card's benefit names to their live landing pages, underlined quietly, and leaves the rest as text", () => {
    for (const tier of STUDENT_PLAN_TIERS) {
      const { container, unmount } = render(
        <AppProviders>
          <BenefitLinksProvider links={benefitPageLinks()}>
            <PlanCard tier={tier} quote={planQuote(tier, NO_ADDONS)} chosen={false} onChoose={() => {}} />
          </BenefitLinksProvider>
        </AppProviders>,
      );
      const names = [...container.querySelectorAll(".spc-card__list b, .spc-card__also b")];
      expect(names.length, tier.id).toBeGreaterThan(0);
      for (const name of names) {
        const text = name.firstChild?.textContent ?? "";
        const landing = featurePageForBenefit(text);
        const link = name.querySelector("a.spc-card__link");
        if (landing) {
          expect(link, `${tier.id} ${text}`).toHaveAttribute("href", landing);
          // The name alone: a card lists only its benefits' own icons.
          expect(link!.textContent).toBe(text);
          expect(link!.querySelector("svg")).toBeNull();
        } else {
          expect(link, `${tier.id} ${text}`).toBeNull();
        }
      }
      // The choose button and the footnotes are untouched: no link inside a link.
      for (const anchor of container.querySelectorAll("a")) expect(anchor.querySelector("a")).toBeNull();
      unmount();
    }
    // MCQ Solver is listed on every card (a Student Plan benefit too) and opens its page.
    render(
      <AppProviders>
        <BenefitLinksProvider links={benefitPageLinks()}>
          <PlanCard tier={STUDENT_PLAN_TIERS[0]!} quote={planQuote(STUDENT_PLAN_TIERS[0]!, NO_ADDONS)} chosen={false} onChoose={() => {}} />
        </BenefitLinksProvider>
      </AppProviders>,
    );
    expect(screen.getByRole("link", { name: "MCQ Solver" })).toHaveAttribute("href", "/features/mcq-solver");
  });
});

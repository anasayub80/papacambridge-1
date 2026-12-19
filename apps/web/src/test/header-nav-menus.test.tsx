/**
 * Header navigation, Past Papers and More (owner brief, 18 Dec 2026; saved verbatim at
 * `qa/briefs/header-nav-menus-brief.md`). Past Papers in two columns side by side, Free resources and
 * Premium resources (with a bare crown); More in three, Exam information unchanged, Study resources
 * (Practice/Mock Papers, Revision Notes, the board's library) and Features (Free Features, Premium
 * Features with the crown); the same sections and marks in the phone and tablet sheet. The approved
 * classification and the access rules stay as they are: the menu only groups and labels.
 */
import FreeFeaturesPage from "@/app/free-features/page";
import { freeFeaturesHref, navMenus, premiumFeaturesHref, publicSection, type NavMenu } from "@/components/header/nav-data";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { EXAM_BOARDS, getBoardBySlug } from "@/data/boards";
import { FREE_FEATURES_LEFT_OUT, freeFeatureHref, freeFeatures } from "@/data/free-features";
import { FEATURE_RULES, type FeatureKey } from "@/data/learner-access";
import { COMPARE_ID } from "@/data/plan-comparison";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

const menu = (menus: NavMenu[], id: NavMenu["id"]) => menus.find((entry) => entry.id === id)!;
const shape = (entry: NavMenu) =>
  entry.groups.map((group) => ({
    label: group.label,
    premium: group.premium ?? false,
    items: group.items.map((item) => (item.premium ? `${item.label} (premium)` : item.label)),
    more: group.more?.label,
  }));

function renderHeader() {
  return render(
    <AppProviders>
      <PublicHeader />
    </AppProviders>,
  );
}

describe("the menus' sections", () => {
  it("splits Past Papers into Free resources and Premium resources, on every board", () => {
    for (const board of EXAM_BOARDS) {
      expect(shape(menu(navMenus(board), "papers")), board.slug).toEqual([
        { label: `Free resources · ${board.code}`, premium: false, items: ["Past Papers"], more: undefined },
        {
          label: `Premium resources · ${board.code}`,
          premium: true,
          items: ["Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"],
          more: `All ${board.code} products`,
        },
      ]);
    }
    // No board chosen: the same sections, naming no board.
    expect(menu(navMenus(null), "papers").groups.map((group) => group.label)).toEqual(["Free resources", "Premium resources"]);
  });

  it("follows the approved classification: the free papers are free, the premium ones are products", () => {
    // Unchanged by this brief: past papers free for everyone; products sold on their own (FEATURE_RULES).
    expect(FEATURE_RULES["past-papers"]).toMatchObject({ tier: "free", basis: "owner" });
    expect(FEATURE_RULES["study-packs"]).toMatchObject({ tier: "separate", basis: "owner" });
    const [free, premium] = menu(navMenus(getBoardBySlug("caie"), "/boards/caie/igcse"), "papers").groups;
    expect(free!.items.map((item) => item.href)).toEqual(["/boards/caie/igcse"]);
    const productTypes = new Set(CATALOG_SECTIONS.flatMap((section) => section.types));
    for (const item of premium!.items) {
      const type = new URL(item.href, "https://x.test").searchParams.get("type");
      expect(item.href, item.label).toMatch(/^\/products\?type=[a-z-]+&board=caie$/);
      expect(productTypes.has(type as never), item.label).toBe(true);
    }
    expect(premium!.more!.href).toBe("/products?board=caie");
  });

  it("makes More three columns: Exam information unchanged, Study resources, then Features", () => {
    for (const board of EXAM_BOARDS) {
      expect(shape(menu(navMenus(board), "resources")), board.slug).toEqual([
        { label: `Exam information · ${board.code}`, premium: false, items: ["Syllabus", "Timetable", "Grade Thresholds", "Exam Prep Guidance"], more: undefined },
        { label: `Study resources · ${board.code}`, premium: false, items: ["Practice/Mock Papers", "Revision Notes"], more: `All ${board.code} resources` },
        { label: "Features", premium: false, items: ["Free Features", "Premium Features (premium)"], more: undefined },
      ]);
    }
    const more = menu(navMenus(getBoardBySlug("caie")), "resources");
    expect(more.groups[1]!.items.map((item) => item.href)).toEqual(["/products?type=practice-papers&board=caie", "/products?type=notes-and-books&board=caie"]);
    expect(more.groups[1]!.more!.href).toBe("/boards/caie/resources");
    // No More products column, and MCQ Practice and Flashcards are no longer listed in the menu.
    expect(JSON.stringify(more)).not.toMatch(/More products|MCQ Practice|Flashcards/);
  });

  it("links Premium Features to the plans' comparison on the chosen board, and asks for none when there is none", () => {
    expect(COMPARE_ID).toBe("compare");
    expect(premiumFeaturesHref("caie")).toBe("/pricing?board=caie#compare");
    expect(premiumFeaturesHref(null)).toBe("/pricing#compare");
    expect(menu(navMenus(null), "resources").groups[2]!.items[1]!.href).toBe("/pricing#compare");
    // The plans page renders that section: "Compare Student Plans", every plan benefit from student-plans.ts.
    expect(read("app/pricing/page.tsx")).toContain("<PlanComparisonTable");
    expect(read("components/pricing/plan-comparison.tsx")).toContain("id={COMPARE_ID}");
  });
});

describe("Free Features reaches MCQ Practice and Flashcards", () => {
  // Owner, 18 Dec 2026: Free Features opens a small page listing the free features (replacing /mcq).
  const renderPage = () =>
    render(
      <AppProviders>
        <FreeFeaturesPage />
      </AppProviders>,
    );

  it("opens the Free Features page on the chosen board, from the drawer's data", () => {
    expect(freeFeaturesHref("caie")).toBe("/free-features?board=caie");
    expect(freeFeaturesHref(null)).toBe("/free-features");
    expect(menu(navMenus(getBoardBySlug("edexcel")), "resources").groups[2]!.items[0]).toEqual({ label: "Free Features", href: "/free-features?board=edexcel" });
    expect(menu(navMenus(null), "resources").groups[2]!.items[0]!.href).toBe("/free-features");
    // It is under More, like MCQ Practice.
    expect(publicSection("/free-features")).toBe("resources");
  });

  it("lists Past Papers, MCQ Practice and Flashcards, each a link to its page on the board", async () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Free features" })).toBeInTheDocument();
    const list = within(screen.getByRole("region", { name: "Free features" })).getByRole("list");
    const links = within(list).getAllByRole("link");
    expect(links.map((link) => link.querySelector(".card-link__title")!.textContent)).toEqual(["Past Papers", "MCQ Practice", "Flashcards"]);
    await waitFor(() => expect(within(list).getByRole("link", { name: /^MCQ Practice/ })).toHaveAttribute("href", "/mcq?board=caie"));
    expect(within(list).getByRole("link", { name: /^Flashcards/ })).toHaveAttribute("href", "/learn/flashcards?board=caie");
    expect(within(list).getByRole("link", { name: /^Past Papers/ })).toHaveAttribute("href", "/boards/caie/past-papers");
    // Flashcards live in the learner area: the card says so, plainly.
    expect(within(list).getByRole("link", { name: /^Flashcards/ })).toHaveTextContent("Sign in to open.");
    // The study library's cards and bare icons, no new card style; no price, plan or limit on the page.
    for (const link of links) {
      expect(link).toHaveClass("card-link", "card-link--res");
      expect(link.querySelector("svg.card-link__ic")).toHaveAttribute("aria-hidden", "true");
    }
    expect(document.body.textContent).not.toMatch(/\$\d|per day|daily limit|unlimited|Go\b|Plus\b|Ultra\b/);
  });

  it("keeps the board out of the server's HTML, so it never differs from the first render", () => {
    const html = renderToString(
      <AppProviders>
        <FreeFeaturesPage />
      </AppProviders>,
    );
    expect(html).toContain('href="/mcq"');
    expect(html).toContain('href="/learn/flashcards"');
    expect(html).toContain('href="/boards"');
    expect(html).not.toContain("board=caie");
    expect(freeFeatureHref("past-papers", "edexcel")).toBe("/boards/edexcel/past-papers");
  });

  it("reads the list from the approved free classification: every free rule is listed, covered by an entry, or left out with a reason", () => {
    const free = (Object.keys(FEATURE_RULES) as FeatureKey[]).filter((key) => FEATURE_RULES[key].tier === "free");
    const listed = freeFeatures().flatMap((feature) => [feature.id, ...feature.covers]);
    for (const key of free) expect(listed.includes(key) || Boolean(FREE_FEATURES_LEFT_OUT[key]), key).toBe(true);
    // Nothing listed or covered that isn't free, and nothing both listed and left out.
    for (const key of listed) expect(FEATURE_RULES[key].tier, key).toBe("free");
    for (const key of Object.keys(FREE_FEATURES_LEFT_OUT) as FeatureKey[]) expect(listed, key).not.toContain(key);
    expect(Object.keys(FREE_FEATURES_LEFT_OUT).sort()).toEqual(["annotations", "course-previews", "mistakes", "progress"]);
    // MCQ and past papers by owner direction; Flashcards also marked "Free" on the public topic pages.
    expect(FEATURE_RULES["mcq-solver"]).toMatchObject({ tier: "free", basis: "owner" });
    expect(FEATURE_RULES["past-papers"]).toMatchObject({ tier: "free", basis: "owner" });
    expect(read("app/boards/[board]/[qualification]/[subject]/revision-notes/[topic]/page.tsx")).toContain('sub: "Free · key terms, formulas and diagrams"');
  });

  it("drops a feature whose rule stops being free", async () => {
    vi.resetModules();
    vi.doMock("@/data/learner-access", async (original) => {
      const actual = await original<typeof import("@/data/learner-access")>();
      return { ...actual, FEATURE_RULES: { ...actual.FEATURE_RULES, flashcards: { ...actual.FEATURE_RULES.flashcards, tier: "pro" } } };
    });
    try {
      const fresh = await import("@/data/free-features");
      expect(fresh.freeFeatures().map((feature) => feature.id)).toEqual(["past-papers", "mcq-solver"]);
    } finally {
      vi.doUnmock("@/data/learner-access");
      vi.resetModules();
    }
  });
});

describe("the header drawer", () => {
  it("shows Past Papers' two columns side by side, the crown on Premium resources only, and returns focus on Escape", () => {
    renderHeader();
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const trigger = within(primary).getByRole("button", { name: "Past Papers" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const drawer = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    // The drawer follows its trigger, so Tab walks from the trigger into the columns, left to right.
    expect(trigger.nextElementSibling).toBe(drawer);
    const columns = [...drawer.querySelectorAll(".gh__menu-cols > .gh__menu-col")];
    expect(columns).toHaveLength(2);
    expect(columns.map((column) => column.querySelector(".gh__menu-group")!.textContent)).toEqual(["Free resources · CAIE", "Premium resources · CAIE"]);
    expect(within(drawer).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/boards/caie/past-papers",
      "/products?type=compiled-past-papers&board=caie",
      "/products?type=yearly-solved-papers&board=caie",
      "/products?type=topical-solved-papers&board=caie",
      "/products?type=topical-papers&board=caie",
      "/products?board=caie",
    ]);
    // One bare crown, decorative, beside the Premium resources heading; none on the free column.
    const marks = drawer.querySelectorAll("[data-premium-mark]");
    expect(marks).toHaveLength(1);
    expect(marks[0]!.closest(".gh__menu-group")!.textContent).toBe("Premium resources · CAIE");
    expect(marks[0]).toHaveAttribute("aria-hidden", "true");
    expect(marks[0]!.parentElement!.tagName).toBe("LI");
    expect(columns[0]!.querySelector("[data-premium-mark]")).toBeNull();
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("shows More's three columns with the crown on Premium Features only, its name unchanged", () => {
    renderHeader();
    const trigger = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("button", { name: "More" });
    fireEvent.click(trigger);
    const drawer = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    const columns = [...drawer.querySelectorAll(".gh__menu-cols > .gh__menu-col")];
    expect(columns.map((column) => column.querySelector(".gh__menu-group")!.textContent)).toEqual(["Exam information · CAIE", "Study resources · CAIE", "Features"]);
    expect(within(columns[2] as HTMLElement).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Free Features", "/free-features?board=caie"],
      ["Premium Features", "/pricing?board=caie#compare"],
    ]);
    const marks = drawer.querySelectorAll("[data-premium-mark]");
    expect(marks).toHaveLength(1);
    const premium = within(drawer).getByRole("link", { name: "Premium Features" });
    expect(premium).toContainElement(marks[0] as HTMLElement);
    // The other menus carry no crown.
    for (const id of ["predicted", "courses", "plans"]) expect(document.querySelectorAll(`#gh-menu-${id} [data-premium-mark]`), id).toHaveLength(0);
  });
});

describe("the phone and tablet sheet", () => {
  it("has the same sections, side by side from 720px, and the same crowns", async () => {
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation" });
    const papers = dialog.querySelector<HTMLElement>("details.mnav__menu--papers")!;
    const more = dialog.querySelector<HTMLElement>("details.mnav__menu--resources")!;
    const headings = (details: HTMLElement) => [...details.querySelectorAll(".mnav__group-h")].map((heading) => heading.textContent);
    expect(headings(papers)).toEqual(["Free resources · CAIE", "Premium resources · CAIE"]);
    expect(headings(more)).toEqual(["Exam information · CAIE", "Study resources · CAIE", "Features"]);
    // Columns: a grid of as many columns as groups (site.css, from 720px); one-group menus are unchanged.
    expect(papers.querySelector<HTMLElement>(":scope > .mnav__cols")!.style.getPropertyValue("--cols")).toBe("2");
    expect(more.querySelector<HTMLElement>(":scope > .mnav__cols")!.style.getPropertyValue("--cols")).toBe("3");
    expect(dialog.querySelector("details.mnav__menu--courses .mnav__cols")).toBeNull();
    // Crowns: the Premium resources heading and the Premium Features link, nowhere else.
    const marks = [...dialog.querySelectorAll("[data-premium-mark]")];
    expect(marks).toHaveLength(2);
    expect(marks[0]!.closest(".mnav__group-h")!.textContent).toBe("Premium resources · CAIE");
    expect(marks[1]!.closest("a")).toHaveAttribute("href", "/pricing?board=caie#compare");
    expect(within(more).getByRole("link", { name: "Free Features" })).toHaveAttribute("href", "/free-features?board=caie");
    expect(within(more).getByRole("link", { name: "Premium Features" })).toBeInTheDocument();
    expect(within(more).queryByRole("link", { name: /^MCQ Practice|^Flashcards/ })).toBeNull();
    expect(within(papers).getByRole("link", { name: "All CAIE products" })).toHaveAttribute("href", "/products?board=caie");
  });

  it("shows names only, every level at the menus' own size (owner brief, 19 Dec 2026)", async () => {
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation" });
    // No description line under any link in any menu; the header drawer keeps them.
    expect(dialog.querySelectorAll(".mnav__body small")).toHaveLength(0);
    for (const sub of ["Question papers and mark schemes by year", "Step-by-step solutions to questions, by topic", "Full-length mock papers"]) {
      expect(dialog.textContent, sub).not.toContain(sub);
      expect(document.querySelector(".gh")!.textContent, sub).toContain(sub);
    }
    // Structure, links and crowns are unchanged.
    expect(within(dialog).getByRole("link", { name: "Topical Solved Past Papers" })).toHaveAttribute("href", "/products?type=topical-solved-papers&board=caie");
    expect(dialog.querySelectorAll("[data-premium-mark]")).toHaveLength(2);
    // A crown stays on its label's last word when the 18px names wrap in a narrow column.
    for (const mark of dialog.querySelectorAll("[data-premium-mark]")) expect(mark.parentElement).toHaveClass("premium-glue");
    expect(within(dialog).getByRole("link", { name: "Premium Features" })).toBeInTheDocument();
    expect(read("app/site.css")).toContain(".premium-glue { white-space: nowrap; }");
    // One size, set once on the menus: no menu name, category title, link or "All …" rule sets its own.
    const css = read("app/site.css");
    expect(css).toContain(".mnav__body details { border-bottom: 1px solid var(--line-2); font-size: 18px; line-height: 26px; }");
    const sheetRules = css.match(/[^{}]*\.mnav__(?:body summary|group-h|links|more|plans)[^{]*\{[^}]*\}/g)!;
    expect(sheetRules.length).toBeGreaterThan(6);
    for (const rule of sheetRules) expect(rule.trim(), rule).not.toMatch(/font-size/);
    // Hierarchy by weight, colour and indentation instead.
    expect(css).toMatch(/\.mnav__body summary \{[^}]*font-weight: 500;/);
    expect(css).toContain(".mnav__group-h { display: block; width: fit-content; margin: 8px 0 2px; font-weight: 600; color: var(--muted); }");
    expect(css).toContain(".mnav__group-h + .mnav__links { padding-left: 16px; }");
  });

  it("lays the sheet's columns out only from 720px, with no card, border or gradient", () => {
    const css = read("app/site.css");
    expect(css).toMatch(/@media \(min-width: 720px\) \{\s*\.mnav__cols \{ display: grid; grid-template-columns: repeat\(var\(--cols, 2\), minmax\(0, 1fr\)\);/);
    const mark = css.match(/\.premium-mark \{[^}]*\}/)![0];
    expect(mark).toContain("color: var(--accent-text)");
    expect(mark).not.toMatch(/background|border|gradient|box-shadow|padding/);
  });
});

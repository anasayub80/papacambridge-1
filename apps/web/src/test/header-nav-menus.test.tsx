/**
 * Header navigation, Past Papers and More (owner brief, 18 Dec 2026; saved verbatim at
 * `qa/briefs/header-nav-menus-brief.md`). Past Papers in two columns side by side, Free resources and
 * Premium resources (with a bare crown); More in two, Exam information unchanged and Study resources
 * (Practice/Mock Papers, Revision Notes, the board's library); the same sections and marks in the phone
 * and tablet sheet. More's third column, Features (Free Features, Premium Features), became the top-level
 * Features menu (owner, 19 Dec 2026, `qa/briefs/features-menu-brief.md`), corrected the same day
 * (`qa/briefs/features-menu-correction-brief.md`): the site's tools only, in Free features and Premium
 * features (the crown on its heading), an icon and a name per row, each column ending in its overview
 * page. The approved classification and the access rules stay as they are: the menus only group and label.
 */
import FreeFeaturesPage from "@/app/free-features/page";
import { NAV_ORDER, freeFeaturesHref, navMenus, premiumFeaturesHref, publicSection, type NavMenu } from "@/components/header/nav-data";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { EXAM_BOARDS, getBoardBySlug } from "@/data/boards";
import { FEATURES, feature, featurePagePath, type FeatureId } from "@/data/features/registry";
import { FREE_FEATURES_LEFT_OUT, freeFeatureHref, freeFeatures } from "@/data/free-features";
import { FEATURE_RULES, type FeatureKey } from "@/data/learner-access";
import { COMPARE_ID, COMPARED_NAMES, featurePageHref, planComparison } from "@/data/plan-comparison";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
    items: group.items.map((item) => item.label),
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

  it("makes More two columns: Exam information unchanged and Study resources (Features has its own menu)", () => {
    for (const board of EXAM_BOARDS) {
      expect(shape(menu(navMenus(board), "resources")), board.slug).toEqual([
        { label: `Exam information · ${board.code}`, premium: false, items: ["Syllabus", "Timetable", "Grade Thresholds", "Exam Prep Guidance"], more: undefined },
        { label: `Study resources · ${board.code}`, premium: false, items: ["Practice/Mock Papers", "Revision Notes"], more: `All ${board.code} resources` },
      ]);
    }
    const more = menu(navMenus(getBoardBySlug("caie")), "resources");
    expect(more.groups[1]!.items.map((item) => item.href)).toEqual(["/products?type=practice-papers&board=caie", "/products?type=notes-and-books&board=caie"]);
    expect(more.groups[1]!.more!.href).toBe("/boards/caie/resources");
    // No More products column, and MCQ Practice and Flashcards are no longer listed in the menu.
    expect(JSON.stringify(more)).not.toMatch(/More products|MCQ Practice|Flashcards/);
  });

  it("links Premium Features to its discovery page; the plans' comparison keeps the chosen board", () => {
    expect(COMPARE_ID).toBe("compare");
    expect(premiumFeaturesHref("caie")).toBe("/pricing?board=caie#compare");
    expect(premiumFeaturesHref(null)).toBe("/pricing#compare");
    // Features › "All premium features" opens /features/premium now (owner brief, 19 Dec 2026, Phase 3).
    expect(menu(navMenus(null), "features").groups[1]!.more).toEqual({ label: "All premium features", href: "/features/premium" });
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
    // Features › "All free features" opens /features/free now (owner brief, 19 Dec 2026, Phase 3).
    expect(menu(navMenus(getBoardBySlug("edexcel")), "features").groups[0]!.more).toEqual({ label: "All free features", href: "/features/free" });
    expect(menu(navMenus(null), "features").groups[0]!.more!.href).toBe("/features/free");
    // It is in the Features menu, like MCQ Practice (owner, 19 Dec 2026; under More before).
    expect(publicSection("/free-features")).toBe("features");
    expect(publicSection("/mcq")).toBe("features");
    expect(publicSection("/features/mcq-solver")).toBe("features");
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

  it("shows More's two columns and no crown, Features having left it", () => {
    renderHeader();
    const trigger = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("button", { name: "More" });
    fireEvent.click(trigger);
    const drawer = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    const columns = [...drawer.querySelectorAll(".gh__menu-cols > .gh__menu-col")];
    expect(columns.map((column) => column.querySelector(".gh__menu-group")!.textContent)).toEqual(["Exam information · CAIE", "Study resources · CAIE"]);
    expect(within(drawer).queryByRole("link", { name: /features/i })).toBeNull();
    // Only Past Papers and Features carry crowns.
    for (const id of ["predicted", "courses", "resources", "plans"]) expect(document.querySelectorAll(`#gh-menu-${id} [data-premium-mark]`), id).toHaveLength(0);
  });
});

describe("the Features menu (owner, 19 Dec 2026; corrected the same day)", () => {
  const FREE = ["Flashcards", "MCQ Solver", "Basic Annotation"];
  /** The plan benefits with no public tool: listed once their landing page is live (owner brief, 19 Dec 2026, Phase 2). */
  const PAGE_ONLY = (["ai-instructor", "parent-guardian-dashboard", "ad-free"] as const).filter((id) => featurePagePath(id)).map((id) => feature(id).name);
  const PREMIUM = ["Write Papers Online", "Mark My Answers", "Full Featured Annotation", "Track Your Progress", "Study Assistant", ...PAGE_ONLY];
  /** The products, courses and plan capabilities the correction takes out: each has its own menu, or no page. */
  const NOT_LISTED = /Past Papers$|Compiled|Practice\/Mock|Video Course|Revision Notes|Flash Reveal|AI Usage|AI Reasoning/;
  /** A tool's place in the menu: its live landing page, else the tool. */
  const pageOr = (id: FeatureId, tool: string) => featurePagePath(id) ?? tool;
  const APP = resolve(SRC, "app");
  /** Whether an address opens a page of the app: its segments matched against `app/`, `[param]` folders and `(group)` folders included. */
  const routeExists = (href: string): boolean => {
    const walk = (dir: string, rest: string[]): boolean => {
      const folders = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
      if (folders.filter((name) => /^\(.+\)$/.test(name)).some((name) => walk(resolve(dir, name), rest))) return true;
      if (rest.length === 0) return existsSync(resolve(dir, "page.tsx"));
      const [head, ...tail] = rest;
      if (folders.includes(head!) && walk(resolve(dir, head!), tail)) return true;
      return folders.filter((name) => /^\[[^.]+\]$/.test(name)).some((name) => walk(resolve(dir, name), tail));
    };
    return walk(APP, new URL(href, "https://x.test").pathname.split("/").filter(Boolean));
  };
  const links = (entry: NavMenu) => entry.groups.flatMap((group) => [...group.items, ...(group.more ? [group.more] : [])]);

  it("sits between Courses and More, and More keeps its other groups", () => {
    expect(NAV_ORDER).toEqual(["papers", "predicted", "courses", "features", "resources", "plans"]);
    expect(navMenus(null).map((entry) => entry.label)).toEqual(["Past Papers", "Predicted Papers", "Courses", "Features", "More", "Plans"]);
    expect(menu(navMenus(getBoardBySlug("caie")), "resources").groups.map((group) => group.label)).toEqual(["Exam information · CAIE", "Study resources · CAIE"]);
  });

  it("lists the tools in two columns, Free features and Premium features (the crown on its heading), each ending in its overview page", () => {
    for (const board of [null, ...EXAM_BOARDS]) {
      const at = (label: string) => (board ? `${label} · ${board.code}` : label);
      const features = menu(navMenus(board), "features");
      expect(shape(features), board?.slug).toEqual([
        { label: at("Free features"), premium: false, items: FREE, more: "All free features" },
        { label: at("Premium features"), premium: true, items: PREMIUM, more: "All premium features" },
      ]);
      // Every row has an icon of its own within the menu, and no description.
      const items = features.groups.flatMap((group) => group.items);
      expect(items.every((item) => item.icon && !item.sub)).toBe(true);
      expect(new Set(items.map((item) => item.icon)).size).toBe(items.length);
      // No product or course category, and none of the plan capabilities that are not destinations.
      for (const item of items) expect(item.label).not.toMatch(NOT_LISTED);
    }
  });

  it("keeps products and courses in their own menus, not in Features", () => {
    const menus = navMenus(getBoardBySlug("caie"), "/boards/caie/igcse");
    const features = new Set(links(menu(menus, "features")).map((link) => link.label));
    for (const id of ["papers", "predicted", "courses", "resources", "plans"] as const) {
      for (const link of links(menu(menus, id))) expect(features.has(link.label), `${id}: ${link.label}`).toBe(false);
    }
    expect(menu(menus, "papers").groups[1]!.items.map((item) => item.label)).toContain("Compiled Past Papers");
    expect(menu(menus, "resources").groups[1]!.items.map((item) => item.label)).toEqual(["Practice/Mock Papers", "Revision Notes"]);
  });

  it("reads every row from the approved data: free tools while their rule is free, premium ones from the plan benefits", () => {
    const rows = new Map(planComparison().categories.flatMap((category) => category.rows.map((row) => [row.name, row] as const)));
    const free = new Map(freeFeatures().map((feature) => [feature.id, feature]));
    for (const board of [null, ...EXAM_BOARDS]) {
      const slug = board?.slug ?? null;
      const papers = slug ? `/boards/${slug}/past-papers` : "/boards";
      const [freeColumn, premiumColumn] = menu(navMenus(board), "features").groups;
      // Free: two entries of the Free Features page (MCQ Solver is the plans' and the rule's name for MCQ Practice) and the reader's annotations.
      // MCQ Solver opens its feature landing page, which is live (feature landing pages brief, 19 Dec 2026).
      expect(freeColumn!.items.map((item) => item.href), board?.slug).toEqual([
        pageOr("flashcards", freeFeatureHref("flashcards", slug)),
        "/features/mcq-solver",
        pageOr("basic-annotation", papers),
      ]);
      expect(free.get("mcq-solver")!.title).toBe("MCQ Practice");
      expect(COMPARED_NAMES).toContain("MCQ Solver");
      expect([FEATURE_RULES.flashcards.tier, FEATURE_RULES["mcq-solver"].tier, FEATURE_RULES.annotations.tier, FEATURE_RULES.reader.tier]).toEqual(["free", "free", "free", "free"]);
      for (const item of premiumColumn!.items) {
        // A Student Plan benefit by its name, opening its landing page once live, else the page its
        // comparison row opens; tools used on a paper open the paper selection.
        expect(COMPARED_NAMES, item.label).toContain(item.label);
        const id = FEATURES.find((entry) => entry.name === item.label)!.id;
        const page = rows.get(item.label)!.page;
        expect(item.href, item.label).toBe(pageOr(id, page && page.kind !== "board-past-papers" ? featurePageHref(page, slug) : papers));
      }
    }
    // The Study Assistant has no page of its own: it works inside a paper, note or course.
    expect(rows.get("Study Assistant")!.page).toBeUndefined();
    // A paper is chosen where the Past Papers menu starts (the remembered level's subjects, here).
    const caie = navMenus(getBoardBySlug("caie"), "/boards/caie/igcse");
    const start = menu(caie, "papers").groups[0]!.items[0]!.href;
    const byLabel = new Map(links(menu(caie, "features")).map((link) => [link.label, link.href]));
    for (const id of ["basic-annotation", "write-papers-online", "mark-my-answers", "full-featured-annotation", "study-assistant"] as const) {
      expect(byLabel.get(feature(id).name), id).toBe(pageOr(id, start));
    }
    expect(byLabel.get("Track Your Progress")).toBe(pageOr("track-your-progress", "/learn/progress"));
    // A live feature landing page replaces the tool (feature landing pages brief, 19 Dec 2026).
    expect(byLabel.get("MCQ Solver")).toBe("/features/mcq-solver");
    expect(byLabel.get("Flashcards")).toBe(pageOr("flashcards", "/learn/flashcards?board=caie"));
  });

  it("links every row and both overview pages to a page that exists, on the chosen board", () => {
    for (const board of [null, ...EXAM_BOARDS]) {
      for (const link of links(menu(navMenus(board), "features"))) {
        expect(routeExists(link.href), `${board?.slug} ${link.label} ${link.href}`).toBe(true);
        // The student's own progress has no board in its address, as from its comparison row.
        if (link.label === "Track Your Progress") {
          expect(link.href).toBe(pageOr("track-your-progress", "/learn/progress"));
          continue;
        }
        // A feature landing page has one address for every board; the remembered board goes on with its links.
        if (link.href.startsWith("/features/")) continue;
        if (board) expect(link.href, link.label).toMatch(new RegExp(`(board=${board.slug}(&|#|$))|^/boards/${board.slug}/`));
      }
    }
    expect(routeExists("/no-such-page")).toBe(false);
  });

  it("asks for a board when none is chosen, never picking one", () => {
    const hrefs = links(menu(navMenus(null), "features")).map((link) => link.href);
    expect(hrefs.join(" ")).not.toMatch(/board=|\/boards\/[a-z]/);
    // A paper is chosen from the boards; a landing page or the student's own pages need no board.
    for (const href of hrefs) expect(href, href).toMatch(/^(\/boards|\/features(\/|$)|\/learn\/)/);
  });

  it("drops a free tool whose rule stops being free", async () => {
    vi.resetModules();
    vi.doMock("@/data/learner-access", async (original) => {
      const actual = await original<typeof import("@/data/learner-access")>();
      const rules = actual.FEATURE_RULES;
      return { ...actual, FEATURE_RULES: { ...rules, flashcards: { ...rules.flashcards, tier: "pro" }, annotations: { ...rules.annotations, tier: "pro" } } };
    });
    try {
      const fresh = await import("@/components/header/nav-data");
      const free = fresh.navMenus(null).find((entry) => entry.id === "features")!.groups[0]!;
      expect(free.items.map((item) => item.label)).toEqual(["MCQ Solver"]);
    } finally {
      vi.doUnmock("@/data/learner-access");
      vi.resetModules();
    }
  });

  it("opens on hover where the device can hover", () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(hover: hover)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    try {
      renderHeader();
      const trigger = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("button", { name: "Features" });
      fireEvent.mouseEnter(trigger);
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      expect(document.getElementById("gh-menu-features")).toHaveClass("is-open");
    } finally {
      window.matchMedia = original;
    }
  });

  it("shows two columns side by side, each row a bare icon and its name, the crown on Premium features; Escape returns focus", () => {
    renderHeader();
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const items = [...primary.querySelectorAll(":scope > ul > li > button")].map((button) => button.textContent);
    expect(items).toEqual(["Past Papers", "Predicted Papers", "Courses", "Features", "More", "Plans"]);
    const trigger = within(primary).getByRole("button", { name: "Features" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const drawer = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    // A disclosure: Tab goes from the trigger into the panel.
    expect(trigger.nextElementSibling).toBe(drawer);
    const panel = within(drawer).getByRole("group", { name: "Features" });
    const columns = [...panel.querySelectorAll(".gh__menu-cols > .gh__menu-col")];
    expect(columns.map((column) => column.querySelector(".gh__menu-group")!.textContent)).toEqual(["Free features · CAIE", "Premium features · CAIE"]);
    // The crown: once, on the Premium features heading.
    expect(columns[0]!.querySelector("[data-premium-mark]")).toBeNull();
    expect(panel.querySelectorAll("[data-premium-mark]")).toHaveLength(1);
    expect(columns[1]!.querySelector(".gh__menu-group [data-premium-mark]")).not.toBeNull();
    const rows = columns.flatMap((column) => [...column.querySelectorAll("a.gh__menu-ic")]);
    expect(rows.map((link) => link.textContent)).toEqual([...FREE, ...PREMIUM]);
    for (const link of rows) {
      const icons = link.querySelectorAll("svg.menu-ic");
      expect(icons, link.textContent!).toHaveLength(1);
      expect(icons[0]).toHaveAttribute("aria-hidden", "true");
      expect(link.firstElementChild, link.textContent!).toBe(icons[0]);
    }
    expect(within(panel).getByRole("link", { name: "MCQ Solver" })).toHaveAttribute("href", "/features/mcq-solver");
    expect(within(panel).getByRole("link", { name: "Track Your Progress" })).toHaveAttribute("href", pageOr("track-your-progress", "/learn/progress"));
    // No description lines in this panel.
    expect(panel.querySelectorAll("small")).toHaveLength(0);
    // Each column ends in its overview page, in the accent "All …" style.
    expect(columns.map((column) => [column.querySelector(".gh__menu-more a")!.textContent, column.querySelector(".gh__menu-more a")!.getAttribute("href")])).toEqual([
      ["All free features", "/features/free"],
      ["All premium features", "/features/premium"],
    ]);
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
    expect(document.getElementById("gh-menu-features")).toHaveAttribute("inert");
  });

  it("styles the rows with bare icons only: no tile, fill, border or colour of their own", () => {
    const css = read("app/site.css");
    expect(css).toContain(".gh__menu-col a.gh__menu-ic { display: inline-flex; align-items: center; gap: 12px; }");
    const icon = css.match(/\.menu-ic \{[^}]*\}/)![0];
    expect(icon).not.toMatch(/background|border|color|padding|gradient|shadow/);
    // The drawer's type: 20px names, 18px with the 16px header step; 13px uppercase headings.
    expect(css).toMatch(/\.gh__menu-col a \{[^}]*font-size: 20px;/);
    expect(css).toMatch(/@media \(max-width: 1535px\) \{\s*\.gh \{ --gh-pad: 12px; \}\s*\.gh__link \{[^}]*\}\s*\.gh__menu-col a \{ font-size: 18px; \}/);
    expect(css).toMatch(/\.gh__menu-group \{[^}]*font-size: 13px;[^}]*text-transform: uppercase;/);
    expect(css).not.toContain("gh__menu-foot");
  });

  it("steps the header's links down at wider windows so six menus fit, and hands over to the sheet at 1439px", () => {
    const css = read("app/site.css");
    expect(css).toMatch(/@media \(max-width: 1679px\) \{\s*\.gh \{ --gh-pad: 18px; \}\s*\.gh__link \{ padding: 0 18px; font-size: 18px; \}/);
    expect(css).toMatch(/@media \(max-width: 1535px\) \{\s*\.gh \{ --gh-pad: 12px; \}\s*\.gh__link \{ padding: 0 12px; font-size: 16px; \}/);
    expect(css).toMatch(/@media \(max-width: 1439px\) \{\s*\.gh__nav \{ display: none; \}\s*\.gh__burger \{ display: grid; \}/);
    // Never below the reference's 16px step (the type floor is far below it).
    const sizes = [...css.matchAll(/\.gh__link \{[^}]*font-size: (\d+)px/g)].map((match) => Number(match[1]));
    expect(Math.min(...sizes)).toBe(16);
  });

  it("has a Features section in the phone and tablet sheet, in the same place, names only, the two sections stacked on phones", async () => {
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation" });
    const nav = within(dialog).getByRole("navigation", { name: "Mobile primary navigation" });
    const order = [...nav.querySelectorAll(":scope > details:not(.mnav__menu--account) > summary")].map((summary) => summary.textContent);
    expect(order).toEqual(["Past Papers", "Predicted Papers", "Courses", "Features", "More", "Plans"]);
    const features = nav.querySelector<HTMLElement>("details.mnav__menu--features")!;
    expect([...features.querySelectorAll(".mnav__group-h")].map((heading) => heading.textContent)).toEqual(["Free features · CAIE", "Premium features · CAIE"]);
    expect([...features.querySelectorAll(".mnav__links a")].map((link) => link.textContent)).toEqual([...FREE, ...PREMIUM]);
    // Names only: no icon and no description line.
    expect(features.querySelectorAll("svg.menu-ic, small")).toHaveLength(0);
    // Each section ends in its overview page ("All …", accent, 500).
    expect([...features.querySelectorAll(".mnav__group > a.mnav__more")].map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["All free features", "/features/free"],
      ["All premium features", "/features/premium"],
    ]);
    // The crown once, on the Premium features heading, kept on its last word.
    const marks = features.querySelectorAll("[data-premium-mark]");
    expect(marks).toHaveLength(1);
    expect(marks[0]!.closest(".mnav__group-h")!.textContent).toBe("Premium features · CAIE");
    expect(marks[0]!.parentElement).toHaveClass("premium-glue");
    // Two columns from 720px; stacked below it (site.css), as in Past Papers.
    expect(features.querySelector<HTMLElement>(":scope > .mnav__cols")!.style.getPropertyValue("--cols")).toBe("2");
  });
});

describe("the phone and tablet sheet", () => {
  it("has the same sections, side by side from 720px, and the same crowns", async () => {
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation" });
    const papers = dialog.querySelector<HTMLElement>("details.mnav__menu--papers")!;
    const more = dialog.querySelector<HTMLElement>("details.mnav__menu--resources")!;
    const features = dialog.querySelector<HTMLElement>("details.mnav__menu--features")!;
    const headings = (details: HTMLElement) => [...details.querySelectorAll(".mnav__group-h")].map((heading) => heading.textContent);
    expect(headings(papers)).toEqual(["Free resources · CAIE", "Premium resources · CAIE"]);
    expect(headings(more)).toEqual(["Exam information · CAIE", "Study resources · CAIE"]);
    // Columns: a grid of as many columns as groups (site.css, from 720px); one-group menus are unchanged.
    expect(papers.querySelector<HTMLElement>(":scope > .mnav__cols")!.style.getPropertyValue("--cols")).toBe("2");
    expect(more.querySelector<HTMLElement>(":scope > .mnav__cols")!.style.getPropertyValue("--cols")).toBe("2");
    expect(features.querySelector<HTMLElement>(":scope > .mnav__cols")!.style.getPropertyValue("--cols")).toBe("2");
    expect(dialog.querySelector("details.mnav__menu--courses .mnav__cols")).toBeNull();
    // Crowns: the Premium resources and Premium features headings.
    const marks = [...dialog.querySelectorAll("[data-premium-mark]")];
    expect(marks.map((mark) => mark.closest(".mnav__group-h")!.textContent)).toEqual(["Premium resources · CAIE", "Premium features · CAIE"]);
    expect(more.querySelector("[data-premium-mark]")).toBeNull();
    expect(within(more).queryByRole("link", { name: /^MCQ Practice|^Flashcards|features/i })).toBeNull();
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
    expect(within(dialog).getByRole("link", { name: "All premium features" })).toBeInTheDocument();
    // Names only in the Features section too: the drawer's icons stay out of the sheet.
    expect(dialog.querySelectorAll("svg.menu-ic")).toHaveLength(0);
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

/**
 * Header navigation, Past Papers and More (owner brief, 18 Dec 2026; saved verbatim at
 * `qa/briefs/header-nav-menus-brief.md`). Past Papers in two columns side by side, Free resources and
 * Premium resources (with a bare crown); More in three, Exam information unchanged, Study resources
 * (Practice/Mock Papers, Revision Notes, the board's library) and Features (Free Features, Premium
 * Features with the crown); the same sections and marks in the phone and tablet sheet. The approved
 * classification and the access rules stay as they are: the menu only groups and labels.
 */
import BoardResourcesPage from "@/app/boards/[board]/resources/page";
import { FREE_FEATURES_HREF, navMenus, premiumFeaturesHref, type NavMenu } from "@/components/header/nav-data";
import { PROFILE_GROUPS } from "@/components/header/profile-menu";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { EXAM_BOARDS, getBoardBySlug } from "@/data/boards";
import { FEATURE_RULES } from "@/data/learner-access";
import { COMPARE_ID } from "@/data/plan-comparison";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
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
  it("opens multiple-choice practice, the free page for everyone, with no account needed", () => {
    expect(FREE_FEATURES_HREF).toBe("/mcq");
    expect(FEATURE_RULES["mcq-solver"]).toMatchObject({ tier: "free", basis: "owner" });
    const page = read("app/mcq/page.tsx");
    expect(page).toContain('eyebrow="Free for everyone · no daily limit"');
    expect(page).toContain("No account needed.");
  });

  it("keeps Flashcards one step from More: the board's library card (where it has decks) and the profile menu", async () => {
    // Open question for the owner: no page lists every free feature yet, so Free Features cannot open
    // Flashcards directly. Its rule is unchanged (free, proposed).
    expect(FEATURE_RULES.flashcards.tier).toBe("free");
    const more = menu(navMenus(getBoardBySlug("caie")), "resources");
    expect(more.groups[1]!.more!.href).toBe("/boards/caie/resources");
    render(<AppProviders>{await BoardResourcesPage({ params: Promise.resolve({ board: "caie" }) } as Parameters<typeof BoardResourcesPage>[0])}</AppProviders>);
    expect(screen.getByRole("link", { name: /^Flashcards/ })).toHaveAttribute("href", "/learn/flashcards?board=caie");
    expect(PROFILE_GROUPS.flat().find((link) => link.id === "flashcards")?.href).toBe("/learn/flashcards");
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
      ["Free Features", "/mcq"],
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
    expect(within(more).getByRole("link", { name: "Free Features" })).toHaveAttribute("href", "/mcq");
    expect(within(more).getByRole("link", { name: "Premium Features" })).toBeInTheDocument();
    expect(within(more).queryByRole("link", { name: /^MCQ Practice|^Flashcards/ })).toBeNull();
    expect(within(papers).getByRole("link", { name: "All CAIE products" })).toHaveAttribute("href", "/products?board=caie");
  });

  it("lays the sheet's columns out only from 720px, with no card, border or gradient", () => {
    const css = read("app/site.css");
    expect(css).toMatch(/@media \(min-width: 720px\) \{\s*\.mnav__cols \{ display: grid; grid-template-columns: repeat\(var\(--cols, 2\), minmax\(0, 1fr\)\);/);
    const mark = css.match(/\.premium-mark \{[^}]*\}/)![0];
    expect(mark).toContain("color: var(--accent-text)");
    expect(mark).not.toMatch(/background|border|gradient|box-shadow|padding/);
  });
});

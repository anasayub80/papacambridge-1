import { NAV_ORDER, STUDENT_PLANS_LINK, navMenus, publicSection } from "@/components/header/nav-data";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { mcqReviewHref } from "@/lib/mcq-review";
import { getBoardBySlug } from "@/data/boards";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => nav.pathname,
}));

beforeEach(() => {
  nav.pathname = "/";
  // The header's menus follow the chosen board; nothing is chosen silently (owner brief, 14 Dec 2026).
  window.localStorage.setItem("pc_selected_board", "caie");
});

function renderHeader(pathname: string) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <PublicHeader />
    </AppProviders>,
  );
}

const links = (menu: ReturnType<typeof navMenus>[number]) =>
  menu.groups.flatMap((group) => [...group.items, ...(group.more ? [group.more] : [])]);

// Owner brief, 14 Dec 2026: "Others" is now "More", before Plans, and Plans is last.
// Owner, 15 Dec 2026: Plans is a menu of the board's levels too, so all five are menus.
const NAV_LABELS = ["Past Papers", "Predicted Papers", "Courses", "More", "Plans"];
const CAIE_PLAN_LEVELS = ["O Level", "IGCSE", "AS Level", "A Level", "Both AS & A Level"];

describe("public menus (owner structure, 12 Dec 2026; order and labels 14 Dec 2026)", () => {
  it("has the owner's order: four menus, then Plans last as a menu of the board's plan levels", () => {
    expect(NAV_ORDER).toEqual(["papers", "predicted", "courses", "resources", "plans"]);
    expect(STUDENT_PLANS_LINK).toEqual({ id: "plans", label: "Plans", href: "/pricing" });
    const menus = navMenus(getBoardBySlug("caie"), "/boards/caie/igcse");
    expect(menus.map((menu) => menu.label)).toEqual(NAV_LABELS);
    // The level is chosen here, not on the plans page (owner, 15 Dec 2026): CAIE's five, each opening its plans.
    const plans = menus.find((menu) => menu.id === "plans")!;
    expect(plans.groups[0]!.label).toBe("By level · CAIE");
    expect(plans.groups[0]!.items).toEqual(
      ["o-level", "igcse", "as-level", "a-level", "as-and-a-level"].map((level, i) => ({ label: CAIE_PLAN_LEVELS[i], href: `/pricing?board=caie&level=${level}` })),
    );
    const items = (id: string) => menus.find((menu) => menu.id === id)!.groups.flatMap((group) => group.items.map((item) => item.label));
    // The three resource categories, with no Free or Student Plan groups (owner brief, 14 Dec 2026, "Unified catalogue").
    expect(items("papers")).toEqual(["Past Papers", "Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"]);
    expect(items("predicted")).toEqual(["AS & A Level", "O Level", "IGCSE"]);
    // The owner's three course categories, in the owner's order, then All {board} courses (owner brief, 17 Dec 2026).
    expect(items("courses")).toEqual(["Full Syllabus Video Courses", "Yearly Solved Past Papers Video Courses", "Topical Solved Past Papers Video Courses"]);
    // The owner's four, the study resources, then the catalogue's products beyond the three categories.
    // No standalone Revision Notes section (owner brief, 14 Dec 2026); Revision Notes is the notes product (owner brief, 18 Dec 2026).
    expect(items("resources")).toEqual([
      "Syllabus",
      "Timetable",
      "Grade Thresholds",
      "Exam Prep Guidance",
      "MCQ Practice",
      "Flashcards",
      "Practice/Mock Papers",
      "Revision Notes",
    ]);
    // No menu groups resources as free or paid.
    const groupLabels = menus.flatMap((menu) => menu.groups.map((group) => group.label ?? ""));
    expect(groupLabels.join(" | ")).not.toMatch(/free|student plan|bought separately|paid/i);
    // No user-facing "packs" (owner brief, 14 Dec 2026).
    expect(JSON.stringify(menus)).not.toMatch(/\bpacks?\b/i);
    // No Exam Boards menu: boards are chosen with the board picker. No plan prices in the header.
    expect(menus.some((menu) => /exam boards/i.test(menu.label))).toBe(false);
    expect(JSON.stringify(menus)).not.toMatch(/\$\d/);
    for (const menu of menus) {
      const hrefs = links(menu).map((link) => link.href);
      expect(new Set(hrefs).size, menu.label).toBe(hrefs.length);
    }
  });

  it("opens a real page, a real catalog filter or an honest not-available page for every item", () => {
    const [papers, predicted, courses, resources] = navMenus(getBoardBySlug("edexcel"), "/boards/edexcel/international-gcse");
    const href = (menu: typeof papers, label: string) => links(menu!).find((link) => link.label === label)!.href;
    expect(href(papers, "Past Papers")).toBe("/boards/edexcel/international-gcse");
    expect(href(papers, "Compiled Past Papers")).toBe("/products?type=compiled-past-papers&board=edexcel");
    expect(href(papers, "Yearly Solved Past Papers")).toBe("/products?type=yearly-solved-papers&board=edexcel");
    expect(href(papers, "Topical Solved Past Papers")).toBe("/products?type=topical-solved-papers&board=edexcel");
    expect(href(papers, "Topical Past Papers")).toBe("/boards/edexcel/topical-papers");
    expect(href(papers, "All Edexcel products")).toBe("/products?board=edexcel");
    // One group by category: no Free or Student Plan grouping, and no plan, price or access word.
    expect(papers!.groups).toHaveLength(1);
    expect(papers!.groups[0]!.label).toBe("By category · Edexcel");
    expect(JSON.stringify(papers)).not.toMatch(/free|plan|Pro\b|Premium|price/i);
    // Predicted Papers, courses and products: the chosen board's only, never another board's.
    for (const link of [...links(predicted!), ...links(courses!)]) expect(link.href, link.label).toMatch(/[?&]board=edexcel(&|$)/);
    expect(JSON.stringify([predicted, courses, resources])).not.toMatch(/caie|aqa|ocr|\bib\b/i);
    expect(links(courses!).map((link) => link.href)).toEqual([
      "/courses?category=full-syllabus&board=edexcel",
      "/courses?category=yearly-solved-past-papers&board=edexcel",
      "/courses?category=topical-solved-past-papers&board=edexcel",
      "/courses?board=edexcel",
    ]);
    expect(links(resources!).map((link) => link.href)).toEqual([
      "/boards/edexcel/syllabuses",
      "/boards/edexcel/timetables",
      "/preview/grade-thresholds",
      "/preview/exam-prep-guidance",
      "/mcq",
      // Flashcards on the chosen board: an honest "No flashcards for Edexcel yet" page for now (17 Dec 2026).
      "/learn/flashcards?board=edexcel",
      "/boards/edexcel/resources",
      "/products?type=practice-papers&board=edexcel",
      "/products?type=notes-and-books&board=edexcel",
      "/products?board=edexcel",
    ]);
    // The other products stay reachable here until the owner decides where they live.
    expect(resources!.groups[2]!.label).toBe("More products");
  });

  it("asks for an exam board before any board-specific link, never picking one silently", () => {
    const menus = navMenus(null);
    const hrefs = menus.flatMap((menu) => links(menu).map((link) => link.href));
    expect(hrefs.join(" ")).not.toMatch(/board=|\/boards\/(caie|edexcel|aqa|ocr|ib)\b/);
    expect(menus.find((menu) => menu.id === "predicted")!.groups[0]!.items).toEqual([
      { label: "Choose your exam board", sub: "Predicted papers are listed by board", href: "/boards" },
    ]);
    // The plans page asks for the board first; no level is offered for a board not chosen.
    expect(menus.find((menu) => menu.id === "plans")!.groups[0]!.items).toEqual([
      { label: "Choose your exam board", sub: "Plans are sold for one board and level", href: "/pricing" },
    ]);
    // Another board lists its own levels only.
    const edexcel = navMenus(getBoardBySlug("edexcel")).find((menu) => menu.id === "plans")!;
    for (const link of links(edexcel)) expect(link.href, link.label).toMatch(/^\/pricing\?board=edexcel&level=/);
  });

  it("marks the section a page belongs to", () => {
    for (const path of [
      "/boards/caie",
      "/boards/caie/igcse",
      "/boards/caie/igcse/physics-0625",
      "/boards/caie/igcse/physics-0625/past-papers/2025-mj-42",
      "/boards/caie/past-papers",
      "/boards/caie/igcse/past-papers",
      "/boards/caie/topical-papers",
      "/boards/caie/igcse/topical-papers",
      "/boards/caie/igcse/physics-0625/topical-papers/motion",
    ]) {
      expect(publicSection(path), path).toBe("papers");
    }
    for (const path of [
      "/boards/caie/syllabuses",
      "/boards/caie/timetables",
      "/boards/caie/resources",
      "/boards/caie/igcse/syllabuses",
      // A topic's written note (Phase 1B.4) is a study resource.
      "/boards/caie/igcse/physics-0625/revision-notes/motion",
      "/boards/caie/igcse/physics-0625/syllabus",
      "/mcq",
      "/mcq/caie/igcse/physics-0625",
      "/preview/grade-thresholds",
    ]) {
      expect(publicSection(path), path).toBe("resources");
    }
    expect(publicSection("/courses")).toBe("courses");
    expect(publicSection("/courses/some-course")).toBe("courses");
    expect(publicSection("/pricing")).toBe("plans");
    expect(publicSection("/pro")).toBe("plans");
    expect(publicSection("/products")).toBeNull();
    expect(publicSection("/preview/something-else")).toBeNull();
    expect(publicSection("/")).toBeNull();
    expect(publicSection("/search")).toBeNull();
  });

  it("shows the five menus as buttons, Plans last, in order, underlining the current one", () => {
    renderHeader("/boards/caie/timetables");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const items = [...primary.querySelectorAll(":scope > ul > li > :first-child")];
    expect(items.map((item) => item.textContent)).toEqual(NAV_LABELS);
    for (const label of NAV_LABELS) expect(within(primary).getByRole("button", { name: label })).toBeInTheDocument();
    expect(within(primary).queryByRole("button", { name: /Exam Boards/ })).toBeNull();
    expect(within(primary).queryByRole("link", { name: /PapaCambridge Pro/ })).toBeNull();
    expect(within(primary).getByRole("button", { name: "More" })).toHaveAttribute("aria-current", "true");
    expect(within(primary).getByRole("button", { name: "Past Papers" })).not.toHaveAttribute("aria-current");
  });

  it("opens Plans as a menu of the board's levels, with the gradient icon, current on /pricing (owner, 15 Dec 2026)", () => {
    renderHeader("/pricing");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const plans = within(primary).getByRole("button", { name: "Plans" });
    expect(plans).toHaveAttribute("aria-current", "true");
    expect(plans).toHaveAttribute("aria-expanded", "false");
    // The decorative sparkle filled with the Tickring gradient tokens, then the chevron.
    const icons = plans.querySelectorAll("svg");
    expect(icons).toHaveLength(2);
    expect(icons[0]).toHaveAttribute("aria-hidden", "true");
    expect(icons[0]!.querySelectorAll("stop")).toHaveLength(4);
    expect(icons[0]!.innerHTML).toContain("var(--plans-grad-1)");
    fireEvent.click(plans);
    expect(plans).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("group", { name: "Plans" });
    expect(within(panel).getByText("By level · CAIE")).toBeInTheDocument();
    expect(within(panel).getAllByRole("link").map((link) => link.textContent)).toEqual(CAIE_PLAN_LEVELS);
    expect(within(panel).getByRole("link", { name: "IGCSE" })).toHaveAttribute("href", "/pricing?board=caie&level=igcse");
    // The header never shows plan prices: they live on the plans page.
    expect(document.querySelector("header")!.textContent).not.toMatch(/\$\d/);
  });

  it("opens a full-width drawer right after its trigger, and Escape closes it and returns focus", () => {
    renderHeader("/");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const trigger = within(primary).getByRole("button", { name: "More" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const drawer = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    expect(drawer).toHaveClass("gh__menu", "is-open");
    expect(drawer).not.toHaveAttribute("inert");
    // Tab from the trigger reaches the drawer's links before the next header item.
    expect(trigger.nextElementSibling).toBe(drawer);
    const panel = within(drawer).getByRole("group", { name: "More" });
    expect(within(panel).getByText("More products")).toBeInTheDocument();
    // Study resources: MCQ Practice and the board's library; no standalone Revision Notes (14 Dec 2026).
    expect(within(panel).getByRole("link", { name: /^MCQ Practice/ })).toHaveAttribute("href", "/mcq");
    // Flashcards below it, on the chosen board (owner brief, 17 Dec 2026), then the board's library.
    const flashcards = within(panel).getByRole("link", { name: /^Flashcards/ });
    expect(flashcards).toHaveAttribute("href", "/learn/flashcards?board=caie");
    expect(flashcards).toHaveTextContent("Revise key concepts and test your knowledge");
    expect(within(panel).getByRole("link", { name: "All CAIE resources" })).toHaveAttribute("href", "/boards/caie/resources");
    // The one Revision Notes link is the product's category, never the removed standalone section's pages.
    const notes = within(panel).getAllByRole("link", { name: /^Revision Notes/i });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveAttribute("href", "/products?type=notes-and-books&board=caie");
    expect(notes[0]).toHaveTextContent("Focused notes for the current syllabus");
    for (const link of within(panel).getAllByRole("link")) expect(link.getAttribute("href") ?? "").not.toMatch(/revision-notes/);
    expect(within(panel).getByRole("link", { name: "All CAIE products" })).toHaveAttribute("href", "/products?board=caie");
    // Only one drawer is open; the others are inert.
    expect(document.querySelectorAll(".gh__menu.is-open")).toHaveLength(1);
    expect(document.getElementById("gh-menu-papers")).toHaveAttribute("inert");
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("swaps drawers without closing when another menu opens, and closes when focus moves on", () => {
    renderHeader("/");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const papers = within(primary).getByRole("button", { name: "Past Papers" });
    fireEvent.click(papers);
    const panel = screen.getByRole("group", { name: "Past Papers" });
    expect(within(panel).getByRole("link", { name: /^Past Papers/ })).toHaveAttribute("href", "/boards/caie/past-papers");
    expect(within(panel).getByRole("link", { name: /^Compiled Past Papers/ })).toHaveAttribute("href", "/products?type=compiled-past-papers&board=caie");
    expect(within(panel).getByRole("link", { name: /^Yearly Solved Past Papers/ })).toHaveAttribute("href", "/products?type=yearly-solved-papers&board=caie");
    expect(within(panel).getByRole("link", { name: /^Topical Solved Past Papers/ })).toHaveAttribute("href", "/products?type=topical-solved-papers&board=caie");
    fireEvent.click(within(primary).getByRole("button", { name: "Courses" }));
    expect(document.querySelector("header")).toHaveClass("is-switching");
    expect(papers).toHaveAttribute("aria-expanded", "false");
    const courses = within(primary).getByRole("button", { name: "Courses" });
    expect(courses).toHaveAttribute("aria-expanded", "true");
    within(screen.getByRole("group", { name: "Courses" })).getByRole("link", { name: "All CAIE courses" }).focus();
    act(() => within(primary).getByRole("button", { name: "Plans" }).focus());
    expect(courses).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector("header")).not.toHaveClass("is-switching");
  });

  it("mirrors the order in the phone menu, with Student Plans last, the account section after it and the board picker kept", async () => {
    renderHeader("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation" });
    const nav = within(dialog).getByRole("navigation", { name: "Mobile primary navigation" });
    const rows = [...nav.children].filter((el) => el.matches("details:not(.mnav__menu--account), a")).map((el) => (el.matches("details") ? el.querySelector("summary")!.textContent : el.textContent));
    expect(rows).toEqual(NAV_LABELS);
    // Signed out, the account section offers sign-in; there is no bottom tab bar.
    const account = dialog.querySelector("details.mnav__menu--account")!;
    expect(account.querySelector("summary")!.textContent).toBe("Sign in");
    expect(within(account as HTMLElement).getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(document.querySelector(".lbb, [class*=bottom-nav], [class*=tabbar]")).toBeNull();
    // Plans is a menu here too: the board's levels, each opening its plans.
    const plans = nav.querySelector<HTMLElement>("details.mnav__menu--plans")!;
    expect(plans.querySelector(".plans-ic")).not.toBeNull();
    expect(within(plans).getAllByRole("link").map((link) => link.textContent)).toEqual(CAIE_PLAN_LEVELS);
    expect(within(plans).getByRole("link", { name: "Both AS & A Level" })).toHaveAttribute("href", "/pricing?board=caie&level=as-and-a-level");
    expect(within(dialog).getByRole("link", { name: /^Practice\/Mock Papers/ })).toHaveAttribute("href", "/products?type=practice-papers&board=caie");
expect(within(dialog).getByRole("link", { name: /^Grade Thresholds/ })).toHaveAttribute("href", "/preview/grade-thresholds");
expect(within(dialog).getByRole("link", { name: /^MCQ Practice/ })).toHaveAttribute("href", "/mcq");
expect(within(dialog).queryByRole("link", { name: /PapaCambridge Pro/ })).toBeNull();
expect(dialog.textContent).not.toMatch(/\$\d/);
expect(within(dialog).getByRole("radiogroup", { name: "Exam board" })).toBeInTheDocument();
  });
});

describe("MCQ review links (1B.11E, Q6)", () => {
  it("keep the public pages for guests and open the learner area for signed-in students", () => {
    expect(mcqReviewHref("history", false)).toBe("/mcq/history");
    expect(mcqReviewHref("mistakes", false, "caie/igcse/physics-0625")).toBe("/mcq/mistakes?subject=caie%2Figcse%2Fphysics-0625");
    expect(mcqReviewHref("saved", false)).toBe("/mcq/saved");
    expect(mcqReviewHref("history", true)).toBe("/learn/library?section=history");
    expect(mcqReviewHref("saved", true)).toBe("/learn/library?section=saved");
    expect(mcqReviewHref("mistakes", true)).toBe("/learn/progress?view=mistakes&type=mcq");
    expect(mcqReviewHref("mistakes", true, "caie/igcse/physics-0625")).toBe("/learn/subjects/caie/igcse/physics-0625/progress?view=mistakes&type=mcq");
  });
});

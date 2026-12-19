import { NAV_ORDER, STUDENT_PLANS_LINK, navMenus, publicSection } from "@/components/header/nav-data";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { mcqReviewHref } from "@/lib/mcq-review";
import { getBoardBySlug } from "@/data/boards";
import { FEATURES, featurePagePath } from "@/data/features/registry";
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
// Owner, 15 Dec 2026: Plans is a menu of the board's levels too, so all are menus.
// Owner, 19 Dec 2026: Features joins between Courses and More (`qa/briefs/features-menu-brief.md`).
const NAV_LABELS = ["Past Papers", "Predicted Papers", "Courses", "Features", "More", "Plans"];
const CAIE_PLAN_LEVELS = ["O Level", "IGCSE", "AS Level", "A Level", "Both AS & A Level"];

describe("public menus (owner structure, 12 Dec 2026; order and labels 14 Dec 2026)", () => {
  it("has the owner's order: five menus, then Plans last as a menu of the board's plan levels", () => {
    expect(NAV_ORDER).toEqual(["papers", "predicted", "courses", "features", "resources", "plans"]);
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
    const groups = (id: string) => menus.find((menu) => menu.id === id)!.groups.map((group) => group.label);
    // The resource categories (owner brief, 14 Dec 2026, "Unified catalogue"), in Free and Premium resources
    // since the owner brief of 18 Dec 2026, which replaces the 14 Dec "no Free group" rule.
    expect(items("papers")).toEqual(["Past Papers", "Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"]);
    expect(groups("papers")).toEqual(["Free resources · CAIE", "Premium resources · CAIE"]);
    expect(items("predicted")).toEqual(["AS & A Level", "O Level", "IGCSE"]);
    // The owner's three course categories, in the owner's order, then All {board} courses (owner brief, 17 Dec 2026).
    expect(items("courses")).toEqual(["Full Syllabus Video Courses", "Yearly Solved Past Papers Video Courses", "Topical Solved Past Papers Video Courses"]);
    // The owner's four, then Study resources (owner brief, 18 Dec 2026: MCQ Practice and Flashcards left
    // Study resources, More products is gone). No standalone Revision Notes section (owner brief, 14 Dec
    // 2026); Revision Notes is the notes product (owner brief, 18 Dec 2026). More's Features column became
    // the Features menu (owner, 19 Dec 2026).
    expect(items("resources")).toEqual(["Syllabus", "Timetable", "Grade Thresholds", "Exam Prep Guidance", "Practice/Mock Papers", "Revision Notes"]);
    expect(groups("resources")).toEqual(["Exam information · CAIE", "Study resources · CAIE"]);
    // Features: the site's tools, free and premium (owner, 19 Dec 2026, corrected the same day; header-nav-menus.test.tsx has the detail).
    expect(groups("features")).toEqual(["Free features · CAIE", "Premium features · CAIE"]);
    // Eight tools, and the plan benefits with no public tool once their landing page is live.
    const pageOnly = FEATURES.filter((entry) => ["ai-instructor", "parent-guardian-dashboard", "ad-free"].includes(entry.id) && featurePagePath(entry.id));
    expect(items("features")).toHaveLength(8 + pageOnly.length);
    // Free and premium are the only access words in group labels: no Student Plan, paid or bought-separately groups.
    const groupLabels = menus.flatMap((menu) => menu.groups.map((group) => group.label ?? ""));
    expect(groupLabels.join(" | ")).not.toMatch(/student plan|bought separately|paid/i);
    // No user-facing "packs" (owner brief, 14 Dec 2026).
    expect(JSON.stringify(menus)).not.toMatch(/\bpacks?\b/i);
    // No Exam Boards menu: boards are chosen with the board picker. No plan prices in the header.
    expect(menus.some((menu) => /exam boards/i.test(menu.label))).toBe(false);
    expect(JSON.stringify(menus)).not.toMatch(/\$\d/);
    // No menu repeats a destination, except Features' tools used on a paper (annotation, writing online,
    // marking, the Study Assistant): each opens the paper selection (owner, 19 Dec 2026).
    const papersStart = menus.find((menu) => menu.id === "papers")!.groups[0]!.items[0]!.href;
    for (const menu of menus) {
      const hrefs = links(menu).map((link) => link.href).filter((href) => menu.id !== "features" || href !== papersStart);
      expect(new Set(hrefs).size, menu.label).toBe(hrefs.length);
    }
    // Those without a live landing page yet (a live page takes the tool's place).
    const inPaper = (["basic-annotation", "write-papers-online", "mark-my-answers", "full-featured-annotation", "study-assistant"] as const).filter((id) => !featurePagePath(id));
    expect(links(menus.find((menu) => menu.id === "features")!).filter((link) => link.href === papersStart).map((link) => link.label)).toEqual(
      inPaper.map((id) => FEATURES.find((entry) => entry.id === id)!.name),
    );
  });

  it("opens a real page, a real catalog filter or an honest not-available page for every item", () => {
    const [papers, predicted, courses, features, resources] = navMenus(getBoardBySlug("edexcel"), "/boards/edexcel/international-gcse");
    const href = (menu: typeof papers, label: string) => links(menu!).find((link) => link.label === label)!.href;
    expect(href(papers, "Past Papers")).toBe("/boards/edexcel/international-gcse");
    expect(href(papers, "Compiled Past Papers")).toBe("/products?type=compiled-past-papers&board=edexcel");
    expect(href(papers, "Yearly Solved Past Papers")).toBe("/products?type=yearly-solved-papers&board=edexcel");
    expect(href(papers, "Topical Solved Past Papers")).toBe("/products?type=topical-solved-papers&board=edexcel");
    // A product only (owner, 18 Dec 2026): there are no free topical papers pages.
    expect(href(papers, "Topical Past Papers")).toBe("/products?type=topical-papers&board=edexcel");
    expect(href(papers, "All Edexcel products")).toBe("/products?board=edexcel");
    // Two columns (owner brief, 18 Dec 2026): Free resources, then Premium resources with the products and
    // "All {board} products". No Student Plan, Pro or price word.
    expect(papers!.groups.map((group) => [group.label, group.premium ?? false, group.items.map((item) => item.label), group.more?.label])).toEqual([
      ["Free resources · Edexcel", false, ["Past Papers"], undefined],
      ["Premium resources · Edexcel", true, ["Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"], "All Edexcel products"],
    ]);
    expect(JSON.stringify(papers)).not.toMatch(/plan|Pro\b|price/i);
    // Predicted Papers, courses and products: the chosen board's only, never another board's.
    for (const link of [...links(predicted!), ...links(courses!)]) expect(link.href, link.label).toMatch(/[?&]board=edexcel(&|$)/);
    expect(JSON.stringify([predicted, courses, features, resources])).not.toMatch(/caie|aqa|ocr|\bib\b/i);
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
      "/products?type=practice-papers&board=edexcel",
      "/products?type=notes-and-books&board=edexcel",
      "/boards/edexcel/resources",
    ]);
    // More products is gone (owner brief, 18 Dec 2026); Features left More for its own menu (19 Dec 2026).
    expect(resources!.groups.map((group) => group.label)).toEqual(["Exam information · Edexcel", "Study resources · Edexcel"]);
    // The Features menu's discovery pages (owner brief, 19 Dec 2026, Phase 3): one address for every board.
    expect(features!.groups.map((group) => group.more?.href)).toEqual(["/features/free", "/features/premium"]);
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
      "/preview/grade-thresholds",
    ]) {
      expect(publicSection(path), path).toBe("resources");
    }
    // MCQ Practice and the Free Features page are in the Features menu (owner, 19 Dec 2026).
    for (const path of ["/mcq", "/mcq/caie/igcse/physics-0625", "/free-features"]) expect(publicSection(path), path).toBe("features");
    expect(publicSection("/courses")).toBe("courses");
    expect(publicSection("/courses/some-course")).toBe("courses");
    expect(publicSection("/pricing")).toBe("plans");
    expect(publicSection("/pro")).toBe("plans");
    expect(publicSection("/products")).toBeNull();
    expect(publicSection("/preview/something-else")).toBeNull();
    expect(publicSection("/")).toBeNull();
    expect(publicSection("/search")).toBeNull();
  });

  it("shows the six menus as buttons, Plans last, in order, underlining the current one", () => {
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
    // Two columns: Exam information and Study resources (owner brief, 18 Dec 2026: no More products); the
    // Features column became the Features menu (owner, 19 Dec 2026).
    expect([...panel.querySelectorAll(".gh__menu-group")].map((heading) => heading.textContent)).toEqual(["Exam information · CAIE", "Study resources · CAIE"]);
    expect(within(panel).queryByText("More products")).toBeNull();
    // MCQ Solver, Flashcards and the two features pages are in the Features menu, not here.
    for (const name of [/^MCQ (Practice|Solver)/, /^Flashcards/, /Free Features|free features/, /Premium Features|premium features/]) {
      expect(within(panel).queryByRole("link", { name })).toBeNull();
    }
    expect(within(panel).getByRole("link", { name: "All CAIE resources" })).toHaveAttribute("href", "/boards/caie/resources");
    // The one Revision Notes link is the product's category, never the removed standalone section's pages.
    const notes = within(panel).getAllByRole("link", { name: /^Revision Notes/i });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveAttribute("href", "/products?type=notes-and-books&board=caie");
    expect(notes[0]).toHaveTextContent("Focused notes for the current syllabus");
    for (const link of within(panel).getAllByRole("link")) expect(link.getAttribute("href") ?? "").not.toMatch(/revision-notes/);
    expect(within(panel).queryByRole("link", { name: "All CAIE products" })).toBeNull();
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
    // Practice/Mock Papers is in More › Study resources only (Features lists tools, not products: owner, 19 Dec 2026).
    expect(within(dialog).getAllByRole("link", { name: /^Practice\/Mock Papers/ }).map((link) => link.getAttribute("href"))).toEqual(["/products?type=practice-papers&board=caie"]);
    expect(within(dialog).getByRole("link", { name: /^Grade Thresholds/ })).toHaveAttribute("href", "/preview/grade-thresholds");
    // MCQ Solver and the Free Features page are in the Features section (owner, 19 Dec 2026), not in More.
    const features = nav.querySelector<HTMLElement>("details.mnav__menu--features")!;
    expect(within(features).getByRole("link", { name: "MCQ Solver" })).toHaveAttribute("href", "/features/mcq-solver");
    expect(within(features).getByRole("link", { name: "All free features" })).toHaveAttribute("href", "/features/free");
    expect(within(nav.querySelector<HTMLElement>("details.mnav__menu--resources")!).queryByRole("link", { name: /^MCQ (Practice|Solver)|free features/i })).toBeNull();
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

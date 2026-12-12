import { NAV_ORDER, STUDENT_PLANS_LINK, navMenus, publicSection } from "@/components/header/nav-data";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { mcqReviewHref } from "@/lib/mcq-review";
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

// The owner shortened two header labels (12 Dec 2026): "Plans" (the Student Plans) and "Others".
const NAV_LABELS = ["Past Papers", "Predicted Papers", "Courses", "Plans", "Others"];
const MENU_LABELS = ["Past Papers", "Predicted Papers", "Courses", "Others"];

describe("public menus (owner structure, 12 Dec 2026)", () => {
  it("has the owner's order: four menus and Student Plans as a plain link to the plans page", () => {
    expect(NAV_ORDER).toEqual(["papers", "predicted", "courses", "plans", "resources"]);
    expect(STUDENT_PLANS_LINK).toEqual({ id: "plans", label: "Plans", href: "/pricing" });
    const menus = navMenus("caie", "CAIE", "/boards/caie/igcse");
    expect(menus.map((menu) => menu.label)).toEqual(MENU_LABELS);
    const items = (id: string) => menus.find((menu) => menu.id === id)!.groups.flatMap((group) => group.items.map((item) => item.label));
    expect(items("papers")).toEqual([
      "Yearly Past Papers",
      "Topical Past Papers",
      "Yearly Solved Past Papers",
      "Topical Solved Past Papers",
      "Mocks / Practice Papers",
    ]);
    expect(items("predicted")).toEqual(["AS & A Level", "O Level", "IGCSE"]);
    expect(items("courses")).toEqual(["Full Syllabus Video Courses", "Topical Past Papers Video Courses", "Yearly Past Papers Video Courses"]);
    // The owner's four, then the free resources and study packs the earlier Resources menu linked.
    expect(items("resources")).toEqual([
      "Syllabus",
      "Timetable",
      "Grade Thresholds",
      "Exam Prep Guidance",
      "Revision Notes",
      "MCQ Practice",
      "Solved Past Paper Packs",
      "Topical and Practice Packs",
      "Notes and Books",
    ]);
    // No Exam Boards menu: boards are chosen with the board picker. No plan prices in the header.
    expect(menus.some((menu) => /exam boards/i.test(menu.label))).toBe(false);
    expect(JSON.stringify(menus)).not.toMatch(/\$\d/);
    for (const menu of menus) {
      const hrefs = links(menu).map((link) => link.href);
      expect(new Set(hrefs).size, menu.label).toBe(hrefs.length);
    }
  });

  it("opens a real page, a real catalog filter or an honest not-available page for every item", () => {
    const [papers, predicted, courses, resources] = navMenus("edexcel", "Edexcel", "/boards/edexcel/international-gcse");
    const href = (menu: typeof papers, label: string) => links(menu!).find((link) => link.label === label)!.href;
    expect(href(papers, "Yearly Past Papers")).toBe("/boards/edexcel/international-gcse");
    expect(href(papers, "Topical Past Papers")).toBe("/boards/edexcel/topical-papers");
    expect(href(papers, "Yearly Solved Past Papers")).toBe("/preview/yearly-solved-papers");
    expect(href(papers, "Topical Solved Past Papers")).toBe("/preview/topical-solved-papers");
    expect(href(papers, "Mocks / Practice Papers")).toBe("/preview/mock-papers");
    // Free papers are never labelled with a plan; the solved ones name the plans that include them.
    const [free, planned] = papers!.groups;
    expect(free!.label).toBe("Free · Edexcel");
    expect(JSON.stringify(free)).not.toMatch(/plan|Pro|Premium|price/i);
    expect(planned!.label).toBe("With a Student Plan");
    expect(planned!.items.map((item) => item.sub)).toEqual(["Premium plan", "Pro and Premium plans", "Premium plan"]);
    // Predicted Papers: the CAIE study-pack catalog, filtered by qualification, and all of them.
    expect(links(predicted!).map((link) => link.href)).toEqual([
      "/products?type=predicted-papers&board=caie&qualification=as-a-level",
      "/products?type=predicted-papers&board=caie&qualification=o-level",
      "/products?type=predicted-papers&board=caie&qualification=igcse",
      "/products?type=predicted-papers",
    ]);
    expect(links(courses!).map((link) => link.href)).toEqual([
      "/courses?category=full-syllabus",
      "/courses?category=topical-past-papers",
      "/courses?category=past-paper-solving",
      "/courses",
    ]);
    expect(links(resources!).map((link) => link.href)).toEqual([
      "/boards/edexcel/syllabuses",
      "/boards/edexcel/timetables",
      "/preview/grade-thresholds",
      "/preview/exam-prep-guidance",
      "/boards/edexcel/revision-notes",
      "/mcq",
      "/boards/edexcel/resources",
      "/products?type=solved-papers",
      "/products?type=topical-papers",
      "/products?type=notes-and-books",
      "/products",
    ]);
    // Study packs are bought separately and never confused with a plan's solved papers.
    expect(resources!.groups[2]!.label).toBe("Study packs · bought separately");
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
      "/preview/yearly-solved-papers",
      "/preview/mock-papers",
    ]) {
      expect(publicSection(path), path).toBe("papers");
    }
    for (const path of [
      "/boards/caie/revision-notes",
      "/boards/caie/syllabuses",
      "/boards/caie/timetables",
      "/boards/caie/resources",
      "/boards/caie/igcse/revision-notes",
      "/boards/caie/igcse/syllabuses",
      "/boards/caie/igcse/physics-0625/revision-notes",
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

  it("shows the four menus as buttons and Student Plans as a link, in order, underlining the current one", () => {
    renderHeader("/boards/caie/timetables");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const items = [...primary.querySelectorAll(":scope > ul > li > :first-child")];
    expect(items.map((item) => item.textContent)).toEqual(NAV_LABELS);
    for (const label of MENU_LABELS) expect(within(primary).getByRole("button", { name: label })).toBeInTheDocument();
    expect(within(primary).queryByRole("button", { name: /Exam Boards|Plans/ })).toBeNull();
    expect(within(primary).queryByRole("link", { name: /PapaCambridge Pro/ })).toBeNull();
    expect(within(primary).getByRole("button", { name: "Others" })).toHaveAttribute("aria-current", "true");
    expect(within(primary).getByRole("button", { name: "Past Papers" })).not.toHaveAttribute("aria-current");
  });

  it("sends Student Plans straight to the plans page: no menu, no chevron, current on /pricing", () => {
    renderHeader("/pricing");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const plans = within(primary).getByRole("link", { name: "Plans" });
    expect(plans).toHaveAttribute("href", "/pricing");
    expect(plans).toHaveAttribute("aria-current", "page");
    expect(plans).not.toHaveAttribute("aria-expanded");
    expect(plans.querySelector("svg")).toBeNull();
    fireEvent.click(plans);
    expect(screen.queryByRole("group", { name: "Plans" })).toBeNull();
    // The header never shows plan prices: they live on the plans page.
    expect(document.querySelector("header")!.textContent).not.toMatch(/\$\d/);
  });

  it("opens a full-width drawer right after its trigger, and Escape closes it and returns focus", () => {
    renderHeader("/");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const trigger = within(primary).getByRole("button", { name: "Others" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const drawer = document.getElementById(trigger.getAttribute("aria-controls")!)!;
    expect(drawer).toHaveClass("gh__menu", "is-open");
    expect(drawer).not.toHaveAttribute("inert");
    // Tab from the trigger reaches the drawer's links before the next header item.
    expect(trigger.nextElementSibling).toBe(drawer);
    const panel = within(drawer).getByRole("group", { name: "Others" });
    expect(within(panel).getByText("Study packs · bought separately")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /^Revision Notes/ })).toHaveAttribute("href", "/boards/caie/revision-notes");
    expect(within(panel).getByRole("link", { name: "All study packs" })).toHaveAttribute("href", "/products");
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
    expect(within(panel).getByRole("link", { name: /^Yearly Past Papers/ })).toHaveAttribute("href", "/boards/caie/past-papers");
    expect(within(panel).getByRole("link", { name: /^Topical Solved Past Papers/ })).toHaveAttribute("href", "/preview/topical-solved-papers");
    fireEvent.click(within(primary).getByRole("button", { name: "Courses" }));
    expect(document.querySelector("header")).toHaveClass("is-switching");
    expect(papers).toHaveAttribute("aria-expanded", "false");
    const courses = within(primary).getByRole("button", { name: "Courses" });
    expect(courses).toHaveAttribute("aria-expanded", "true");
    within(screen.getByRole("group", { name: "Courses" })).getByRole("link", { name: "All courses" }).focus();
    act(() => within(primary).getByRole("link", { name: "Plans" }).focus());
    expect(courses).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector("header")).not.toHaveClass("is-switching");
  });

  it("mirrors the order in the phone menu, with Student Plans as a plain row and the board picker kept", async () => {
    renderHeader("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation" });
    const nav = within(dialog).getByRole("navigation", { name: "Mobile primary navigation" });
    const rows = [...nav.children].filter((el) => el.matches("details, a")).map((el) => (el.matches("details") ? el.querySelector("summary")!.textContent : el.textContent));
    expect(rows).toEqual(NAV_LABELS);
    expect(within(nav).getByRole("link", { name: "Plans" })).toHaveAttribute("href", "/pricing");
    expect(within(dialog).getByRole("link", { name: /^Mocks \/ Practice Papers/ })).toHaveAttribute("href", "/preview/mock-papers");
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

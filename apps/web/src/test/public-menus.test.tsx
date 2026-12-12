import { navMenus, publicSection } from "@/components/header/nav-data";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { EXAM_BOARDS } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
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

const links = (menu: ReturnType<typeof navMenus>[number]) => [
  ...menu.groups.flatMap((group) => [...group.items, ...(group.more ? [group.more] : [])]),
  ...(menu.more ? [menu.more] : []),
];

describe("public menus (1B.11E)", () => {
  it("has two menus: Exam Boards with every qualification as a link, and Resources (Courses folded in)", () => {
    const menus = navMenus("caie", "CAIE");
    expect(menus.map((menu) => menu.label)).toEqual(["Exam Boards", "Resources"]);
    const [boards, resources] = menus;
    // One column per board, headed by a link to the board, listing each qualification.
    expect(boards!.groups.map((group) => group.label)).toEqual(EXAM_BOARDS.map((board) => board.code));
    for (const board of EXAM_BOARDS) {
      const group = boards!.groups.find((g) => g.label === board.code)!;
      expect(group.href).toBe(`/boards/${board.slug}`);
      expect(group.items.map((item) => item.href)).toEqual(getQualifications(board.slug).map((q) => `/boards/${board.slug}/${q.slug}`));
    }
    expect(boards!.more).toEqual({ label: "All exam boards", href: "/boards" });

    // Free study resources for the chosen board, apart from what is sold separately.
    const [free, paid] = resources!.groups;
    expect(free!.label).toBe("Study resources · CAIE");
    expect(free!.items.map((item) => item.label)).toEqual(["Revision notes", "Topical past papers", "MCQ practice", "Syllabuses", "Exam timetables"]);
    expect(free!.more).toEqual({ label: "All CAIE resources", href: "/boards/caie/resources" });
    expect(paid!.label).toBe("Study packs and courses");
    expect(paid!.items.map((item) => item.href)).toEqual([
      "/courses",
      "/products?type=predicted-papers",
      "/products?type=solved-papers",
      "/products?type=topical-papers",
      "/products?type=notes-and-books",
    ]);
    // Free topical PDFs are never confused with the packs sold separately or Pro questions.
    const topical = free!.items.find((item) => item.label === "Topical past papers")!;
    const packs = paid!.items.find((item) => item.label === "Topical and practice packs")!;
    expect(topical.href).toBe("/boards/caie/topical-papers");
    expect(packs.sub).toMatch(/Bought separately/);
    expect(JSON.stringify(free)).not.toMatch(/\bPro\b|interactive|price|bought/i);
    // Every destination appears once.
    const hrefs = links(resources!).map((link) => link.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("marks the section a page belongs to, not every board page as Past Papers", () => {
    expect(publicSection("/boards")).toBe("boards");
    expect(publicSection("/boards/caie")).toBe("papers");
    expect(publicSection("/boards/caie/igcse")).toBe("papers");
    expect(publicSection("/boards/caie/igcse/physics-0625")).toBe("papers");
    expect(publicSection("/boards/caie/igcse/physics-0625/past-papers/2025-mj-42")).toBe("papers");
    for (const path of [
      "/boards/caie/revision-notes",
      "/boards/caie/topical-papers",
      "/boards/caie/syllabuses",
      "/boards/caie/timetables",
      "/boards/caie/resources",
      "/boards/caie/igcse/physics-0625/revision-notes",
      "/boards/caie/igcse/physics-0625/topical-papers/motion",
      "/boards/caie/igcse/physics-0625/syllabus",
      "/mcq",
      "/mcq/caie/igcse/physics-0625",
      "/courses",
      "/products/some-pack",
    ]) {
      expect(publicSection(path), path).toBe("resources");
    }
    expect(publicSection("/pro")).toBe("pro");
    expect(publicSection("/")).toBeNull();
    expect(publicSection("/search")).toBeNull();
  });

  it("underlines Resources, not Past Papers, on a revision notes page", () => {
    renderHeader("/boards/caie/revision-notes");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(primary).getByRole("link", { name: "Past Papers" })).not.toHaveAttribute("aria-current");
    expect(within(primary).getByRole("button", { name: "Resources" })).toHaveAttribute("aria-current", "true");
    expect(within(primary).queryByRole("button", { name: "Courses" })).toBeNull();
  });

  it("opens Exam Boards as a compact panel of qualification links, and Escape returns focus", () => {
    renderHeader("/boards/caie/igcse/physics-0625/past-papers");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(primary).getByRole("link", { name: "Past Papers" })).toHaveAttribute("aria-current", "page");
    const trigger = within(primary).getByRole("button", { name: "Exam Boards" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("group", { name: "Exam Boards" });
    expect(within(panel).getByRole("link", { name: "CAIE" })).toHaveAttribute("href", "/boards/caie");
    expect(within(panel).getByRole("link", { name: "O Level" })).toHaveAttribute("href", "/boards/caie/o-level");
    expect(within(panel).getByRole("link", { name: "Advanced Higher" })).toHaveAttribute("href", "/boards/sqa/advanced-higher");
    expect(within(panel).getByRole("link", { name: /All exam boards/ })).toHaveAttribute("href", "/boards");
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("puts the open panel right after its trigger, and closes it when focus moves on", () => {
    renderHeader("/");
    const primary = screen.getByRole("navigation", { name: "Primary navigation" });
    const trigger = within(primary).getByRole("button", { name: "Resources" });
    fireEvent.click(trigger);
    // Tab from the trigger reaches the panel's links before the next header item.
    const panel = screen.getByRole("group", { name: "Resources" });
    expect(trigger.nextElementSibling).toContainElement(panel);
    within(panel).getByRole("link", { name: /^Revision notes/ }).focus();
    act(() => within(primary).getByRole("link", { name: "Past Papers" }).focus());
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("lists free resources apart from study packs and courses in the Resources panel", () => {
    renderHeader("/");
    fireEvent.click(screen.getByRole("button", { name: "Resources" }));
    const panel = screen.getByRole("group", { name: "Resources" });
    expect(within(panel).getByText("Study resources · CAIE")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /^Topical past papers/ })).toHaveAttribute("href", "/boards/caie/topical-papers");
    expect(within(panel).getByRole("link", { name: /^Courses/ })).toHaveAttribute("href", "/courses");
    expect(within(panel).getByRole("link", { name: /^Topical and practice packs/ })).toHaveAttribute("href", "/products?type=topical-papers");
    expect(within(panel).getByRole("link", { name: "All study packs" })).toHaveAttribute("href", "/products");
  });

  it("groups the phone menu the same way, without a Courses menu", async () => {
    renderHeader("/");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation" });
    const summaries = [...dialog.querySelectorAll("summary")].map((summary) => summary.textContent);
    expect(summaries).toEqual(["Exam Boards", "Resources"]);
    expect(within(dialog).getByRole("link", { name: "MYP" })).toHaveAttribute("href", "/boards/ib/myp");
    expect(within(dialog).getByRole("link", { name: "All exam boards" })).toHaveAttribute("href", "/boards");
    expect(within(dialog).getByText("Study packs and courses")).toBeInTheDocument();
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

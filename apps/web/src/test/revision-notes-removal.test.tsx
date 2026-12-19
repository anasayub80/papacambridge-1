import QualificationPage, { generateStaticParams as qualificationParams } from "@/app/boards/[board]/[qualification]/page";
import SubjectPage, { generateStaticParams as subjectParams } from "@/app/boards/[board]/[qualification]/[subject]/page";
import { PublicFooter } from "@/components/footer/public-footer";
import { navMenus } from "@/components/header/nav-data";
import { PublicHeader } from "@/components/header/public-header";
import { ResourcesOverviewSection } from "@/components/home/resources-overview";
import { AppProviders } from "@/components/providers";
import { runSyntheticSearch } from "@/components/search/search-engine";
import { searchExamples } from "@/components/search/search-shared";
import { BOARD_SLUGS, EXAM_BOARDS, getBoardBySlug } from "@/data/boards";
import { getAllSubjects, getSubject } from "@/data/curriculum";
import { OWNED_PRODUCTS } from "@/data/library-fixtures";
import { getProduct } from "@/data/products";
import { FREE_DETAILS } from "@/data/pro";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { EDUCATIONAL_RESOURCES } from "@/data/synthetic-catalog";
import { topicNote } from "@/data/topic-notes";
import { boardSwitchHref } from "@/lib/board-switch";
import { previewRedirect } from "@/lib/preview-redirects";
import { BROWSE_RESOURCES, routes } from "@/lib/routes";
import { courseLessons, getCourse } from "@/data/courses";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Owner brief, 14 Dec 2026, "Remove the Standalone Revision Notes Section": there is no separate
 * Revision Notes resource section. The only notes product, Premium Notes/Books then, is named Revision
 * Notes since the owner brief of 18 Dec 2026 (data/revision-notes-product.ts): its one menu item, footer
 * link and category open the product category (`/products?type=notes-and-books`), never a notes section.
 * The topic revision notes of Phase 1B.4 are a separate feature and stay (owner, 14 Dec 2026).
 */

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

beforeEach(() => {
  nav.pathname = "/";
  window.localStorage.setItem("pc_selected_board", "caie");
});

// A link or label named like the standalone section. The product's own item has that name since 18 Dec
// 2026, so a link counts as the section unless it opens the product category.
const STANDALONE = /^revision[ -]notes/i;
const PRODUCT_CATEGORY = /^\/products\?type=notes-and-books(&|$)/;
const isSection = (label: string, href: string) => href.includes("revision-notes") || (STANDALONE.test(label) && !PRODUCT_CATEGORY.test(href));
const sectionLinks = (links: readonly HTMLElement[]) =>
  links.filter((link) => isSection(link.textContent?.trim() ?? "", link.getAttribute("href") ?? ""));
const APP = join(process.cwd(), "src/app/boards/[board]");

describe("no standalone Revision Notes in navigation", () => {
  it("leaves it out of the More menu on every board, keeping the other items in place", () => {
    for (const board of [null, ...EXAM_BOARDS]) {
      const more = navMenus(board).find((menu) => menu.id === "resources")!;
      const items = more.groups.flatMap((group) => [...group.items, ...(group.more ? [group.more] : [])]);
      expect(items.filter((item) => isSection(item.label, item.href))).toEqual([]);
      // Every column still has items: no empty column where the link was.
      for (const group of more.groups) expect(group.items.length, group.label).toBeGreaterThan(0);
      // Owner brief, 18 Dec 2026: Study resources holds the two products. Its Features column became the
      // top-level Features menu (owner, 19 Dec 2026).
      expect(more.groups.map((group) => group.items.map((item) => item.label))).toEqual([
        ["Syllabus", "Timetable", "Grade Thresholds", "Exam Prep Guidance"],
        ["Practice/Mock Papers", "Revision Notes"],
      ]);
      // Features lists the notes product too, opening the same category, never a notes section.
      const features = navMenus(board).find((menu) => menu.id === "features")!;
      const notes = features.groups.flatMap((group) => group.items).filter((item) => STANDALONE.test(item.label));
      expect(notes.map((item) => item.href)).toEqual([board ? `/products?type=notes-and-books&board=${board.slug}` : "/products?type=notes-and-books"]);
    }
  });

  it("keeps the notes product, now Revision Notes, under Study resources, with its own catalogue category", () => {
    const more = navMenus(getBoardBySlug("caie")).find((menu) => menu.id === "resources")!;
    // More products is gone (owner brief, 18 Dec 2026): Revision Notes is in Study resources.
    const products = more.groups.find((group) => group.label === "Study resources · CAIE")!;
    expect(products.items.find((item) => item.label === "Revision Notes")).toEqual({
      label: "Revision Notes",
      sub: "Focused notes for the current syllabus",
      href: "/products?type=notes-and-books&board=caie",
    });
    expect(CATALOG_SECTIONS.find((section) => section.id === "notes-and-books")).toMatchObject({ title: "Revision Notes", types: ["notes-and-books"] });
    const product = getProduct("caie-igcse-mathematics-0580-notes-and-books");
    expect(product).toMatchObject({ type: "notes-and-books", title: "Mathematics 0580 Revision Notes" });
  });

  it("shows no Revision Notes link in the desktop drawer or the phone menu", async () => {
    render(
      <AppProviders>
        <PublicHeader />
      </AppProviders>,
    );
    const trigger = within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("button", { name: "More" });
    fireEvent.click(trigger);
    const drawer = within(document.getElementById(trigger.getAttribute("aria-controls")!)!);
    expect(sectionLinks(drawer.getAllByRole("link"))).toEqual([]);
    expect(drawer.getByRole("link", { name: /^Practice\/Mock Papers/ })).toBeInTheDocument();
    expect(drawer.getByRole("link", { name: /^Revision Notes/ })).toHaveAttribute("href", "/products?type=notes-and-books&board=caie");

    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Navigation" }));
    expect(sectionLinks(dialog.getAllByRole("link"))).toEqual([]);
    for (const link of dialog.getAllByRole("link")) expect(link.getAttribute("href") ?? "").not.toMatch(/revision-notes/);
    // Two: More › Study resources and Features › Study resources (19 Dec 2026), both the product category.
    const notes = dialog.getAllByRole("link", { name: /^Revision Notes/ });
    expect(notes).toHaveLength(2);
    for (const link of notes) expect(link).toHaveAttribute("href", "/products?type=notes-and-books&board=caie");
  });

  it("leaves it out of the footer, the homepage study library and the search examples", () => {
    render(
      <AppProviders>
        <ResourcesOverviewSection />
        <PublicFooter />
      </AppProviders>,
    );
    expect(sectionLinks(screen.getAllByRole("link"))).toEqual([]);
    for (const link of screen.getAllByRole("link")) expect(link.getAttribute("href") ?? "").not.toMatch(/revision-notes/);
    expect(EDUCATIONAL_RESOURCES.map((item) => item.title)).toEqual(["Past Papers", "Syllabuses", "Exam Timetables"]);
    expect(within(screen.getByRole("list", { name: "CAIE study library" })).getAllByRole("listitem")).toHaveLength(3);
    // The word examples return something on every board ("Revision notes" returned nothing).
    for (const board of EXAM_BOARDS) {
      const examples = searchExamples(board);
      expect(examples.filter((example) => /notes/i.test(example)), board.slug).toEqual([]);
      for (const example of examples.filter((example) => /^[A-Z][a-z]+$/.test(example))) {
        expect(runSyntheticSearch({ query: example, board: board.slug, kind: "all", limit: 5 }).length, `${board.slug}: ${example}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("no standalone Revision Notes pages", () => {
  it("has no board, level or subject list of notes", () => {
    // No free topical papers either (owner, 18 Dec 2026).
    expect(BROWSE_RESOURCES).toEqual(["past-papers", "syllabuses"]);
    expect(existsSync(join(APP, "revision-notes"))).toBe(false);
    expect(existsSync(join(APP, "[qualification]/revision-notes"))).toBe(false);
    expect(existsSync(join(APP, "[qualification]/[subject]/revision-notes/page.tsx"))).toBe(false);
    for (const subject of getAllSubjects()) expect(subject.resources as readonly string[], subject.slug).not.toContain("revision-notes");
  });

  it("returns the ordinary 404 at the old level and subject addresses", async () => {
    // /boards/caie/revision-notes and /boards/caie/igcse/revision-notes now fall to the level and
    // subject routes, which build no such page and 404 for it.
    for (const board of BOARD_SLUGS) {
      expect(qualificationParams().filter((params) => params.board === board).map((params) => params.qualification)).not.toContain("revision-notes");
    }
    expect(subjectParams().some((params) => params.subject === "revision-notes")).toBe(false);
    await expect(QualificationPage({ params: Promise.resolve({ board: "caie", qualification: "revision-notes" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(
      SubjectPage({ params: Promise.resolve({ board: "caie", qualification: "igcse", subject: "revision-notes" }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("sends old preview links where the section was listed, never to the Revision Notes product", () => {
    expect(previewRedirect(["boards", "caie", "revision-notes"])).toBe(routes.boardResources("caie"));
    expect(previewRedirect(["boards", "ib", "notes"])).toBe(routes.boardResources("ib"));
    expect(previewRedirect(["boards", "caie", "igcse", "physics-0625", "revision-notes"])).toBe(routes.subject("caie", "igcse", "physics-0625"));
    expect(previewRedirect(["boards", "caie", "igcse", "not-a-subject", "revision-notes"])).toBeNull();
    for (const target of [previewRedirect(["boards", "caie", "revision-notes"]), previewRedirect(["boards", "caie", "igcse", "physics-0625", "revision-notes"])]) {
      expect(target).not.toMatch(/notes-and-books|revision-notes/);
    }
    // Switching boards from a written topic note lands on the level, not a list of notes.
    expect(boardSwitchHref("/boards/caie/igcse/biology-0610/revision-notes/cells", "edexcel")).toBe("/boards/edexcel");
  });
});

describe("what stays", () => {
  it("keeps every crash course's Quick check lessons, including the notes-based ones without topical papers", () => {
    const quick = (slug: string) => courseLessons(getCourse(slug)!).filter((lesson) => lesson.title.startsWith("Quick check"));
    // IB DP Physics has no topical papers, so its quick checks use the topic's revision notes, as before.
    expect(quick("ib-dp-physics-crash-course").length).toBeGreaterThan(0);
    for (const lesson of quick("ib-dp-physics-crash-course")) expect(lesson.summary).toMatch(/^Check yourself against the revision notes for /);
    for (const lesson of quick("caie-igcse-physics-0625-crash-course")) expect(lesson.summary).toMatch(/^Past-paper questions on /);
  });

  it("keeps the written sample topic notes (Phase 1B.4): only the standalone section goes (owner, 14 Dec 2026)", () => {
    expect(topicNote(getSubject("caie", "igcse", "physics-0625")!, "motion")?.note.title).toBe("Motion");
    expect(topicNote(getSubject("caie", "igcse", "biology-0610")!, "cells")).not.toBeNull();
    expect(topicNote(getSubject("caie", "igcse", "mathematics-0580")!, "number")).toBeNull();
    // Pro's free-feature sample opens a written note, not a list of notes.
    expect(FREE_DETAILS["revision-notes"]?.sample).toEqual({ href: routes.note("caie", "igcse", "physics-0625", "motion"), label: "Open a sample note" });
  });

  it("opens an owned Revision Notes product at its product page", () => {
    const owned = OWNED_PRODUCTS.find((item) => item.type === "notes-and-books")!;
    expect(owned.open).toEqual({ label: "View product", href: routes.product(owned.productSlug) });
    expect(getProduct(owned.productSlug)).toBeDefined();
  });
});

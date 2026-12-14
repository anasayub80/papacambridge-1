import { getBoardBySlug } from "@/data/boards";
import QualificationPastPapersPage, {
  generateStaticParams as qualificationPastPapersParams,
} from "@/app/boards/[board]/[qualification]/past-papers/page";
import QualificationRevisionNotesPage, {
  generateStaticParams as qualificationRevisionNotesParams,
} from "@/app/boards/[board]/[qualification]/revision-notes/page";
import QualificationSyllabusesPage, {
  generateStaticParams as qualificationSyllabusesParams,
} from "@/app/boards/[board]/[qualification]/syllabuses/page";
import QualificationTopicalPapersPage, {
  generateStaticParams as qualificationTopicalPapersParams,
} from "@/app/boards/[board]/[qualification]/topical-papers/page";
import BoardPastPapersPage from "@/app/boards/[board]/past-papers/page";
import BoardResourcesPage from "@/app/boards/[board]/resources/page";
import BoardRevisionNotesPage from "@/app/boards/[board]/revision-notes/page";
import BoardSyllabusesPage from "@/app/boards/[board]/syllabuses/page";
import BoardTopicalPapersPage from "@/app/boards/[board]/topical-papers/page";
import { navMenus } from "@/components/header/nav-data";
import { ResourcesOverviewSection } from "@/components/home/resources-overview";
import { AppProviders } from "@/components/providers";
import { BOARD_SLUGS } from "@/data/boards";
import { getQualifications, getSubjects, type Subject } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { hasRevisionNotes, hasSyllabusPage, hasTopicalPapers } from "@/data/topics";
import { boardSwitchHref } from "@/lib/board-switch";
import { previewRedirect } from "@/lib/preview-redirects";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), search: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

beforeEach(() => {
  nav.push.mockClear();
  nav.search = new URLSearchParams();
});

type BoardPage = (props: { params: Promise<{ board: string }>; searchParams: Promise<Record<string, string>> }) => Promise<ReactNode>;
type LevelPage = (props: { params: Promise<{ board: string; qualification: string }> }) => Promise<ReactNode>;
const boardProps = (board: string) => ({ params: Promise.resolve({ board }), searchParams: Promise.resolve({}) });
const levelProps = (board: string, qualification: string) => ({ params: Promise.resolve({ board, qualification }) });

async function renderPage(page: Promise<ReactNode>) {
  const ui = await page;
  return render(<AppProviders>{ui}</AppProviders>);
}

/** Links deeper than the board (`/boards/{board}/{qualification}…`); crumbs and board links have fewer parts. */
const deepLinks = () =>
  screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href") ?? "")
    .filter((href) => href.startsWith("/boards/") && href.split("/").filter(Boolean).length >= 4);

/** Each header item that names a resource, and where a subject chosen for it lands. */
const RESOURCES: {
  label: string;
  resource: string;
  name: string;
  /** The subject's own page for it: `/boards/{board}/{qualification}/{subject}/{opens}`. */
  opens: string;
  has: (subject: Subject) => boolean;
  levels: BoardPage;
  subjects: LevelPage;
  params: () => { board: string; qualification: string }[];
}[] = [
  { label: "Yearly Past Papers", resource: "past-papers", name: "past papers", opens: "past-papers", has: hasPastPapers, levels: BoardPastPapersPage as BoardPage, subjects: QualificationPastPapersPage as LevelPage, params: qualificationPastPapersParams },
  { label: "Topical Past Papers", resource: "topical-papers", name: "topical papers", opens: "topical-papers", has: hasTopicalPapers, levels: BoardTopicalPapersPage as BoardPage, subjects: QualificationTopicalPapersPage as LevelPage, params: qualificationTopicalPapersParams },
  { label: "Revision Notes", resource: "revision-notes", name: "revision notes", opens: "revision-notes", has: hasRevisionNotes, levels: BoardRevisionNotesPage as BoardPage, subjects: QualificationRevisionNotesPage as LevelPage, params: qualificationRevisionNotesParams },
  { label: "Syllabus", resource: "syllabuses", name: "syllabuses", opens: "syllabus", has: hasSyllabusPage, levels: BoardSyllabusesPage as BoardPage, subjects: QualificationSyllabusesPage as LevelPage, params: qualificationSyllabusesParams },
];

const upper = (text: string) => text[0]!.toUpperCase() + text.slice(1);

// Owner, 12 Dec 2026: a resource chosen first asks for the level, then the subject, then opens
// that subject's resource; never the subject page, which would ask for the resource again.
for (const { label, resource, name, opens, has, levels, subjects, params } of RESOURCES) {
  describe(`${label}: level first, then subject, then ${name}`, () => {
    it("starts at the board's levels, each opening its subjects, and 404s for an unknown board", async () => {
      const links = navMenus(getBoardBySlug("caie")).flatMap((menu) => menu.groups.flatMap((group) => group.items));
      expect(links.find((link) => link.label === label)!.href).toBe(`/boards/caie/${resource}`);

      await renderPage(levels(boardProps("caie")));
      expect(screen.getByRole("heading", { level: 1, name: `CAIE ${name}` })).toBeInTheDocument();
      const cards = within(screen.getByRole("region", { name: "Qualifications" })).getAllByRole("link");
      const offered = getQualifications("caie").filter((qualification) => getSubjects("caie", qualification.slug).some(has));
      expect(offered.length).toBeGreaterThan(0);
      expect(cards.map((link) => link.getAttribute("href"))).toEqual(
        offered.map((qualification) => `/boards/caie/${qualification.slug}/${resource}`),
      );
      // No subject here: every deeper link is a level's list; the subjects come after the level.
      for (const href of deepLinks()) expect(href).toMatch(new RegExp(`^/boards/caie/[a-z-]+/${resource}$`));
      await expect(levels(boardProps("nope"))).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it(`a level's subjects each open their ${name}; search, Enter and the level switcher stay on it`, async () => {
      await renderPage(subjects(levelProps("caie", "igcse")));
      expect(screen.getByRole("heading", { level: 1, name: `IGCSE ${name}` })).toBeInTheDocument();
      // Back up the same way: the levels, from the trail and the back link.
      const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(within(crumbs).getByRole("link", { name: upper(name) })).toHaveAttribute("href", `/boards/caie/${resource}`);
      expect(screen.getByRole("link", { name: `All CAIE ${name}` })).toHaveAttribute("href", `/boards/caie/${resource}`);

      const list = screen.getByRole("region", { name: "IGCSE subjects" });
      const hrefs = within(list).getAllByRole("link").map((link) => link.getAttribute("href"));
      expect(hrefs).toHaveLength(getSubjects("caie", "igcse").filter(has).length);
      for (const href of hrefs) expect(href).toMatch(new RegExp(`^/boards/caie/igcse/[^/]+/${opens}$`));
      expect(within(list).getByRole("link", { name: /^Mathematics/ })).toHaveAttribute(
        "href",
        `/boards/caie/igcse/mathematics-0580/${opens}`,
      );

      // The level buttons offer only the levels that have it, as the levels page does.
      const switcher = screen.getByRole("navigation", { name: "CAIE qualifications" });
      expect(within(switcher).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(
        getQualifications("caie")
          .filter((qualification) => getSubjects("caie", qualification.slug).some(has))
          .map((qualification) => `/boards/caie/${qualification.slug}/${resource}`),
      );
      expect(within(switcher).getByRole("link", { name: "O Level" })).toHaveAttribute("href", `/boards/caie/o-level/${resource}`);
      expect(within(switcher).getByRole("link", { name: /IGCSE/ })).toHaveAttribute("aria-current", "page");

      const field = screen.getByRole("searchbox", { name: "Search IGCSE subjects" });
      fireEvent.change(field, { target: { value: "0580" } });
      fireEvent.submit(field.closest("form")!);
      expect(nav.push).toHaveBeenCalledWith(`/boards/caie/igcse/mathematics-0580/${opens}`);

      await expect(subjects(levelProps("caie", "nope"))).rejects.toThrow("NEXT_NOT_FOUND");
    });

    it("exists for every qualification on every board, so level links and board switches never 404", () => {
      const built = new Set(params().map(({ board, qualification }) => `${board}/${qualification}`));
      for (const board of BOARD_SLUGS) {
        for (const qualification of getQualifications(board)) expect(built).toContain(`${board}/${qualification.slug}`);
      }
    });
  });
}

describe("other ways in", () => {
  it("a level without the resource says so, and points back to its subjects", async () => {
    // The first level in the sample with no subjects for one of the resources.
    for (const { name, has, subjects } of RESOURCES) {
      for (const board of BOARD_SLUGS) {
        const empty = getQualifications(board).find((q) => !getSubjects(board, q.slug).some(has));
        if (!empty) continue;
        const view = await renderPage(subjects(levelProps(board, empty.slug)));
        expect(screen.getByText(new RegExp(`No .* ${name} in the sample`))).toBeInTheDocument();
        expect(screen.queryByRole("region", { name: `${empty.name} subjects` })).toBeNull();
        expect(screen.getByRole("link", { name: new RegExp(`All .* ${empty.name} subjects`) })).toHaveAttribute(
          "href",
          `/boards/${board}/${empty.slug}`,
        );
        view.unmount();
        return;
      }
    }
    throw new Error("The sample has no level without one of the resources; this test checks nothing.");
  });

  it("the study library, the homepage and old preview links open the levels, not the board page", async () => {
    await renderPage(BoardResourcesPage(boardProps("caie")));
    expect(screen.getByRole("link", { name: /Yearly past papers/ })).toHaveAttribute("href", "/boards/caie/past-papers");
    expect(screen.getByRole("link", { name: /Topical papers/ })).toHaveAttribute("href", "/boards/caie/topical-papers");
    expect(screen.getByRole("link", { name: /Revision notes/ })).toHaveAttribute("href", "/boards/caie/revision-notes");
    expect(screen.getByRole("link", { name: /^Syllabuses/ })).toHaveAttribute("href", "/boards/caie/syllabuses");
    expect(document.body.textContent).not.toMatch(/Choose a subject first/);

    // The homepage section follows the header's board (owner brief, 14 Dec 2026).
    window.localStorage.setItem("pc_selected_board", "caie");
    render(
      <AppProviders>
        <ResourcesOverviewSection />
      </AppProviders>,
    );
    expect(screen.getByRole("link", { name: "Browse CAIE past papers" })).toHaveAttribute("href", "/boards/caie/past-papers");

    expect(previewRedirect(["boards", "caie", "past-papers"])).toBe("/boards/caie/past-papers");
  });
});

describe("switching boards keeps what the student is studying", () => {
  it("stays on the same board page", () => {
    for (const page of ["past-papers", "topical-papers", "revision-notes", "syllabuses", "timetables", "resources"]) {
      expect(boardSwitchHref(`/boards/caie/${page}`, "edexcel")).toBe(`/boards/edexcel/${page}`);
    }
  });

  it("moves a level's list to the same level, or to the new board's levels", () => {
    for (const resource of ["past-papers", "topical-papers", "revision-notes", "syllabuses"]) {
      expect(boardSwitchHref(`/boards/aqa/gcse/${resource}`, "ocr")).toBe(`/boards/ocr/gcse/${resource}`);
      expect(boardSwitchHref(`/boards/caie/igcse/${resource}`, "edexcel")).toBe(`/boards/edexcel/${resource}`);
    }
  });

  it("moves a subject's papers, topics, notes or syllabus to the new board's list of the same thing", () => {
    expect(boardSwitchHref("/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42", "aqa")).toBe("/boards/aqa/past-papers");
    expect(boardSwitchHref("/boards/caie/igcse/mathematics-0580/topical-papers/number", "aqa")).toBe("/boards/aqa/topical-papers");
    expect(boardSwitchHref("/boards/caie/igcse/mathematics-0580/revision-notes", "aqa")).toBe("/boards/aqa/revision-notes");
    expect(boardSwitchHref("/boards/caie/igcse/mathematics-0580/syllabus", "aqa")).toBe("/boards/aqa/syllabuses");
    // The level carries over when the new board has it.
    expect(boardSwitchHref("/boards/aqa/gcse/biology-8461/revision-notes", "ocr")).toBe("/boards/ocr/gcse/revision-notes");
    expect(boardSwitchHref("/boards/aqa/gcse/biology-8461/syllabus", "ocr")).toBe("/boards/ocr/gcse/syllabuses");
  });

  it("keeps the earlier behaviour elsewhere: same qualification when there is one, else the board page", () => {
    expect(boardSwitchHref("/boards/aqa/gcse", "ocr")).toBe("/boards/ocr/gcse");
    expect(boardSwitchHref("/boards/caie/igcse/mathematics-0580", "edexcel")).toBe("/boards/edexcel");
    expect(boardSwitchHref("/boards/caie", "aqa")).toBe("/boards/aqa");
    expect(boardSwitchHref("/", "aqa")).toBe("/boards/aqa");
    expect(boardSwitchHref(null, "aqa")).toBe("/boards/aqa");
  });
});

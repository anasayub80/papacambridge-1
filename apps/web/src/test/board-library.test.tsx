import QualificationSyllabusesPage from "@/app/boards/[board]/[qualification]/syllabuses/page";
import BoardResourcesPage from "@/app/boards/[board]/resources/page";
import BoardRevisionNotesPage from "@/app/boards/[board]/revision-notes/page";
import BoardSyllabusesPage from "@/app/boards/[board]/syllabuses/page";
import TimetablesPage from "@/app/boards/[board]/timetables/page";
import BoardTopicalPapersPage from "@/app/boards/[board]/topical-papers/page";
import { navMenus } from "@/components/header/nav-data";
import { TimetableView, type TimetableRow } from "@/components/library/timetable-view";
import { AppProviders } from "@/components/providers";
import { BOARD_SLUGS, getBoardBySlug } from "@/data/boards";
import { getQualifications, getSubjects } from "@/data/curriculum";
import { BROWSE_RESOURCES } from "@/lib/routes";
import { getPastPapers } from "@/data/past-papers";
import { getTimetable } from "@/data/timetables";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ search: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const noSearch = Promise.resolve({});
const CAIE = { params: Promise.resolve({ board: "caie" }), searchParams: noSearch };

async function renderPage(page: Promise<ReactNode>) {
  const ui = await page;
  return render(<AppProviders>{ui}</AppProviders>);
}

describe("board-level routes", () => {
  it("never collide with a qualification slug (static segments win over /boards/[board]/[qualification])", () => {
    const reserved = ["resources", "syllabuses", "revision-notes", "timetables", "topical-papers", "past-papers"];
    for (const board of BOARD_SLUGS) {
      for (const qualification of getQualifications(board)) expect(reserved).not.toContain(qualification.slug);
    }
  });

  it("never collide with a subject slug (a level's resource lists win over /boards/[board]/[qualification]/[subject])", () => {
    for (const board of BOARD_SLUGS) {
      for (const qualification of getQualifications(board)) {
        for (const subject of getSubjects(board, qualification.slug)) expect(BROWSE_RESOURCES).not.toContain(subject.slug);
      }
    }
  });

  it("are linked from the header's menus, with a not-available page only where nothing is built", () => {
    const menus = navMenus(getBoardBySlug("aqa"));
    const hrefs = menus.flatMap((menu) => menu.groups.flatMap((group) => [...group.items, ...(group.more ? [group.more] : [])].map((item) => item.href)));
    expect(hrefs).toEqual(
      expect.arrayContaining(["/boards/aqa/syllabuses", "/boards/aqa/timetables", "/boards/aqa/topical-papers", "/boards/aqa/resources"]),
    );
    // Only the five pages the owner listed that don't exist yet open a "not available yet" page.
    expect(hrefs.filter((href) => href.startsWith("/preview/")).sort()).toEqual(
      ["/preview/exam-prep-guidance", "/preview/grade-thresholds", "/preview/mock-papers", "/preview/topical-solved-papers", "/preview/yearly-solved-papers"],
    );
  });
});

describe("board study library pages", () => {
  it("lists the resource types the board has, each linking to its page", async () => {
    await renderPage(BoardResourcesPage(CAIE));
    expect(screen.getByRole("heading", { level: 1, name: "CAIE study library" })).toBeInTheDocument();
    const hrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href) => href?.startsWith("/boards/caie/") || href?.startsWith("/products"));
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/boards/caie/topical-papers",
        "/boards/caie/revision-notes",
        "/boards/caie/syllabuses",
        "/boards/caie/timetables",
        "/products?board=caie",
      ]),
    );
  });

  it("lists syllabuses by qualification, then subject, in the board's term", async () => {
    const levels = await renderPage(
      BoardSyllabusesPage({ params: Promise.resolve({ board: "aqa" }), searchParams: noSearch }),
    );
    expect(screen.getByRole("heading", { level: 1, name: "AQA specifications" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^GCSE/ })).toHaveAttribute("href", "/boards/aqa/gcse/syllabuses");
    levels.unmount();
    await renderPage(QualificationSyllabusesPage({ params: Promise.resolve({ board: "aqa", qualification: "gcse" }) }));
    expect(screen.getByRole("heading", { level: 1, name: "GCSE specifications" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Biology\s*8461/ })).toHaveAttribute(
      "href",
      "/boards/aqa/gcse/biology-8461/syllabus",
    );
  });

  it("lists notes and topical papers by qualification, and 404s for unknown boards", async () => {
    const notes = await renderPage(BoardRevisionNotesPage(CAIE));
    expect(screen.getByRole("link", { name: /^IGCSE/ })).toHaveAttribute("href", "/boards/caie/igcse/revision-notes");
    notes.unmount();
    await renderPage(BoardTopicalPapersPage(CAIE));
    expect(screen.getByRole("link", { name: /^IGCSE/ })).toHaveAttribute("href", "/boards/caie/igcse/topical-papers");
    await expect(
      BoardResourcesPage({ params: Promise.resolve({ board: "nope" }), searchParams: noSearch }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("sample timetables", () => {
  it("place every sitting on a weekday of a series that has already passed", () => {
    for (const board of BOARD_SLUGS) {
      const timetable = getTimetable(board);
      if (!timetable) continue;
      for (const entry of timetable.entries) {
        const day = new Date(`${entry.date}T00:00:00Z`);
        expect(day.getUTCFullYear()).toBe(2026);
        expect(day.getTime()).toBeLessThan(Date.UTC(2026, 6, 1));
        expect([0, 6]).not.toContain(day.getUTCDay());
        expect(getPastPapers(entry.subject)).not.toBeNull();
      }
      const sorted = [...timetable.entries].sort((a, b) => a.date.localeCompare(b.date));
      expect(timetable.entries.map((e) => e.date)).toEqual(sorted.map((e) => e.date));
    }
  });

  it("give zones (and a variant per zone) to CAIE only, and no timetable without sample papers", () => {
    expect(getTimetable("caie")!.zones.map((z) => z.label)).toEqual([
      "UK",
      "Zone 1",
      "Zone 2",
      "Zone 3",
      "Zone 4",
      "Zone 5",
      "Zone 6",
    ]);
    expect(getTimetable("caie")!.entries.some((e) => e.zoneVariants)).toBe(true);
    expect(getTimetable("aqa")!.zones).toEqual([]);
    expect(getTimetable("aqa")!.entries.some((e) => e.zoneVariants)).toBe(false);
    expect(getTimetable("ib")).toBeNull();
  });

  it("say on the page that the dates are made up, and explain a board without a timetable", async () => {
    nav.search = new URLSearchParams();
    await renderPage(TimetablesPage(CAIE));
    expect(screen.getByText("Sample timetable")).toBeInTheDocument();
    expect(screen.getByText(/They are not CAIE’s exam dates/)).toBeInTheDocument();
    await renderPage(TimetablesPage({ params: Promise.resolve({ board: "ib" }), searchParams: noSearch }));
    expect(screen.getByText(`No sample timetable for ${getBoardBySlug("ib").code}`)).toBeInTheDocument();
  });
});

describe("timetable view", () => {
  const rows: TimetableRow[] = [
    {
      id: "a",
      date: "2026-05-04",
      dateLabel: "Monday 4 May 2026",
      time: "Morning",
      qualification: "igcse",
      qualificationName: "IGCSE",
      subjectName: "Physics",
      subjectCode: "0625",
      papersHref: "/boards/caie/igcse/physics-0625/past-papers?paper=2",
      paperLabel: "Paper 2",
      zoneVariants: { uk: 1, "2": 3 },
    },
    {
      id: "b",
      date: "2026-05-05",
      dateLabel: "Tuesday 5 May 2026",
      time: "Afternoon",
      qualification: "as-a-level",
      qualificationName: "AS & A Level",
      subjectName: "Mathematics",
      subjectCode: "9709",
      papersHref: "/boards/caie/as-a-level/mathematics-9709/past-papers?paper=1",
      paperLabel: "Paper 1",
    },
  ];
  const options = {
    qualifications: [
      { value: "igcse", label: "IGCSE" },
      { value: "as-a-level", label: "AS & A Level" },
    ],
    zones: [
      { value: "uk", label: "UK" },
      { value: "2", label: "Zone 2" },
    ],
  };

  function renderView(search = "") {
    nav.search = new URLSearchParams(search);
    window.history.replaceState(null, "", `/boards/caie/timetables${search ? `?${search}` : ""}`);
    return render(<TimetableView rows={rows} {...options} variantTerm="Variant" />);
  }

  it("restores filters from the URL and shows the zone's variant", () => {
    renderView("qualification=igcse&zone=2");
    expect(screen.getByRole("heading", { level: 2, name: "Monday 4 May 2026" })).toBeInTheDocument();
    expect(screen.queryByText("Mathematics")).toBeNull();
    expect(screen.getByText("Variant 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Past papers: Physics" })).toHaveAttribute(
      "href",
      "/boards/caie/igcse/physics-0625/past-papers?paper=2",
    );
  });

  it("asks for a zone before showing variants, searches by code and writes the URL", async () => {
    renderView();
    expect(screen.getByText(/Choose your zone to see which variant you sit/)).toBeInTheDocument();
    expect(screen.queryByText(/^Variant/)).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Find a subject" }), { target: { value: "9709" } });
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    await waitFor(() => expect(window.location.search).toBe("?q=9709"));
    fireEvent.change(screen.getByRole("searchbox", { name: "Find a subject" }), { target: { value: "zz" } });
    expect(screen.getByText("No exams match “zz”")).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("group", { name: "Filter the timetable" })).getByRole("button", { name: "Clear filters" }));
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2);
  });
});

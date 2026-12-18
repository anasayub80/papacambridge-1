import { SubjectDirectory, scoreSubject } from "@/components/discovery/subject-directory";
import { BoardSelector } from "@/components/header/board-selector";
import { PublicHeader } from "@/components/header/public-header";
import { AppProviders } from "@/components/providers";
import { GlobalSearchModal } from "@/components/search/global-search";
import { SearchResults } from "@/components/search/search-results";
import { useBoard } from "@/context/board-provider";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { getSubject, getSubjects } from "@/data/curriculum";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  params: {} as Record<string, string>,
  search: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useParams: () => nav.params,
  useSearchParams: () => nav.search,
  usePathname: () => "/",
}));

beforeEach(() => {
  nav.push.mockClear();
  nav.params = {};
  nav.search = new URLSearchParams();
});

afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

const RECENT_KEY = "pc_recent_qualifications";

function renderDirectory(board: "caie" | "sqa" = "caie", qualification = "igcse") {
  return render(
    <SubjectDirectory
      board={board}
      qualificationSlug={qualification}
      qualificationName={qualification === "igcse" ? "IGCSE" : "Higher"}
      codeTerm={board === "caie" ? "Syllabus code" : undefined}
      subjects={getSubjects(board, qualification)}
    />,
  );
}

function subjectNames(): string[] {
  return screen
    .queryAllByRole("link")
    .map((link) => link.querySelector("span span")?.textContent ?? "")
    .filter(Boolean);
}

describe("subject directory search and filters", () => {
  it("ranks an exact code above a prefix and a name match", () => {
    const biology = getSubject("caie", "igcse", "biology-0610");
    expect(biology).toBeDefined();
    if (!biology) return;
    expect(scoreSubject(biology, "0610")).toBeGreaterThan(scoreSubject(biology, "061"));
    expect(scoreSubject(biology, "061")).toBeGreaterThan(scoreSubject(biology, "bio"));
    // An alias code (an AS code merged into its A Level, real catalogue 18 Dec 2026) scores as the code.
    expect(scoreSubject(getSubject("aqa", "as-a-level", "biology-7402")!, "7401")).toBe(100);
    expect(scoreSubject(biology, "chemistry")).toBe(0);
  });

  it("finds subjects by name, code and common short forms", () => {
    renderDirectory();
    const input = screen.getByLabelText("Search IGCSE subjects");
    const total = getSubjects("caie", "igcse").length;

    // Same-name subjects are told apart by their codes (real catalogue, 18 Dec 2026).
    fireEvent.change(input, { target: { value: "bio" } });
    expect(subjectNames()).toEqual(["Biology", "Biology", "Biology (UK)"]);
    expect(screen.getByText(`3 of ${total} subjects`)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "0972" } });
    expect(subjectNames()).toEqual(["Physics (UK)"]);

    fireEvent.change(input, { target: { value: "maths" } });
    expect(subjectNames()).toEqual(
      getSubjects("caie", "igcse").filter((s) => /mathematics/i.test(s.name)).map((s) => s.name),
    );
  });

  it("filters by subject group and offers a clear way out of an empty result", () => {
    renderDirectory();
    const groups = screen.getByRole("radiogroup", { name: "Subject group" });
    fireEvent.click(within(groups).getByRole("radio", { name: "Sciences" }));
    expect(subjectNames()).toEqual(
      getSubjects("caie", "igcse").filter((s) => s.group === "sciences").map((s) => s.name),
    );
    expect(subjectNames()).toContain("Co-ordinated Sciences");

    fireEvent.change(screen.getByLabelText("Search IGCSE subjects"), { target: { value: "zzqq" } });
    expect(screen.getByText("No IGCSE subjects match “zzqq”")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Search all boards" })).toHaveAttribute(
      "href",
      "/search?q=zzqq",
    );
    fireEvent.click(screen.getByRole("button", { name: "Show all subjects" }));
    expect(subjectNames()).toHaveLength(getSubjects("caie", "igcse").length);
    expect(within(groups).getByRole("radio", { name: "All" })).toHaveAttribute("aria-checked", "true");
  });

  it("hides group filters for short lists and works without codes", () => {
    // Every real level is long now (SQA Higher has 48 subjects), so a short list of its first eight.
    const subjects = getSubjects("sqa", "higher").slice(0, 8);
    render(<SubjectDirectory board="sqa" qualificationSlug="higher" qualificationName="Higher" subjects={subjects} />);
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.getByLabelText("Search Higher subjects")).toHaveAttribute(
      "placeholder",
      expect.stringMatching(/^e\.g\. [A-Z][a-z]+$/),
    );
  });

  it("opens the best match on Enter and keeps the search in the URL", () => {
    vi.useFakeTimers();
    renderDirectory();
    const input = screen.getByLabelText("Search IGCSE subjects");
    fireEvent.change(input, { target: { value: "0610" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(nav.push).toHaveBeenCalledWith("/boards/caie/igcse/biology-0610");

    act(() => vi.advanceTimersByTime(300));
    expect(new URLSearchParams(window.location.search).get("q")).toBe("0610");
  });

  it("restores a search and group from the URL", () => {
    render(
      <SubjectDirectory
        board="caie"
        qualificationSlug="igcse"
        qualificationName="IGCSE"
        codeTerm="Syllabus code"
        subjects={getSubjects("caie", "igcse")}
        initialQuery="ch"
        initialGroup="sciences"
      />,
    );
    expect(screen.getByLabelText("Search IGCSE subjects")).toHaveValue("ch");
    expect(subjectNames()).toEqual(["Chemistry", "Chemistry", "Chemistry (UK)"]);
  });
});

function BoardProbe() {
  const { boardSlug, isBoardRoute, switchBoard } = useBoard();
  return (
    <div>
      <p data-testid="board">{`${boardSlug}:${isBoardRoute ? "route" : "stored"}`}</p>
      <button type="button" onClick={() => switchBoard("aqa")}>to aqa</button>
      <button type="button" onClick={() => switchBoard("ib")}>to ib</button>
    </div>
  );
}

describe("board context from the URL", () => {
  it("lets the URL decide the board and remembers it with the qualification", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    nav.params = { board: "edexcel", qualification: "gcse" };
    render(
      <AppProviders>
        <BoardProbe />
      </AppProviders>,
    );
    expect(screen.getByTestId("board")).toHaveTextContent("edexcel:route");
    await waitFor(() => expect(window.localStorage.getItem(BOARD_STORAGE_KEY)).toBe("edexcel"));
    expect(JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "{}")).toEqual({ edexcel: "gcse" });
  });

  it("switching board keeps the qualification when the new board has it", () => {
    nav.params = { board: "edexcel", qualification: "gcse" };
    window.history.replaceState(null, "", "/boards/edexcel/gcse");
    render(
      <AppProviders>
        <BoardProbe />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: "to aqa" }));
    expect(nav.push).toHaveBeenLastCalledWith("/boards/aqa/gcse");
    fireEvent.click(screen.getByRole("button", { name: "to ib" }));
    expect(nav.push).toHaveBeenLastCalledWith("/boards/ib");
  });

  it("switching board on past papers stays on past papers", () => {
    nav.params = { board: "edexcel", qualification: "gcse" };
    window.history.replaceState(null, "", "/boards/edexcel/gcse/past-papers");
    render(
      <AppProviders>
        <BoardProbe />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: "to aqa" }));
    expect(nav.push).toHaveBeenLastCalledWith("/boards/aqa/gcse/past-papers");
    fireEvent.click(screen.getByRole("button", { name: "to ib" }));
    expect(nav.push).toHaveBeenLastCalledWith("/boards/ib/past-papers");
  });

  it("off board pages, switching only remembers the board", () => {
    render(
      <AppProviders>
        <BoardProbe />
      </AppProviders>,
    );
    expect(screen.getByTestId("board")).toHaveTextContent("caie:stored");
    fireEvent.click(screen.getByRole("button", { name: "to aqa" }));
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.getByTestId("board")).toHaveTextContent("aqa:stored");
  });

  it("on board pages, arrow keys in the header picker preview and Enter commits", async () => {
    nav.params = { board: "caie", qualification: "as-a-level" };
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    render(
      <AppProviders>
        <BoardSelector />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change exam board. Current board: CAIE" }));
    const group = await screen.findByRole("radiogroup", { name: "Candidate exam boards" });
    // The popover is a dialog, named by its visible heading (QA-17).
    expect(screen.getByRole("dialog", { name: "Your exam board" })).toContainElement(group);
    const caie = within(group).getByRole("radio", { name: /CAIE/ });
    fireEvent.keyDown(caie, { key: "ArrowDown" });

    const edexcel = within(group).getByRole("radio", { name: /Edexcel/ });
    expect(edexcel).toHaveAttribute("aria-checked", "true");
    expect(nav.push).not.toHaveBeenCalled();

    fireEvent.click(edexcel);
    // Edexcel has no "as-a-level" qualification, so the switch lands on its board page.
    expect(nav.push).toHaveBeenCalledWith("/boards/edexcel");
  });

  it("starts Past Papers at the board's levels, even after a level was browsed (owner, 12 Dec 2026)", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "aqa");
    window.localStorage.setItem(RECENT_KEY, JSON.stringify({ aqa: "as-a-level", caie: "igcse" }));
    render(
      <AppProviders>
        <PublicHeader />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Past Papers" }));
    const panel = screen.getByRole("group", { name: "Past Papers" });
    expect(within(panel).getByRole("link", { name: /^Past Papers/ })).toHaveAttribute("href", "/boards/aqa/past-papers");
  });
});

describe("search results page", () => {
  // Search covers the header's board only (owner brief, 14 Dec 2026): CAIE unless the URL names one.
  const LABEL = (code: string) => `Search ${code} subjects, codes, papers and courses`;
  function renderSearch(query: string) {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    nav.search = new URLSearchParams(query);
    return render(
      <AppProviders>
        <SearchResults />
      </AppProviders>,
    );
  }

  it("shows results from the URL query with counts per type", () => {
    renderSearch("q=0580");
    const input = screen.getByLabelText(LABEL("CAIE"));
    expect(input).toHaveValue("0580");
    const types = screen.getByRole("radiogroup", { name: "Result type" });
    fireEvent.click(within(types).getByRole("radio", { name: /Courses/ }));
    const rows = within(screen.getByRole("list", { name: "Results" })).getAllByRole("link");
    expect(rows.length).toBeGreaterThan(0);
    // Phase 1A.5: course results open the real course pages. 0580 has a sample course in each category
    // (owner brief, 18 Dec 2026) and one with no category yet, which isn't listed (owner brief, 17 Dec 2026).
    expect(rows.map((row) => row.getAttribute("href")).sort()).toEqual(
      [
        "/courses/caie-igcse-mathematics-0580-full-syllabus",
        "/courses/caie-igcse-mathematics-0580-yearly-solved-past-papers",
        "/courses/caie-igcse-mathematics-0580-topical-solved-past-papers",
      ].sort(),
    );
    for (const name of ["Full Syllabus Video Courses", "Yearly Solved Past Papers Video Courses", "Topical Solved Past Papers Video Courses"]) {
      expect(rows.some((row) => row.textContent?.includes(name)), name).toBe(true);
    }
  });

  it("searches the board from a board page's link only, with no cross-board option", () => {
    renderSearch("q=Biology&board=edexcel");
    expect(screen.getByLabelText(LABEL("Edexcel"))).toHaveValue("Biology");
    expect(screen.queryByRole("checkbox", { name: /Only/ })).toBeNull();
    const rows = within(screen.getByRole("list", { name: "Results" })).getAllByRole("link");
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toHaveTextContent("Edexcel");
    expect(screen.getByRole("list", { name: "Results" }).textContent).not.toMatch(/CAIE|AQA|OCR/);
  });

  it("asks for an exam board before searching, never choosing one", () => {
    nav.search = new URLSearchParams("q=Biology");
    render(
      <AppProviders>
        <SearchResults />
      </AppProviders>,
    );
    expect(screen.getByRole("heading", { name: /Choose your exam board to search/ })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Results" })).toBeNull();
  });

  it("offers examples with no query and a way back with no results", () => {
    renderSearch("");
    fireEvent.click(screen.getByRole("button", { name: "0610" }));
    expect(screen.getByLabelText(LABEL("CAIE"))).toHaveValue("0610");

    fireEvent.change(screen.getByLabelText(LABEL("CAIE")), {
      target: { value: "zzqqxx" },
    });
    expect(screen.getByText("No CAIE results for “zzqqxx”")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse CAIE subjects" })).toHaveAttribute("href", "/boards/caie");
  });

  it("links the search dialog to the full results page with its filters", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    render(
      <AppProviders>
        <GlobalSearchModal open onOpenChange={() => {}} initialQuery="Biology" />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Subjects" }));
    expect(screen.getByRole("link", { name: "See all results" })).toHaveAttribute(
      "href",
      "/search?q=Biology&type=subject&board=caie",
    );
  });
});

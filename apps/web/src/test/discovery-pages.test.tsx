import BoardsPage from "@/app/boards/page";
import BoardHubPage, { generateStaticParams as boardParams } from "@/app/boards/[board]/page";
import QualificationPage, {
  generateStaticParams as qualificationParams,
} from "@/app/boards/[board]/[qualification]/page";
import SubjectPage, {
  generateStaticParams as subjectParams,
} from "@/app/boards/[board]/[qualification]/[subject]/page";
import { AppProviders } from "@/components/providers";
import { BOARD_SLUGS, BOARD_STORAGE_KEY, isBoardSlug } from "@/data/boards";
import {
  getAllSubjects,
  getQualification,
  getQualifications,
  getSubject,
  getSubjects,
} from "@/data/curriculum";
import { SYNTHETIC_SEARCH_ITEMS } from "@/data/synthetic-catalog";
import { routes } from "@/lib/routes";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  params: {} as Record<string, string>,
  search: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useParams: () => nav.params,
  useSearchParams: () => nav.search,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("next/form", () => ({
  default: ({ children, action, ...props }: { children: ReactNode; action: string }) => (
    <form action={action} {...props}>
      {children}
    </form>
  ),
}));

const noSearch = Promise.resolve({});

async function renderPage(page: Promise<ReactNode> | ReactNode, params: Record<string, string> = {}) {
  nav.params = params;
  const ui = await page;
  return render(<AppProviders>{ui}</AppProviders>);
}

describe("discovery routes", () => {
  it("statically generates every board, qualification and subject, without duplicates", () => {
    expect(boardParams()).toHaveLength(BOARD_SLUGS.length);

    const qualifications = qualificationParams();
    for (const { board, qualification } of qualifications) {
      expect(isBoardSlug(board) && getQualification(board, qualification)).toBeTruthy();
    }

    const subjects = subjectParams();
    expect(subjects).toHaveLength(getAllSubjects().length);
    const paths = subjects.map((p) => routes.subject(p.board, p.qualification, p.subject));
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("gives every board at least two qualifications and every subject a resource", () => {
    for (const board of BOARD_SLUGS) {
      const qualifications = getQualifications(board);
      expect(qualifications.length).toBeGreaterThanOrEqual(2);
      for (const qualification of qualifications) {
        const subjects = getSubjects(board, qualification.slug);
        expect(subjects.length).toBeGreaterThan(0);
        for (const subject of subjects) expect(subject.resources.length).toBeGreaterThan(0);
      }
    }
  });

  it("points every board, qualification and subject search result at a real page", () => {
    const discovery = SYNTHETIC_SEARCH_ITEMS.filter((item) =>
      ["board", "qualification", "subject"].includes(item.kind),
    );
    expect(discovery.length).toBe(
      BOARD_SLUGS.length + qualificationParams().length + getAllSubjects().length,
    );
    for (const item of discovery) {
      const [, root, board, qualification, subject] = item.href.split("/");
      expect(root).toBe("boards");
      expect(isBoardSlug(board)).toBe(true);
      if (!isBoardSlug(board)) continue;
      if (qualification) expect(getQualification(board, qualification)).toBeDefined();
      if (qualification && subject) expect(getSubject(board, qualification, subject)).toBeDefined();
    }
  });

  it("returns not-found for unknown boards, qualifications and subjects", async () => {
    await expect(
      BoardHubPage({ params: Promise.resolve({ board: "nope" }), searchParams: noSearch }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(
      QualificationPage({
        params: Promise.resolve({ board: "caie", qualification: "gcse" }),
        searchParams: noSearch,
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(
      SubjectPage({
        params: Promise.resolve({ board: "aqa", qualification: "gcse", subject: "biology-0610" }),
        searchParams: noSearch,
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("exam board pages", () => {
  it("lists all eight candidate boards and marks only a remembered board", async () => {
    await renderPage(<BoardsPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Exam boards" })).toBeInTheDocument();
    for (const board of BOARD_SLUGS) {
      expect(document.querySelector(`a[href="/boards/${board}"]`)).not.toBeNull();
    }
    expect(screen.queryByText("Your board")).toBeNull();
  });

  it("shows the remembered board on the list", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "ocr");
    await renderPage(<BoardsPage />);
    const marked = screen.getByText("Your board").closest("a");
    expect(marked).toHaveAttribute("href", "/boards/ocr");
  });

  it("board hub lists qualifications, scopes search to the board and marks the last one viewed", async () => {
    window.localStorage.setItem("pc_recent_qualifications", JSON.stringify({ caie: "as-a-level" }));
    await renderPage(
      BoardHubPage({ params: Promise.resolve({ board: "caie" }), searchParams: noSearch }),
      { board: "caie" },
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Cambridge International (CAIE)" }),
    ).toBeInTheDocument();
    const list = screen.getByRole("heading", { name: "Qualifications" }).nextElementSibling as HTMLElement;
    const links = within(list).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      getQualifications("caie").map((q) => routes.qualification("caie", q.slug)),
    );
    expect(within(list).getByText("Last viewed").closest("a")).toHaveAttribute(
      "href",
      "/boards/caie/as-a-level",
    );

    const search = screen.getByRole("search");
    expect(search).toHaveAttribute("action", "/search");
    expect(search.querySelector('input[name="board"]')).toHaveValue("caie");
    expect(within(search).getByLabelText("Search CAIE subjects")).toHaveAttribute("name", "q");
  });

  it("uses each board's own terms: IB programmes, SQA levels", async () => {
    await renderPage(
      BoardHubPage({ params: Promise.resolve({ board: "ib" }), searchParams: noSearch }),
      { board: "ib" },
    );
    expect(screen.getByRole("heading", { name: "Programmes" })).toBeInTheDocument();
    expect(screen.getByLabelText("Search IB subjects")).toHaveAttribute(
      "placeholder",
      expect.stringMatching(/^e\.g\. [A-Z][a-z]+$/),
    );
  });
});

describe("qualification subject directory page", () => {
  it("shows every subject with codes and a switcher marking the current qualification", async () => {
    await renderPage(
      QualificationPage({
        params: Promise.resolve({ board: "caie", qualification: "igcse" }),
        searchParams: noSearch,
      }),
      { board: "caie", qualification: "igcse" },
    );

    expect(screen.getByRole("heading", { level: 1, name: "IGCSE subjects" })).toBeInTheDocument();
    const switcher = screen.getByRole("navigation", { name: "CAIE qualifications" });
    expect(within(switcher).getByRole("link", { name: "IGCSE" })).toHaveAttribute("aria-current", "page");
    expect(within(switcher).getByRole("link", { name: "O Level" })).not.toHaveAttribute("aria-current");

    const subjects = getSubjects("caie", "igcse");
    // Same-name subjects are told apart by their codes; 0970 is a subject of its own (real catalogue, 18 Dec 2026).
    const biology = screen.getByRole("link", { name: /^Biology.*0610/ });
    expect(biology).toHaveAttribute("href", "/boards/caie/igcse/biology-0610");
    expect(biology).toHaveTextContent("0610 · Core & Extended");
    expect(screen.getByText(`${subjects.length} subjects`)).toBeInTheDocument();

    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "CAIE" })).toHaveAttribute("href", "/boards/caie");
    expect(within(crumbs).getByText("IGCSE")).toHaveAttribute("aria-current", "page");
  });
});

describe("subject hub", () => {
  function categoryLabels(): string[] {
    const list = screen.getByRole("heading", { name: "Study resources" }).nextElementSibling as HTMLElement;
    return within(list)
      .getAllByRole("link")
      .map((link) => link.querySelector("span span")?.textContent ?? "");
  }

  it("shows only the categories that apply, in a fixed order, with the board's code term", async () => {
    await renderPage(
      SubjectPage({
        params: Promise.resolve({ board: "caie", qualification: "igcse", subject: "mathematics-0580" }),
        searchParams: noSearch,
      }),
      { board: "caie", qualification: "igcse", subject: "mathematics-0580" },
    );

    expect(screen.getByRole("heading", { level: 1, name: "Mathematics" })).toBeInTheDocument();
    // The resource categories first (owner briefs, 14 and 18 Dec 2026): each solved category is the subject's product.
    expect(categoryLabels()).toEqual([
      "Past papers",
      "Yearly solved past papers",
      "Topical solved past papers",
      "Topical past papers",
      "Courses",
      "All products",
      "Syllabus",
    ]);
    expect(screen.getByRole("link", { name: /^Yearly solved past papers/ })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-yearly-solved-papers");
    expect(screen.getByRole("link", { name: /^Topical solved past papers/ })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-topical-solved-papers");
    // A listed sample course in each category (owner brief, 18 Dec 2026), so the card opens the catalogue filtered to 0580.
    expect(screen.getByRole("link", { name: /^Courses/ })).toHaveAttribute("href", "/courses?board=caie&qualification=igcse&subject=mathematics&code=0580");
    expect(screen.getByText("Syllabus code").nextElementSibling).toHaveTextContent("0580");
    // 0980 is a subject of its own in the real catalogue (18 Dec 2026), so 0580 has no other code.
    expect(screen.queryByText("Also listed as")).toBeNull();
    expect(screen.getByText("Tiers").nextElementSibling).toHaveTextContent("Core & Extended");
    // Phase 1A.3: yearly papers open the real sample listing; the syllabus opens its own page. Topical
    // past papers open the product (no free topical papers, owner 18 Dec 2026). No standalone Revision
    // Notes (owner brief, 14 Dec 2026).
    expect(screen.getByRole("link", { name: /^Past papers/ })).toHaveAttribute(
      "href",
      "/boards/caie/igcse/mathematics-0580/past-papers",
    );
    expect(screen.getByRole("link", { name: /Topical past papers/ })).toHaveAttribute(
      "href",
      "/products/caie-igcse-mathematics-0580-topical-papers",
    );
    expect(screen.queryByRole("link", { name: /Revision notes/ })).toBeNull();
    expect(screen.getByRole("link", { name: /^Syllabus/ })).toHaveAttribute(
      "href",
      "/boards/caie/igcse/mathematics-0580/syllabus",
    );
  });

  it("names the syllabus a specification for AQA and leaves out categories that don't apply", async () => {
    await renderPage(
      SubjectPage({
        params: Promise.resolve({ board: "aqa", qualification: "gcse", subject: "biology-8461" }),
        searchParams: noSearch,
      }),
    );
    expect(categoryLabels()).toEqual([
      "Past papers",
      "Topical past papers",
      "Course",
      "Specification",
    ]);
    // One sample course: the card opens it directly. No study packs for AQA.
    expect(screen.getByRole("link", { name: /^Course/ })).toHaveAttribute(
      "href",
      "/courses/aqa-gcse-biology-8461-yearly-solved-past-papers",
    );
    expect(screen.getByText("Specification code").nextElementSibling).toHaveTextContent("8461");
  });

  it("works without a code: IB subjects show levels and a subject guide, no papers", async () => {
    const subject = getSubjects("ib", "dp").find((s) => s.tiers);
    expect(subject).toBeDefined();
    if (!subject) return;
    await renderPage(
      SubjectPage({
        params: Promise.resolve({ board: "ib", qualification: "dp", subject: subject.slug }),
        searchParams: noSearch,
      }),
    );
    expect(categoryLabels()).toEqual(["All products", "Subject guide"]);
    expect(screen.queryByText(/code$/)).toBeNull();
    expect(screen.getByText("Levels").nextElementSibling).toHaveTextContent("SL & HL");
  });
});

import RevisionNotePage from "@/app/boards/[board]/[qualification]/[subject]/revision-notes/[topic]/page";
import RevisionNotesPage from "@/app/boards/[board]/[qualification]/[subject]/revision-notes/page";
import SyllabusPage from "@/app/boards/[board]/[qualification]/[subject]/syllabus/page";
import TopicPage from "@/app/boards/[board]/[qualification]/[subject]/topical-papers/[topic]/page";
import TopicalPapersPage from "@/app/boards/[board]/[qualification]/[subject]/topical-papers/page";
import { getSubjectCategories } from "@/components/discovery/resource-categories";
import { TopicQuestions } from "@/components/library/topic-questions";
import { AppProviders } from "@/components/providers";
import { getAllSubjects, getBoardTerms, getSubject } from "@/data/curriculum";
import { getPastPapers } from "@/data/past-papers";
import { countQuestionsByTopic, getTopicalQuestions, getTopics, hasTopicalPapers } from "@/data/topics";
import { rememberListing, rememberedListing } from "@/lib/paper-return";
import { routes } from "@/lib/routes";
import { chooseOption, selectedOption } from "@/test/select-helpers";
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

const MATHS = { board: "caie", qualification: "igcse", subject: "mathematics-0580" };
const TOPIC_PATH = "/boards/caie/igcse/mathematics-0580/topical-papers/algebra";
const noSearch = Promise.resolve({});

async function renderPage(page: Promise<ReactNode>) {
  const ui = await page;
  return render(<AppProviders>{ui}</AppProviders>);
}

describe("sample topics and topical questions", () => {
  it("gives every subject a topic list with unique slugs and subtopics", () => {
    for (const subject of getAllSubjects()) {
      const topics = getTopics(subject);
      expect(topics.length, subject.slug).toBeGreaterThanOrEqual(4);
      expect(new Set(topics.map((t) => t.slug)).size).toBe(topics.length);
      for (const topic of topics) expect(topic.subtopics.length).toBeGreaterThan(0);
    }
  });

  it("places every sample question in one of the subject's topics, the same way each time", () => {
    const subject = getSubject("caie", "igcse", "mathematics-0580")!;
    const collection = getPastPapers(subject)!;
    const questions = getTopicalQuestions(collection);
    const topics = new Map(getTopics(subject).map((t) => [t.slug, t]));
    for (const q of questions) {
      expect(topics.get(q.topic)?.subtopics).toContain(q.subtopic);
      expect(collection.papers).toContain(q.paper);
    }
    const counts = countQuestionsByTopic(collection);
    expect([...counts.values()].reduce((a, b) => a + b, 0)).toBe(questions.length);
    expect(getTopicalQuestions(collection)).toBe(questions);
  });

  it("offers topical papers only where the subject lists them and has sample papers", () => {
    for (const subject of getAllSubjects()) {
      const expected = subject.resources.includes("topical-papers") && getPastPapers(subject) !== null;
      expect(hasTopicalPapers(subject)).toBe(expected);
    }
  });
});

describe("subject hub links", () => {
  it("opens real pages for topical papers, notes and the syllabus; only courses stay placeholders", () => {
    for (const subject of getAllSubjects()) {
      const entries = getSubjectCategories(subject.boardSlug, subject, getBoardTerms(subject.boardSlug));
      for (const entry of entries) {
        if (entry.id === "revision-notes") {
          expect(entry.href).toBe(routes.notes(subject.boardSlug, subject.qualificationSlug, subject.slug));
        }
        if (entry.id === "syllabus") {
          expect(entry.href).toBe(routes.syllabus(subject.boardSlug, subject.qualificationSlug, subject.slug));
        }
        if (entry.id === "topical-papers" && hasTopicalPapers(subject)) {
          expect(entry.href).toBe(routes.topical(subject.boardSlug, subject.qualificationSlug, subject.slug));
        }
      }
    }
  });
});

describe("topical papers pages", () => {
  it("lists the sample topics with question counts and states that they are sample data", async () => {
    await renderPage(TopicalPapersPage({ params: Promise.resolve(MATHS), searchParams: noSearch }));
    expect(screen.getByRole("heading", { level: 1, name: "Mathematics topical papers" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Mathematics topics" });
    const links = within(list).getAllByRole("link");
    expect(links).toHaveLength(10);
    expect(links[1]).toHaveAttribute("href", TOPIC_PATH);
    expect(links[1]).toHaveTextContent(/Algebra.*subtopics · \d+ sample questions/);
    expect(screen.getByText(/topics and the questions placed in them are sample data/)).toBeInTheDocument();
  });

  it("404s for subjects without topical papers and for unknown topics", async () => {
    await expect(
      TopicalPapersPage({
        params: Promise.resolve({ board: "aqa", qualification: "gcse", subject: "history" }),
        searchParams: noSearch,
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(
      TopicPage({ params: Promise.resolve({ ...MATHS, topic: "not-a-topic" }), searchParams: noSearch }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders a topic with breadcrumbs, notes link and previous/next topics", async () => {
    nav.search = new URLSearchParams();
    await renderPage(TopicPage({ params: Promise.resolve({ ...MATHS, topic: "algebra" }), searchParams: noSearch }));
    expect(screen.getByRole("heading", { level: 1, name: "Algebra" })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Topical papers" })).toHaveAttribute(
      "href",
      "/boards/caie/igcse/mathematics-0580/topical-papers",
    );
    expect(screen.getByRole("link", { name: "Revision notes for this topic" })).toHaveAttribute(
      "href",
      "/boards/caie/igcse/mathematics-0580/revision-notes/algebra",
    );
    const pager = screen.getByRole("navigation", { name: "Other topics" });
    expect(within(pager).getByRole("link", { name: /Previous topic\s*Number/ })).toBeInTheDocument();
    expect(within(pager).getByRole("link", { name: /Next topic\s*Functions and graphs/ })).toBeInTheDocument();
  });
});

describe("topic questions", () => {
  function renderQuestions(search = "") {
    nav.search = new URLSearchParams(search);
    window.history.replaceState(null, "", `${TOPIC_PATH}${search ? `?${search}` : ""}`);
    return render(
      <AppProviders>
        <TopicQuestions board="caie" qualificationSlug="igcse" subjectSlug="mathematics-0580" topicSlug="algebra" />
      </AppProviders>,
    );
  }

  it("restores filters from the URL and links each question to the reader", () => {
    renderQuestions("year=2025&sub=Equations");
    expect(selectedOption(screen.getByRole("combobox", { name: "Year" }))).toBe("2025");
    expect(selectedOption(screen.getByRole("combobox", { name: "Subtopic" }))).toBe("Equations");
    const rows = screen.getAllByRole("listitem").filter((li) => li.classList.contains("pp-row"));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toHaveTextContent("Equations");
    const qp = within(rows[0]!).getAllByRole("link")[0]!;
    expect(qp.getAttribute("href")).toMatch(/^\/boards\/caie\/igcse\/mathematics-0580\/past-papers\/2025-/);
    // The whole row opens that question paper too (owner, 12 Dec 2026), pointer only.
    for (const row of rows) {
      const open = row.querySelector("a.pp-row__open");
      expect(open).toHaveAttribute("href", within(row).getAllByRole("link")[0]!.getAttribute("href"));
      expect(open).toHaveAttribute("tabindex", "-1");
    }
  });

  it("writes filter changes to the URL and offers Clear filters", async () => {
    renderQuestions();
    chooseOption(screen.getByRole("combobox", { name: "Year" }), "2024");
    await waitFor(() => expect(window.location.search).toBe("?year=2024"));
    expect(screen.getAllByRole("heading", { level: 2 }).every((h) => h.textContent?.endsWith("2024"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("drops unknown filter values and pages long lists by series", () => {
    renderQuestions("year=1999&paper=zz");
    expect(selectedOption(screen.getByRole("combobox", { name: "Year" }))).toBe("All years");
    const more = screen.getByRole("button", { name: /Show \d+ more series/ });
    const before = screen.getAllByRole("heading", { level: 2 }).length;
    fireEvent.click(more);
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(before);
  });

  it("remembers the topic page so the reader's Back returns to it", () => {
    renderQuestions("year=2025");
    const rows = screen.getAllByRole("listitem").filter((li) => li.classList.contains("pp-row"));
    rememberListing("/elsewhere");
    fireEvent.click(within(rows[0]!).getAllByRole("link")[0]!);
    expect(
      rememberedListing(
        "/boards/caie/igcse/mathematics-0580/past-papers",
        "/boards/caie/igcse/mathematics-0580/topical-papers",
      ),
    ).toBe(`${TOPIC_PATH}?year=2025`);
  });
});

describe("revision notes and syllabus pages", () => {
  it("lists notes by topic and says they are not written yet", async () => {
    await renderPage(RevisionNotesPage({ params: Promise.resolve(MATHS), searchParams: noSearch }));
    expect(screen.getByRole("heading", { level: 1, name: "Mathematics revision notes" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Mathematics revision notes by topic" });
    expect(within(list).getAllByRole("link")[0]).toHaveAttribute(
      "href",
      "/boards/caie/igcse/mathematics-0580/revision-notes/number",
    );
    expect(screen.getAllByText(/Not written yet/).length).toBe(10);
  });

  it("lays out a note by section, with no invented note text", async () => {
    await renderPage(
      RevisionNotePage({ params: Promise.resolve({ ...MATHS, topic: "algebra" }), searchParams: noSearch }),
    );
    expect(screen.getByText("Sample layout")).toBeInTheDocument();
    const toc = screen.getByRole("navigation", { name: "On this page" });
    const anchors = within(toc).getAllByRole("link");
    expect(anchors.map((a) => a.textContent)).toEqual(["Expressions and formulae", "Equations", "Inequalities", "Sequences"]);
    expect(anchors[1]).toHaveAttribute("href", "#section-equations");
    expect(document.getElementById("section-equations")).not.toBeNull();
    expect(screen.getAllByText(/Not written yet/)).toHaveLength(4);
    expect(screen.getByRole("link", { name: /Algebra questions/ })).toHaveAttribute("href", TOPIC_PATH);
  });

  it("uses the board's term and shows the components from the sample papers", async () => {
    await renderPage(
      SyllabusPage({
        params: Promise.resolve({ board: "aqa", qualification: "gcse", subject: "biology-8461" }),
        searchParams: noSearch,
      }),
    );
    expect(screen.getByRole("heading", { level: 1, name: "Biology specification" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "The specification document" })).toBeInTheDocument();
    expect(screen.getByText("Not in this prototype")).toBeInTheDocument();
    const assessment = screen.getByRole("heading", { name: "How it is assessed" }).closest("section")!;
    const links = within(assessment).getAllByRole("link");
    expect(links[0]?.getAttribute("href")).toMatch(/^\/boards\/aqa\/gcse\/biology-8461\/past-papers/);
    expect(screen.getByText(/Durations, marks and weightings are not in the sample data/)).toBeInTheDocument();
  });

  it("calls an IB syllabus a subject guide and leaves out assessment without sample papers", async () => {
    const subject = getAllSubjects().find((s) => s.boardSlug === "ib" && s.resources.includes("syllabus"))!;
    await renderPage(
      SyllabusPage({
        params: Promise.resolve({ board: "ib", qualification: subject.qualificationSlug, subject: subject.slug }),
        searchParams: noSearch,
      }),
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/subject guide$/);
    expect(screen.queryByRole("heading", { name: "How it is assessed" })).toBeNull();
  });
});

import { ChildActivity } from "@/components/parent/child-activity";
import { ChildOverview } from "@/components/parent/child-overview";
import { ChildProgress } from "@/components/parent/child-progress";
import { ChildReports, PeriodReportPage } from "@/components/parent/child-reports";
import { ChildResults, ResultDetail } from "@/components/parent/child-results";
import { childHref, reportHref, resultHref } from "@/components/parent/nav-config";
import {
  activityTotals,
  awaitingText,
  changeText,
  compareWithPrevious,
  filterFrom,
  marksText,
  matchesFilter,
  NO_FILTER,
  percentOf,
  periodFor,
  PERIODS,
  progressSummary,
  resultFilterOptions,
  resultsNewestFirst,
  resultsSummary,
  sourceScores,
  studyWeeks,
  topicMarks,
} from "@/components/parent/overview-model";
import { PARENT_PREVIEW_KEY, type GuardianScenario, type SectionMode } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { coverage, periodReport } from "@/components/parent/report-model";
import { ALL_CATEGORIES, hiddenFor, scopeRecord, SHARE_CATEGORIES } from "@/components/parent/sharing";
import { StudentSim } from "@/components/parent/student-sim";
import { AppProviders } from "@/components/providers";
import type { ChildRecord, ResultRecord, ShareCategory } from "@/data/parent/model";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseOption, closeSelect, openSelect, selectedOption } from "./select-helpers";

/*
 * The Parent / Guardian Portal's Results, one result and Reports (Phase 1D.5): marks by marking
 * source that are never added together, attempts compared only when they can be (and why not
 * otherwise), filters built only from what is shared, report figures equal to the pages' figures
 * for the same weeks, missing records named rather than zeroed, and a category the student keeps
 * to themselves never leaking into a result, filter, count, total, chart text, label, address or
 * the printed page. Synthetic family only (PC_FIXTURES=1 in tests).
 */

const nav = vi.hoisted(() => ({ pathname: "/parent", search: "", push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const byName = (name: string) => SAMPLE_FAMILY.children.find((child) => child.name === name)!;
const AISHA = byName("Aisha");
const LEO = byName("Leo");
const NOOR = byName("Noor");
const KOFI = byName("Kofi");
const recordOf = (linkId: string) => SAMPLE_FAMILY.records[linkId]!;
const AISHA_RECORD = recordOf(AISHA.id);
const LEO_RECORD = recordOf(LEO.id);
const NOOR_RECORD = recordOf(NOOR.id);
const RECORDS: [string, ChildRecord][] = [
  [AISHA.id, AISHA_RECORD],
  [LEO.id, LEO_RECORD],
  [NOOR.id, NOOR_RECORD],
];
const AS_OF = SAMPLE_FAMILY.asOf;
const result = (record: ChildRecord, id: string) => record.results.find((item) => item.id === id)!;
const PERIOD_IDS = PERIODS.map((period) => period.id);

function preview(scenario: GuardianScenario, sections: SectionMode = "ready") {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections }));
}

function renderPortal(pathname: string, page: ReactNode, search = "") {
  nav.pathname = pathname;
  nav.search = search;
  return render(
    <AppProviders>
      <ParentShell>{page}</ParentShell>
    </AppProviders>,
  );
}

/** A page with the reviewer's student simulation beside it, so sharing can change while it is open. */
function renderWithSim(pathname: string, linkId: string, page: ReactNode, search = "") {
  return renderPortal(
    pathname,
    <>
      <div data-testid="page">{page}</div>
      <StudentSim linkId={linkId} />
    </>,
    search,
  );
}

const sim = () => screen.findByRole("complementary", { name: "Simulate the student’s side" });
const labelOf = (category: ShareCategory) => SHARE_CATEGORIES.find((item) => item.id === category)!.label;

/** Turns categories off (or back on) as the student would, while the page stays on screen. */
async function toggleSharing(...categories: ShareCategory[]) {
  const side = await sim();
  for (const category of categories) {
    const box = within(side).getByRole("checkbox", { name: labelOf(category) });
    const was = box.matches(":checked") || box.getAttribute("aria-checked") === "true";
    await act(async () => {
      fireEvent.click(box);
    });
    await waitFor(() => (was ? expect(box).not.toBeChecked() : expect(box).toBeChecked()));
  }
}

const region = (name: string) => screen.getByRole("region", { name });
const page = () => screen.getByTestId("page");
const main = () => document.querySelector("main")!;
const ariaLabels = (root: Element) => [...root.querySelectorAll("[aria-label]")].map((node) => node.getAttribute("aria-label")!);
const hrefs = (root: Element) => [...root.querySelectorAll("a[href]")].map((node) => node.getAttribute("href")!);
/** Each body row's cells, as text: a table's figures, read as a person would. */
const rowsOf = (table: Element) => [...table.querySelectorAll("tbody tr")].map((row) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent!.trim()));
const resultLinks = (root: Element) => within(root as HTMLElement).queryAllByRole("link").filter((link) => /\/results\/rs-/.test(link.getAttribute("href") ?? ""));
/** A page's figures: everything but its fixed "About" explanations of the words it uses. */
function figures(root: Element): string {
  const copy = root.cloneNode(true) as Element;
  copy.querySelectorAll(".gd-rabout, .gd-more").forEach((node) => node.remove());
  return copy.textContent ?? "";
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockReset();
  nav.replace.mockReset();
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/* ---------- The one derivation model ---------- */

describe("marks by marking source", () => {
  it("keeps answer-key and self-marked marks apart, with a percentage only within one source once fully marked", () => {
    const physics = result(AISHA_RECORD, "rs-41a");
    expect(sourceScores(physics)).toEqual([{ source: "answerKey", score: physics.answerKey, percent: 78 }]);
    const both = result(AISHA_RECORD, "rs-35e");
    expect(sourceScores(both).map((item) => [item.source, item.percent])).toEqual([
      ["answerKey", 47],
      ["selfMarked", 60],
    ]);
    // Missing marks: written answers still to self-mark are neither right nor wrong, and no percentage yet.
    const waiting = result(AISHA_RECORD, "rs-29f");
    expect(percentOf(waiting.selfMarked!)).toBeNull();
    expect(marksText(waiting.selfMarked!)).toBe("4 of 8 marks so far");
    expect(awaitingText(waiting.selfMarked!)).toBe("6 marks still to self-mark");
    expect(percentOf(waiting.answerKey!)).toBe(60);
  });

  it("adds every topic up to its result's marks, and names topics under the evidence minimum without their marks", () => {
    for (const [, record] of RECORDS) {
      for (const item of record.results) {
        if (!item.topics) continue;
        for (const source of ["answerKey", "selfMarked"] as const) {
          const total = item[source];
          const topics = item.topics.filter((topic) => topic[source]);
          if (!total) {
            expect(topics).toEqual([]);
            continue;
          }
          expect(topics.reduce((sum, topic) => sum + topic[source]!.earned, 0), `${item.id} ${source} earned`).toBe(total.earned);
          expect(topics.reduce((sum, topic) => sum + topic[source]!.available, 0), `${item.id} ${source} available`).toBe(total.available);
        }
      }
    }
    expect(topicMarks(result(AISHA_RECORD, "rs-41a")).few.map((topic) => topic.name)).toEqual(["Space physics"]);
    expect(topicMarks(result(LEO_RECORD, "rs-52b")).few.map((topic) => topic.name)).toEqual(["Integration"]);
  });

  it("counts results, never marks: no overall score, average or ranking", () => {
    expect(resultsSummary(AISHA_RECORD.results)).toEqual({ total: 6, mocks: 3, tests: 3, subjects: 3, marking: 1, bySource: { answerKey: 5, selfMarked: 3 }, first: "2026-11-04", firstWeekOnly: false });
    expect(Object.keys(resultsSummary(AISHA_RECORD.results))).not.toEqual(expect.arrayContaining(["average", "score", "percent"]));
    expect(resultsSummary([])).toMatchObject({ total: 0, first: null });
  });
});

describe("comparing attempts", () => {
  const base = result(AISHA_RECORD, "rs-41a");
  const attempt = (id: string, day: string, marks: Partial<Pick<ResultRecord, "answerKey" | "selfMarked" | "version">>): ResultRecord => ({
    ...base,
    id,
    day: day as ResultRecord["day"],
    answerKey: undefined,
    selfMarked: undefined,
    topics: undefined,
    ...marks,
  });

  it("compares the same mock at the same version within one source", () => {
    expect(compareWithPrevious(base, AISHA_RECORD.results)).toMatchObject({ kind: "compared", previous: { id: "rs-27d" }, changes: [{ source: "answerKey", delta: 5, direction: "up" }] });
    expect(compareWithPrevious(result(LEO_RECORD, "rs-52b"), LEO_RECORD.results)).toMatchObject({ kind: "compared", changes: [{ source: "selfMarked", delta: 5 }] });
    // A first attempt has nothing to compare with.
    expect(compareWithPrevious(result(AISHA_RECORD, "rs-27d"), AISHA_RECORD.results)).toBeNull();
    expect(compareWithPrevious(result(AISHA_RECORD, "rs-38c"), AISHA_RECORD.results)).toBeNull();
  });

  it("explains each reason it doesn't compare: other questions, other marking, marks still to come", () => {
    expect(compareWithPrevious(result(AISHA_RECORD, "rs-35e"), AISHA_RECORD.results)).toMatchObject({ kind: "not-compared", reason: "version", previous: { id: "rs-22b" } });
    const keyFirst = attempt("x1", "2026-11-01", { answerKey: { earned: 20, available: 40 } });
    const selfLater = attempt("x2", "2026-11-08", { selfMarked: { earned: 25, available: 40 } });
    expect(compareWithPrevious(selfLater, [selfLater, keyFirst])).toMatchObject({ kind: "not-compared", reason: "marking" });
    const waiting = attempt("x3", "2026-11-15", { selfMarked: { earned: 10, available: 20, awaiting: 20 } });
    expect(compareWithPrevious(waiting, [waiting, selfLater])).toMatchObject({ kind: "not-compared", reason: "unmarked" });
    // Out of different totals at the same version: never guessed at, and never called "still being marked".
    const otherTotal = attempt("x4", "2026-11-22", { selfMarked: { earned: 30, available: 50 } });
    expect(compareWithPrevious(otherTotal, [otherTotal, selfLater])).toMatchObject({ kind: "not-compared", reason: "total" });
  });

  it("words a change plainly, never as a percentage across sources", () => {
    expect(changeText({ delta: 5 })).toBe("Up 5 marks");
    expect(changeText({ delta: 1 })).toBe("Up 1 mark");
    expect(changeText({ delta: -3 })).toBe("3 marks fewer");
    expect(changeText({ delta: 0 })).toBe("No change");
    const same = attempt("y1", "2026-11-01", { answerKey: { earned: 30, available: 40 } });
    const again = attempt("y2", "2026-11-08", { answerKey: { earned: 30, available: 40 } });
    expect(compareWithPrevious(again, [again, same])).toMatchObject({ changes: [{ delta: 0, direction: "same" }] });
  });
});

describe("filters", () => {
  it("offers only filters that narrow, with counts from the shared results alone", () => {
    const aisha = resultFilterOptions(AISHA_RECORD.results, AISHA_RECORD.week.start);
    expect(aisha.subjects.map((option) => `${option.label} ${option.count}`)).toEqual(["Chemistry 0620 2", "Mathematics 0580 1", "Physics 0625 3"]);
    expect(aisha.kinds.map((option) => `${option.label} ${option.count}`)).toEqual(["Mock exams 3", "Practice tests 3"]);
    // Last 8 weeks holds every result, so it wouldn't narrow anything.
    expect(aisha.periods.map((option) => `${option.value} ${option.count}`)).toEqual(["this-week 3", "last-week 1", "last-4-weeks 5"]);
    const leo = resultFilterOptions(LEO_RECORD.results, LEO_RECORD.week.start);
    expect(leo.subjects.map((option) => option.value)).toEqual(["mathematics-9709", "physics-9702"]);
    expect(leo.kinds).toEqual([]);
    expect(leo.periods.map((option) => option.value)).toEqual(["this-week"]);
    // With results not shared there is nothing to filter, and nothing to count.
    const hidden = scopeRecord(AISHA_RECORD, hiddenFor(ALL_CATEGORIES.filter((category) => category !== "results")))!;
    expect(resultFilterOptions(hidden.results, hidden.week.start)).toEqual({ subjects: [], kinds: [], periods: [] });
  });

  it("reads filters from the address and ignores what isn't offered", () => {
    const options = resultFilterOptions(AISHA_RECORD.results, AISHA_RECORD.week.start);
    const read = (query: string) => filterFrom(new URLSearchParams(query), options);
    expect(read("subject=physics-0625&type=test&period=last-week")).toEqual({ subject: "physics-0625", kind: "test", period: "last-week" });
    expect(read("subject=biology-0610&type=grade&period=last-8-weeks")).toEqual(NO_FILTER);
    const physicsTests = AISHA_RECORD.results.filter((item) => matchesFilter(item, read("subject=physics-0625&type=test"), AISHA_RECORD.week.start));
    expect(physicsTests.map((item) => item.id)).toEqual(["rs-29f"]);
  });
});

describe("report periods and missing records", () => {
  it("counts whole weeks back from the record's week", () => {
    expect(periodFor("last-4-weeks", "2026-12-07")).toEqual({
      id: "last-4-weeks",
      label: "Last 4 weeks",
      start: "2026-11-16",
      end: "2026-12-13",
      weeks: ["2026-12-07", "2026-11-30", "2026-11-23", "2026-11-16"],
    });
    expect(periodFor("last-week", "2026-12-07")).toMatchObject({ start: "2026-11-30", end: "2026-12-06" });
  });

  it("names days before records began and weeks with no records, never as no study", () => {
    const noor = periodReport(NOOR_RECORD, "last-4-weeks", AS_OF, new Set());
    expect(noor.coverage).toEqual({ known: true, days: 28, recorded: 19, gaps: [{ from: "2026-11-16", to: "2026-11-24" }] });
    expect(noor.weeks.map((week) => week.kind)).toEqual(["recorded", "recorded", "recorded", "no-records"]);
    const aisha = periodReport(AISHA_RECORD, "last-8-weeks", AS_OF, new Set());
    expect(aisha.coverage.gaps).toEqual([{ from: "2026-10-19", to: "2026-11-01" }]);
    // A held week with nothing done is a recorded week of no study, not a gap.
    const quiet = aisha.weeks.find((week) => week.kind === "recorded" && week.week.start === "2026-11-16");
    expect(quiet).toMatchObject({ week: { studied: 0, total: 0, recorded: 7 } });
    expect(periodReport(AISHA_RECORD, "last-4-weeks", AS_OF, new Set()).coverage.gaps).toEqual([]);
  });

  it("tells which days have records only through what is shared", () => {
    const daysHidden = hiddenFor(ALL_CATEGORIES.filter((category) => category !== "days"));
    const byWeek = coverage(scopeRecord(NOOR_RECORD, daysHidden)!, periodFor("last-4-weeks", NOOR_RECORD.week.start), AS_OF, daysHidden);
    // Where records begin goes with study days: without them only the missing week is known.
    expect(byWeek.gaps).toEqual([{ from: "2026-11-16", to: "2026-11-22" }]);
    const neither = hiddenFor(["practice", "results", "completion"]);
    expect(coverage(scopeRecord(NOOR_RECORD, neither)!, periodFor("last-4-weeks", NOOR_RECORD.week.start), AS_OF, neither)).toEqual({ known: false, days: 28, recorded: 0, gaps: [] });
  });
});

describe("a report agrees with the pages, figure for figure", () => {
  const sharings: [string, ReadonlySet<ShareCategory>][] = [
    ["everything shared", new Set()],
    ["shares less", hiddenFor(SAMPLE_FAMILY.sharesLess.shared)],
    ["days only", hiddenFor(["days"])],
    ["finished only", hiddenFor(["finished"])],
  ];
  for (const [label, hidden] of sharings) {
    it(`for each child and period: ${label}`, () => {
      for (const [, full] of RECORDS) {
        const record = scopeRecord(full, hidden)!;
        const weeks = studyWeeks(record, AS_OF);
        for (const id of PERIOD_IDS) {
          const report = periodReport(record, id, AS_OF, hidden);
          const inPeriod = weeks.filter((week) => report.period.weeks.includes(week.start));
          // Activity's weeks and totals.
          expect(report.finished).toEqual(activityTotals(inPeriod));
          expect(report.finishedTotal).toBe(inPeriod.reduce((sum, week) => sum + week.total, 0));
          expect(report.studied).toBe(inPeriod.reduce((sum, week) => sum + week.studied, 0));
          // Results, as the Results page's period filter shows them.
          const filtered = resultsNewestFirst(record.results).filter((item) => matchesFilter(item, { ...NO_FILTER, period: id }, record.week.start));
          expect(report.results.map((item) => item.id)).toEqual(filtered.map((item) => item.id));
          // Activity and Results agree: each period's finished mocks and tests are its results.
          if (!hidden.has("finished") && !hidden.has("results")) {
            expect(report.finished.mock).toBe(report.results.filter((item) => item.kind === "mock").length);
            expect(report.finished.test).toBe(report.results.filter((item) => item.kind === "test").length);
          }
          // Progress's figures, so far.
          expect(report.progress).toEqual(progressSummary(record));
        }
      }
    });
  }
});

/* ---------- Results (S10) ---------- */

describe("Results", () => {
  it("lists each result newest first with its marks by source and its comparison, and no combined score", async () => {
    renderPortal(childHref(AISHA.id, "results"), <ChildResults linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Results" })).toBeInTheDocument();
    const list = await screen.findByRole("list", { name: "Results, newest first" });
    expect(resultLinks(list).map((link) => link.getAttribute("href"))).toEqual(resultsNewestFirst(AISHA_RECORD.results).map((item) => resultHref(AISHA.id, item.id)));
    const row = (id: string) => list.querySelector(`a[href="${resultHref(AISHA.id, id)}"]`)!.closest("li")!;
    const physics = row("rs-41a");
    expect(physics).toHaveTextContent("Answer key: 31 of 40 marks (78%)");
    expect(physics).toHaveTextContent("Up 5 marks from the previous attempt (26 of 40, answer key, 26 November 2026)");
    const both = row("rs-35e");
    expect(both).toHaveTextContent("Answer key: 7 of 15 marks (47%)");
    expect(both).toHaveTextContent("Self-marked: 6 of 10 marks (60%)");
    expect(both).toHaveTextContent("Not compared with the previous attempt (4 November 2026): the questions were updated");
    const waiting = row("rs-29f");
    expect(waiting).toHaveTextContent("Self-marked: 4 of 8 marks so far · 6 marks still to self-mark");
    expect(waiting).not.toHaveTextContent(/4 of 8 marks so far \(/);
    // Never added together, never an average, never a grade.
    expect(figures(main()).match(/13 of 25|10 of 18|\baverage\b|overall|\b(?:predicted|grade):? [A-G]\*?\b/i)?.[0]).toBeUndefined();
    const facts = region("Results so far");
    expect(within(facts).getByText("Latest: Paper 2 mock, Physics 0625, on Thursday 10 December 2026.")).toBeInTheDocument();
    expect(facts).toHaveTextContent("Results6");
    expect(facts).toHaveTextContent("Still being marked1");
  });

  it("filters by subject, type and period, keeps them in the address and resets them", async () => {
    renderPortal(childHref(AISHA.id, "results"), <ChildResults linkId={AISHA.id} />);
    const filters = await screen.findByRole("group", { name: "Filter results" });
    const subject = within(filters).getByRole("combobox", { name: "Subject" });
    const listbox = openSelect(subject);
    expect(within(listbox).getAllByRole("option").map((option) => option.textContent)).toEqual(["All subjects", "Chemistry 0620 (2)", "Mathematics 0580 (1)", "Physics 0625 (3)"]);
    closeSelect(listbox);
    chooseOption(subject, "Physics 0625 (3)");
    await waitFor(() => expect(window.location.search).toBe("?subject=physics-0625"));
    chooseOption(within(filters).getByRole("combobox", { name: "Type" }), "Practice tests (3)");
    await waitFor(() => expect(window.location.search).toBe("?subject=physics-0625&type=test"));
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.getByText("Showing 1 of 6 results")).toBeInTheDocument();
    expect(resultLinks(screen.getByRole("list", { name: "Results matching the filters" })).map((link) => link.textContent)).toEqual(["Physics 0625 · Custom test: Electricity and magnetism"]);
    chooseOption(within(filters).getByRole("combobox", { name: "Period" }), "This week (3)");
    await waitFor(() => expect(main().querySelector(".gd-nomatch")).toHaveTextContent("No results match these filters."));
    fireEvent.click(within(main().querySelector<HTMLElement>(".gd-nomatch")!).getByRole("button", { name: "Reset filters" }));
    await waitFor(() => expect(window.location.search).toBe(""));
    expect(screen.getByText("6 results, newest first")).toBeInTheDocument();
  });

  it("restores filters from a shared address, ignoring values that aren't offered", async () => {
    renderPortal(childHref(AISHA.id, "results"), <ChildResults linkId={AISHA.id} />, "subject=chemistry-0620&period=last-8-weeks");
    const filters = await screen.findByRole("group", { name: "Filter results" });
    expect(selectedOption(within(filters).getByRole("combobox", { name: "Subject" }))).toBe("Chemistry 0620 (2)");
    expect(selectedOption(within(filters).getByRole("combobox", { name: "Period" }))).toBe("Any time");
    expect(screen.getByText("Showing 2 of 6 results")).toBeInTheDocument();
  });

  it("offers no filter that wouldn't narrow the list", async () => {
    renderPortal(childHref(LEO.id, "results"), <ChildResults linkId={LEO.id} />);
    const filters = await screen.findByRole("group", { name: "Filter results" });
    expect(within(filters).getAllByRole("combobox").map((box) => box.getAttribute("aria-label"))).toEqual(["Subject", "Period"]);
  });

  it("says when there are no results yet, and when a linked child has no record or no subjects", async () => {
    preview("one-subject");
    const noor = renderPortal(childHref(NOOR.id, "results"), <ChildResults linkId={NOOR.id} />);
    expect(await screen.findByText("No mock exams or practice tests yet")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter results" })).not.toBeInTheDocument();
    noor.unmount();
    preview("no-subjects");
    renderPortal(childHref(KOFI.id, "results"), <ChildResults linkId={KOFI.id} />);
    expect(await screen.findByText("No mock exams or practice tests yet")).toBeInTheDocument();
  });

  it("switches child to the other child's Results, never the result or the filters", async () => {
    renderPortal(resultHref(AISHA.id, "rs-41a"), <ResultDetail linkId={AISHA.id} resultId="rs-41a" />, "");
    fireEvent.click(await screen.findByRole("button", { name: "Aisha, CAIE IGCSE, switch child" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Leo/ }));
    expect(nav.push).toHaveBeenCalledWith(childHref(LEO.id, "results"));
  });
});

/* ---------- One result (S11) ---------- */

describe("one result", () => {
  it("shows marks by source, by topic and the comparison with the earlier attempt", async () => {
    renderPortal(resultHref(AISHA.id, "rs-41a"), <ResultDetail linkId={AISHA.id} resultId="rs-41a" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Paper 2 mock" })).toBeInTheDocument();
    expect(screen.getByText("Physics 0625 · Mock exam · Timed · Thursday 10 December 2026")).toBeInTheDocument();
    const marks = region("Marks by marking source");
    expect(marks).toHaveTextContent("Answer key");
    expect(marks).toHaveTextContent("31 of 40 marks78%");
    expect(within(marks).queryByText(/Self-marked/)).not.toBeInTheDocument();
    const topics = region("By topic");
    const table = within(topics).getByRole("table");
    expect(rowsOf(table).map((row) => row[0])).not.toContain("Space physics");
    expect(topics).toHaveTextContent("Space physics: fewer than 3 questions is too few to judge");
    const attempts = region("Attempts of this mock");
    expect(within(attempts).getByRole("list", { name: "Compared with the previous attempt, 26 November 2026" })).toHaveTextContent(
      "Up 5 marks by answer key: 26 of 40 marks on 26 November 2026, 31 of 40 this time.",
    );
    const every = within(attempts).getByRole("list", { name: "Every attempt of this mock, oldest first" });
    expect(within(every).getByRole("link", { name: "26 November 2026" })).toHaveAttribute("href", resultHref(AISHA.id, "rs-27d"));
    expect(every.querySelector('[aria-current="true"]')).toHaveTextContent("Attempt 210 December 2026 This attempt");
  });

  it("keeps both sources apart in one result and its topics, and says why an earlier attempt isn't compared", async () => {
    renderPortal(resultHref(AISHA.id, "rs-35e"), <ResultDetail linkId={AISHA.id} resultId="rs-35e" />);
    const marks = await screen.findByRole("region", { name: "Marks by marking source" });
    expect(marks).toHaveTextContent("7 of 15 marks47%");
    expect(marks).toHaveTextContent("6 of 10 marks60%");
    expect(marks).toHaveTextContent("Answer-key and self-marked marks are shown apart and never added together.");
    expect(main().textContent).not.toMatch(/13 of 25|52%/);
    expect(rowsOf(within(region("By topic")).getByRole("table"))).toEqual([["Stoichiometry", "18", "7 of 15 marks (47%)", "6 of 10 marks (60%)"]]);
    const attempts = region("Attempts of this test");
    expect(attempts).toHaveTextContent("Not compared with the previous attempt (4 November 2026). The questions were updated between the two attempts");
    expect(attempts).toHaveTextContent("Earlier questions, not compared");
  });

  it("shows marks still to self-mark as so far, with no percentage", async () => {
    renderPortal(resultHref(AISHA.id, "rs-29f"), <ResultDetail linkId={AISHA.id} resultId="rs-29f" />);
    const marks = await screen.findByRole("region", { name: "Marks by marking source" });
    expect(marks).toHaveTextContent("Some written answers are still to be self-marked, so these marks are not final.");
    expect(marks).toHaveTextContent("4 of 8 marks so far6 marks still to self-mark. A percentage shows once every answer is marked.");
    expect(marks.querySelectorAll(".gd-meter__track")).toHaveLength(1);
    expect(region("Attempts of this test")).toHaveTextContent("This is the only attempt of this test so far.");
  });

  it("answers another child's result, an unknown one and a hidden one without saying whether it exists", async () => {
    const other = renderPortal(resultHref(AISHA.id, "rs-52b"), <ResultDetail linkId={AISHA.id} resultId="rs-52b" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This result isn’t here" })).toBeInTheDocument();
    expect(main()).not.toHaveTextContent(/Mathematics 9709|Leo/);
    other.unmount();
    const unknown = renderPortal(resultHref(AISHA.id, "rs-nope"), <ResultDetail linkId={AISHA.id} resultId="rs-nope" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This result isn’t here" })).toBeInTheDocument();
    unknown.unmount();
    preview("shares-less");
    const texts: string[] = [];
    for (const id of ["rs-41a", "rs-nope"]) {
      const view = renderPortal(resultHref(AISHA.id, id), <ResultDetail linkId={AISHA.id} resultId={id} />);
      await waitFor(() => expect(main().querySelector(".gd-ns")).toHaveTextContent("Mock and test results: not shared. Aisha chooses what to share with you."));
      expect(main()).not.toHaveTextContent(/Paper 2 mock|31 of 40|isn’t here/);
      texts.push(main().textContent!);
      view.unmount();
    }
    expect(texts[0]).toBe(texts[1]);
    preview("ended");
    renderPortal(resultHref(LEO.id, "rs-52b"), <ResultDetail linkId={LEO.id} resultId="rs-52b" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
    expect(main()).not.toHaveTextContent(/Leo|Mathematics/);
  });
});

/* ---------- Reports (S13, S14) ---------- */

describe("Reports", () => {
  it("lists the periods with their dates and coverage", async () => {
    preview("one-subject");
    renderPortal(childHref(NOOR.id, "reports"), <ChildReports linkId={NOOR.id} />);
    const periods = await screen.findByRole("list", { name: "Report periods" });
    expect(within(periods).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual(PERIODS.map((period) => [period.label, reportHref(NOOR.id, period.id)]));
    const four = within(periods).getByRole("link", { name: "Last 4 weeks" }).closest("li")!;
    expect(four).toHaveTextContent("Monday 16 November 2026 to Sunday 13 December 2026");
    expect(four).toHaveTextContent("No records for 16 Nov to 24 November 2026.");
    expect(within(periods).getByRole("link", { name: "This week" }).closest("li")).toHaveTextContent("Records cover the whole period.");
    // The browser's own print only: no file, download, email, schedule or sharing link.
    expect(screen.queryAllByRole("button").concat(screen.queryAllByRole("link")).filter((control) => /download|pdf|csv|email|schedule|share/i.test(control.textContent ?? ""))).toEqual([]);
  });

  it("prints a document of the period whose figures match the pages", async () => {
    const report = renderPortal(reportHref(AISHA.id, "last-4-weeks"), <PeriodReportPage linkId={AISHA.id} periodId="last-4-weeks" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Aisha’s report: last 4 weeks" })).toBeInTheDocument();
    const model = periodReport(AISHA_RECORD, "last-4-weeks", AS_OF, new Set());
    const article = screen.getByRole("article");
    expect(article).toHaveTextContent("Reporting periodLast 4 weeks: Monday 16 November 2026 to Sunday 13 December 2026");
    const summary = rowsOf(within(region("Summary figures")).getByRole("table"));
    expect(summary).toEqual([
      ["Study days", `Studied on ${model.studied} of ${model.recordedDays} days with records`, "This period"],
      ["Activities finished", `${model.finishedTotal} activities`, "This period"],
      ["Mock exams and practice tests", "5 results", "This period"],
      ["Topics", expect.stringMatching(/may need practice$/), "So far"],
      ["Questions marked", expect.stringMatching(/answer key/), "So far"],
    ]);
    const reportRows = rowsOf(within(region("Activities finished by type")).getByRole("table")).map((row) => row.slice(1));
    const resultIds = resultLinks(region("Results in this period")).map((link) => link.getAttribute("href"));
    // The print button uses the browser's own print, and nothing else.
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Print report" }));
    expect(print).toHaveBeenCalledTimes(1);
    report.unmount();

    const activity = renderPortal(childHref(AISHA.id, "activity"), <ChildActivity linkId={AISHA.id} />);
    const weekly = await screen.findByRole("region", { name: "Activities finished each week, by type" });
    expect(rowsOf(within(weekly).getByRole("table")).slice(0, 4).map((row) => row.slice(1))).toEqual(reportRows);
    activity.unmount();

    renderPortal(childHref(AISHA.id, "results"), <ChildResults linkId={AISHA.id} />, "period=last-4-weeks");
    const filtered = await screen.findByRole("list", { name: "Results matching the filters" });
    expect(resultLinks(filtered).map((link) => link.getAttribute("href"))).toEqual(resultIds);
  });

  it("agrees with Progress for the so-far figures", async () => {
    const report = renderPortal(reportHref(LEO.id, "this-week"), <PeriodReportPage linkId={LEO.id} periodId="this-week" />);
    const practice = await screen.findByRole("region", { name: "Practice by subject, so far" });
    const reportSubjects = rowsOf(within(practice).getByRole("table")).map((row) => row[0]);
    const reportMarked = rowsOf(within(practice).getByRole("table")).map((row) => row[2] ?? "");
    report.unmount();
    renderPortal(childHref(LEO.id, "progress"), <ChildProgress linkId={LEO.id} />);
    const subjects = await screen.findByRole("region", { name: "Subjects" });
    expect(within(subjects).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(reportSubjects);
    expect(reportMarked.filter((marked) => marked && marked !== "None yet")).not.toEqual([]);
    for (const marked of reportMarked) if (marked && marked !== "None yet") expect(subjects).toHaveTextContent(marked);
  });

  it("names the weeks with no records on screen and in the chart's text, never as zero", async () => {
    renderPortal(reportHref(AISHA.id, "last-8-weeks"), <PeriodReportPage linkId={AISHA.id} periodId="last-8-weeks" />);
    const gap = await screen.findByRole("note");
    expect(gap).toHaveTextContent("Part of this period has no records. No records for 19 Oct to 1 November 2026.");
    const finished = region("Activities finished");
    const chart = within(finished).getByRole("img");
    expect(chart.getAttribute("aria-label")).toMatch(/^Activities finished each week: Week of 19 October 2026, no records; Week of 26 October 2026, no records; Week of 2 November 2026, \d+;/);
    expect(rowsOf(within(finished).getByRole("table")).filter((row) => row[1] === "No records for this week")).toHaveLength(2);
    expect(rowsOf(within(region("Study days")).getByRole("table")).filter((row) => row[1] === "No records for this week")).toHaveLength(2);
    expect(finished).toHaveTextContent("Weeks without records aren’t counted.");
  });

  it("answers a period that isn't one, and a child with nothing recorded", async () => {
    const bad = renderPortal(reportHref(AISHA.id, "last-year"), <PeriodReportPage linkId={AISHA.id} periodId="last-year" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This report isn’t available" })).toBeInTheDocument();
    bad.unmount();
    preview("no-subjects");
    renderPortal(reportHref(KOFI.id, "this-week"), <PeriodReportPage linkId={KOFI.id} periodId="this-week" />);
    expect(await screen.findByText("No report yet")).toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveTextContent("SubjectsNo subjects yet");
    expect(screen.queryByRole("button", { name: "Print report" })).not.toBeInTheDocument();
  });

  it("switches child to the other child's Reports, never the period", async () => {
    renderPortal(reportHref(AISHA.id, "last-8-weeks"), <PeriodReportPage linkId={AISHA.id} periodId="last-8-weeks" />);
    fireEvent.click(await screen.findByRole("button", { name: "Aisha, CAIE IGCSE, switch child" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Leo/ }));
    expect(nav.push).toHaveBeenCalledWith(childHref(LEO.id, "reports"));
  });
});

/* ---------- Not shared never leaks ---------- */

/** What each category's figures look like on Results and in a report: none may show once it is off. */
const LEAKS: Record<ShareCategory, RegExp> = {
  practice: /topics? across|topics? may need practice|\d+ by answer key|\d+ self-marked|\(\d+ questions?\)|\d+ (?:Needs practice|Developing|Stronger|Not enough)/,
  results: /Paper \d mock|Custom test|Marks by source|Previous attempt|\d+ results?\b|rs-\d/,
  completion: /lessons? watched|\d+ topic (?:videos?|notes?)\b|No topic (?:videos|notes)|isn’t following a course/,
  days: /Studied on \d|\d of 7\b|days? with records|No study that day/,
  finished: /\d+ activit(?:y|ies)\b|Nothing finished|Activities finished each week:/,
};

describe("a category the student keeps to themselves", () => {
  for (const category of ALL_CATEGORIES) {
    it(`never leaks into a report, shared and not shared: ${category}`, async () => {
      renderWithSim(reportHref(AISHA.id, "last-4-weeks"), AISHA.id, <PeriodReportPage linkId={AISHA.id} periodId="last-4-weeks" />);
      await sim();
      const article = () => within(page()).getByRole("article");
      await waitFor(() => expect(article()).toHaveTextContent(/Summary/));
      expect(article().textContent).not.toMatch(/not shared|Not shared by/);
      expect(figures(article())).toMatch(LEAKS[category]);
      await toggleSharing(category);
      const label = labelOf(category);
      await waitFor(() => expect(article()).toHaveTextContent(`${label}: not shared. Aisha chooses what to share with you.`));
      // Nothing of the category in the text, the labels or the addresses: on screen and so on paper.
      // The matched words, if any, so a failure names what leaked.
      expect(figures(article()).match(LEAKS[category])?.[0]).toBeUndefined();
      expect(ariaLabels(article()).join(" ").match(LEAKS[category])?.[0]).toBeUndefined();
      if (category === "results") expect(hrefs(article()).filter((href) => /\/results\//.test(href))).toEqual([]);
      if (category === "finished") expect(article().querySelector(".gd-chart")).toBeNull();
      if (category === "days") expect(article().querySelector(".gd-rdays, .gd-rgap")).toBeNull();
      // Turned back on before printing, the open report shows it again.
      await toggleSharing(category);
      await waitFor(() => expect(article().textContent).not.toMatch(/not shared/));
      expect(figures(article())).toMatch(LEAKS[category]);
    });
  }

  it("never leaks results into Results, its filters, counts, labels or addresses", async () => {
    renderWithSim(childHref(AISHA.id, "results"), AISHA.id, <ChildResults linkId={AISHA.id} />, "subject=physics-0625");
    expect(await within(page()).findByRole("group", { name: "Filter results" })).toBeInTheDocument();
    await toggleSharing("results");
    await waitFor(() => expect(page()).toHaveTextContent("Mock and test results: not shared. Aisha chooses what to share with you."));
    expect(within(page()).queryByRole("group", { name: "Filter results" })).not.toBeInTheDocument();
    expect(within(page()).queryAllByRole("combobox")).toEqual([]);
    expect(page().textContent).not.toMatch(LEAKS.results);
    expect(page().textContent).not.toMatch(/Physics 0625|Chemistry|Latest:|Showing|newest first|\d+ of \d+ marks/);
    expect(ariaLabels(page()).join(" ")).not.toMatch(/Results|Physics|Marks by topic/);
    expect(hrefs(page()).filter((href) => /\/results\//.test(href))).toEqual([]);
  });

  it("with every optional category restricted, the report shows the student and period, and no figure", async () => {
    preview("shares-nothing");
    renderPortal(reportHref(AISHA.id, "last-4-weeks"), <PeriodReportPage linkId={AISHA.id} periodId="last-4-weeks" />);
    const article = await screen.findByRole("article");
    await waitFor(() => expect(article.querySelectorAll(".gd-ns")).toHaveLength(6));
    expect(rowsOf(within(region("Summary figures")).getByRole("table")).map((row) => row[1])).toEqual(Array(5).fill("Not shared by Aisha"));
    expect(article).not.toHaveTextContent(/No records for|Records cover/);
    for (const category of ALL_CATEGORIES) expect(figures(article)).not.toMatch(LEAKS[category]);
    expect(article.querySelector(".gd-chart, .gd-rdays, .gd-rres, .gd-rgap, .gd-meter")).toBeNull();
    expect(article).toHaveTextContent("StudentAisha");
  });

  it("with sharing partly restricted, the Reports list says which days have records only by what is shared", async () => {
    preview("shares-nothing");
    renderPortal(childHref(AISHA.id, "reports"), <ChildReports linkId={AISHA.id} />);
    const periods = await screen.findByRole("list", { name: "Report periods" });
    expect(within(periods).getAllByText("Which days have records isn’t shared with you.")).toHaveLength(PERIODS.length);
  });

  it("keeps the overview's results in step with the Results page", async () => {
    renderPortal(childHref(LEO.id), <ChildOverview linkId={LEO.id} />);
    const recent = await screen.findByRole("region", { name: "Recent results" });
    const overview = resultLinks(recent).map((link) => link.getAttribute("href"));
    expect(overview).toEqual(resultsNewestFirst(LEO_RECORD.results).slice(0, 3).map((item) => resultHref(LEO.id, item.id)));
  });
});

/* ---------- Loading and errors ---------- */

describe("sections load and fail on their own", () => {
  it("keeps the shell usable while Results, a result and a report load", async () => {
    preview("two-children", "loading");
    const results = renderPortal(childHref(AISHA.id, "results"), <ChildResults linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Results" })).toBeInTheDocument();
    expect(screen.getAllByRole("status", { name: /^Loading / })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Aisha, CAIE IGCSE, switch child" })).toBeEnabled();
    results.unmount();
    renderPortal(reportHref(AISHA.id, "last-4-weeks"), <PeriodReportPage linkId={AISHA.id} periodId="last-4-weeks" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Aisha’s report: last 4 weeks" })).toBeInTheDocument();
    expect(screen.getAllByRole("status", { name: /^Loading / })).toHaveLength(7);
  });

  it("fails one section on its own on each page, and loads it on Try again", async () => {
    preview("two-children", "error");
    const results = renderPortal(childHref(AISHA.id, "results"), <ChildResults linkId={AISHA.id} />);
    const list = await screen.findByRole("region", { name: "Mock exams and practice tests" });
    expect(within(list).getByRole("alert")).toHaveTextContent("Mock exams and practice tests didn’t load. The rest of the page still works.");
    expect(within(region("Results so far")).queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(within(list).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(within(list).getByRole("list", { name: "Results, newest first" })).toBeInTheDocument());
    await waitFor(() => expect(within(list).getByRole("heading", { level: 2 })).toHaveFocus());
    results.unmount();

    const detail = renderPortal(resultHref(AISHA.id, "rs-41a"), <ResultDetail linkId={AISHA.id} resultId="rs-41a" />);
    const topics = await screen.findByRole("region", { name: "By topic" });
    expect(within(topics).getByRole("alert")).toBeInTheDocument();
    expect(within(region("Marks by marking source")).queryByRole("alert")).not.toBeInTheDocument();
    detail.unmount();

    renderPortal(reportHref(AISHA.id, "last-4-weeks"), <PeriodReportPage linkId={AISHA.id} periodId="last-4-weeks" />);
    const resultsSection = await screen.findByRole("region", { name: "Mock exam and practice test results" });
    expect(within(resultsSection).getByRole("alert")).toBeInTheDocument();
    expect(within(region("Summary")).queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(within(resultsSection).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(within(resultsSection).getByRole("table")).toBeInTheDocument());
  });
});

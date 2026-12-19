import { ChildActivity } from "@/components/parent/child-activity";
import { ChildOverview } from "@/components/parent/child-overview";
import { ChildProgress, SubjectProgress } from "@/components/parent/child-progress";
import { ChildrenPage } from "@/components/parent/children-page";
import { childHref, subjectHref, subjectSegment } from "@/components/parent/nav-config";
import {
  ACTIVITY_KINDS,
  ACTIVITY_LABELS,
  activityCountText,
  activityTotals,
  attentionCount,
  CATEGORY_LABELS,
  countByKind,
  courseText,
  mixText,
  progressSummary,
  studyWeeks,
  subjectView,
  weekDays,
} from "@/components/parent/overview-model";
import { PARENT_PREVIEW_KEY, type GuardianScenario, type SectionMode } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { ALL_CATEGORIES, scopeRecord, hiddenFor, SHARE_CATEGORIES } from "@/components/parent/sharing";
import { StudentSim } from "@/components/parent/student-sim";
import { AppProviders } from "@/components/providers";
import type { ChildRecord, ShareCategory } from "@/data/parent/model";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { addDays, compareDates, formatDay } from "@/lib/calendar-date";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The Parent / Guardian Portal's Progress, one subject and Activity (Phase 1D.4): one derivation
 * model for the overview and the pages, sample records that agree with each other, a category the
 * student keeps to themselves never leaking (no zero, bar, count, label, chart text, filter or
 * address), days with no study apart from days with no data, counts where a total is unknown, and
 * sections that load and fail on their own. Synthetic family only (PC_FIXTURES=1 in tests).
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
const MAYA = byName("Maya");
const NOOR = byName("Noor");
const KOFI = byName("Kofi");
const recordOf = (linkId: string) => SAMPLE_FAMILY.records[linkId] ?? null;
const RECORDS = Object.entries(SAMPLE_FAMILY.records).filter((entry): entry is [string, ChildRecord] => entry[1] !== null);
const PHYSICS = { name: "Physics", code: "0625" };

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

/** A page with the reviewer's student simulation beside it, so sharing can change while it is on screen. */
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

/** Turns categories off as the student would, while the page stays on screen. */
async function stopSharing(...categories: ShareCategory[]) {
  const side = await sim();
  for (const category of categories) {
    const box = within(side).getByRole("checkbox", { name: labelOf(category) });
    await act(async () => {
      fireEvent.click(box);
    });
    await waitFor(() => expect(box).not.toBeChecked());
  }
}

/** A filter chip's name: "Needs practice, 2 topics". */
const chip = (label: string, count?: number) => new RegExp(`^${label}, ${count ?? "\\d+"} topics?$`);
/** The "Not shared" note in a section, as one sentence. */
const notShared = (section: string) => region(section).querySelector(".gd-ns");
const region = (name: string) => screen.getByRole("region", { name });
const page = () => screen.getByTestId("page");
/** What the page's sections say: the data, without the fixed "About these figures" explanations. */
const shown = () => [...page().querySelectorAll("section")].map((section) => section.textContent).join(" ");
const ariaLabels = (root: HTMLElement) => [...root.querySelectorAll("[aria-label]")].map((node) => node.getAttribute("aria-label")!);
const sectionTitles = () => screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);

/** "Answered 12 multiple-choice questions · Mathematics 0580" → 12 questions in 0580. */
function practiceItem(text: string): { questions: number; code: string } {
  const questions = Number(/(\d+) (?:multiple-choice|written) questions/.exec(text)?.[1]);
  const code = /(\d{4})$/.exec(text)?.[1] ?? "";
  return { questions, code };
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

describe("the sample records agree with each other", () => {
  it("counts this week's questions marked from this week's MCQ and written practice, never more than a subject holds", () => {
    for (const [, record] of RECORDS) {
      const practice = record.activity.filter((item) => item.kind === "mcq" || item.kind === "questions").map((item) => practiceItem(item.text));
      expect(practice.every((item) => item.questions > 0 && item.code)).toBe(true);
      expect(practice.reduce((sum, item) => sum + item.questions, 0)).toBe(record.marked.answerKey + record.marked.selfMarked);
      for (const subject of record.subjects) {
        const view = subjectView(subject);
        const thisWeek = practice.filter((item) => item.code === subject.code).reduce((sum, item) => sum + item.questions, 0);
        expect(thisWeek).toBeLessThanOrEqual(view.answerKey + view.selfMarked);
      }
    }
  });

  it("puts every finished item on a day with study, and this week's mocks and tests are the sample results", () => {
    for (const [, record] of RECORDS) {
      const days = new Set<string>(record.week.studied);
      expect(record.activity.every((item) => days.has(item.day))).toBe(true);
      const end = addDays(record.week.start, 6);
      const inWeek = record.results.filter((result) => compareDates(result.day, record.week.start) >= 0 && compareDates(result.day, end) <= 0);
      const finished = record.activity.filter((item) => item.kind === "mock" || item.kind === "test");
      expect(finished.map((item) => `${item.day} ${item.kind}`).sort()).toEqual(inWeek.map((result) => `${result.day} ${result.kind}`).sort());
    }
  });

  it("runs earlier weeks back one week at a time, with days inside their week and after records begin", () => {
    for (const [, record] of RECORDS) {
      expect(record.earlier?.length).toBeGreaterThan(0);
      record.earlier!.forEach((week, index) => {
        expect(week.start).toBe(addDays(record.week.start, -7 * (index + 1)));
        for (const day of week.studied) {
          expect(compareDates(day, week.start)).toBeGreaterThanOrEqual(0);
          expect(compareDates(day, addDays(week.start, 6))).toBeLessThanOrEqual(0);
          if (record.since) expect(compareDates(day, record.since)).toBeGreaterThanOrEqual(0);
        }
        const total = Object.values(week.finished).reduce((sum, count) => sum + (count ?? 0), 0);
        expect(Object.values(week.finished).every((count) => Number.isInteger(count) && count! >= 0)).toBe(true);
        // A week with nothing finished may still have study; a week with finished items always has study days.
        if (total > 0) expect(week.studied.length).toBeGreaterThan(0);
      });
      // Every result falls on a studied day of a recorded week, and each week's finished mocks and
      // tests are exactly that week's results (1D.5: Activity and Results agree).
      const weeks = studyWeeks(record);
      for (const result of record.results) {
        const week = weeks.find((item) => compareDates(result.day, item.start) >= 0 && compareDates(result.day, addDays(item.start, 6)) <= 0);
        expect(week, `${result.id} falls in a recorded week`).toBeDefined();
        expect(week!.days.find((day) => day.date === result.day)?.state, `${result.id} is on a studied day`).toBe("studied");
      }
      for (const week of weeks) {
        const inWeek = record.results.filter((result) => compareDates(result.day, week.start) >= 0 && compareDates(result.day, addDays(week.start, 6)) <= 0);
        expect(week.finished.mock ?? 0, `mocks in the week of ${week.start}`).toBe(inWeek.filter((result) => result.kind === "mock").length);
        expect(week.finished.test ?? 0, `tests in the week of ${week.start}`).toBe(inWeek.filter((result) => result.kind === "test").length);
      }
    }
  });

  it("never finishes more videos or notes than completion counts", () => {
    for (const [, record] of RECORDS) {
      const totals = activityTotals(studyWeeks(record));
      const videos = record.subjects.reduce((sum, subject) => sum + (subject.resources?.videosWatched ?? 0) + (subject.course?.done ?? 0), 0);
      const notes = record.subjects.reduce((sum, subject) => sum + (subject.resources?.notesCompleted ?? 0), 0);
      expect(totals.video).toBeLessThanOrEqual(videos);
      expect(totals.note).toBeLessThanOrEqual(notes);
    }
  });

  it("labels the earlier weeks as made-up sample records", () => {
    expect(SAMPLE_FAMILY.weeksNote).toMatch(/^Sample weeks: .*made up\.$/);
    expect(RECORDS.map(([linkId]) => linkId).sort()).toEqual([AISHA.id, LEO.id, NOOR.id].sort());
  });
});

describe("one derivation model for the overview and the pages", () => {
  it("gives the same figures to the overview, Progress, a subject and Activity", () => {
    for (const [, record] of RECORDS) {
      const summary = progressSummary(record);
      const views = record.subjects.map(subjectView);
      expect(summary.attention).toBe(attentionCount(record));
      expect(summary.topics).toBe(views.reduce((sum, view) => sum + view.topics, 0));
      expect(summary.answerKey).toBe(views.reduce((sum, view) => sum + view.answerKey, 0));
      for (const part of summary.mix) {
        expect(part.topics).toBe(views.reduce((sum, view) => sum + (view.mix.find((item) => item.category === part.category)?.topics ?? 0), 0));
      }
      const [thisWeek] = studyWeeks(record, SAMPLE_FAMILY.asOf);
      expect(thisWeek!.current).toBe(true);
      expect(thisWeek!.studied).toBe(weekDays(record).filter((day) => day.studied).length);
      expect(thisWeek!.finished).toEqual(countByKind(record.activity));
      expect(thisWeek!.total).toBe(record.activity.length);
    }
  });

  it("shows the same words on the overview, Progress, the subject and Activity", async () => {
    const record = recordOf(AISHA.id)!;
    const physics = subjectView(record.subjects.find((subject) => subject.code === PHYSICS.code)!);
    const maths = record.subjects.find((subject) => subject.code === "0580")!;

    const overview = renderPortal(childHref(AISHA.id), <ChildOverview linkId={AISHA.id} />);
    expect(await screen.findByText("Studied on 3 days this week. 3 topics may need attention.")).toBeInTheDocument();
    expect(screen.getByText(mixText(physics.mix))).toBeInTheDocument();
    expect(document.querySelector("main")!.textContent).toContain(`Course: ${courseText(maths.course!)}`);
    // Subject names open the subject.
    expect(within(region("Subjects")).getByRole("link", { name: "Physics 0625" })).toHaveAttribute("href", subjectHref(AISHA.id, PHYSICS));
    overview.unmount();

    const progress = renderPortal(childHref(AISHA.id, "progress"), <ChildProgress linkId={AISHA.id} />);
    expect(await screen.findByText("3 topics may need practice.")).toBeInTheDocument();
    const row = within(region("Subjects")).getByRole("link", { name: "Physics 0625" }).closest("li")!;
    expect(within(row).getByText(mixText(physics.mix))).toBeInTheDocument();
    expect(within(region("Courses, videos and notes")).getByText(courseText(maths.course!))).toBeInTheDocument();
    progress.unmount();

    const subject = renderPortal(subjectHref(AISHA.id, PHYSICS), <SubjectProgress linkId={AISHA.id} subject={subjectSegment(PHYSICS)} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Physics 0625" })).toBeInTheDocument();
    expect(within(region("Practice so far")).getByText(mixText(physics.mix))).toBeInTheDocument();
    expect(within(region("Topics")).getAllByRole("listitem")).toHaveLength(physics.topics);
    subject.unmount();

    renderPortal(childHref(AISHA.id, "activity"), <ChildActivity linkId={AISHA.id} />);
    const days = await screen.findByRole("region", { name: "Study days" });
    expect(within(days).getByRole("rowheader", { name: /This week, week of 7 December 2026/ })).toHaveTextContent("3 of 7 days");
    expect(within(region("Finished each week")).getByText(`${record.activity.length} activities finished this week.`, { exact: false })).toBeInTheDocument();
  });
});

describe("Progress", () => {
  it("lists each subject in the student's words, with marks by source and course, each opening its subject", async () => {
    renderPortal(childHref(AISHA.id, "progress"), <ChildProgress linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Progress" })).toBeInTheDocument();
    expect(sectionTitles()).toEqual(["Practice so far", "Subjects", "Courses, videos and notes"]);
    const subjects = within(region("Subjects")).getAllByRole("heading", { level: 3 });
    expect(subjects.map((heading) => heading.textContent)).toEqual(["Mathematics 0580", "Physics 0625", "Chemistry 0620"]);
    for (const subject of recordOf(AISHA.id)!.subjects) {
      expect(within(region("Subjects")).getByRole("link", { name: `${subject.name} ${subject.code}` })).toHaveAttribute("href", subjectHref(AISHA.id, subject));
    }
    // Answer-key and self-marked questions are never added together in a row.
    expect(within(region("Subjects")).getAllByText(/^Questions marked: \d+ by answer key( · \d+ self-marked)?$|^Questions marked: \d+ self-marked$/)).toHaveLength(3);
    const text = document.body.textContent!;
    expect(text).not.toMatch(/overall|average|predicted grade|Grade [A-U]\b|ranked|mastered|on track|\d+%/i);
    expect(screen.getByText(/Practice on PapaCambridge, not official, predicted or exam board grades\./)).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Aisha: sections" }).querySelector('[aria-current="page"]')).toHaveTextContent("Progress");
    await waitFor(() => expect(document.title).toBe("Progress · Aisha · Parent / Guardian · PapaCambridge"));
  });

  it("shows a count, never a percentage or a bar, where a course's number of lessons isn't known", async () => {
    renderPortal(childHref(LEO.id, "progress"), <ChildProgress linkId={LEO.id} />);
    const done = await screen.findByRole("region", { name: "Courses, videos and notes" });
    const physics = within(done).getByRole("heading", { level: 3, name: "Physics 9702" }).closest("li")!;
    expect(within(physics).getByText("8 lessons watched")).toBeInTheDocument();
    expect(within(physics).getByText("Number of lessons not available")).toBeInTheDocument();
    expect(physics.querySelector(".gd-meter__fill")).toBeNull();
    expect(physics.textContent).not.toMatch(/%|of \d+ lessons/);
    // Where the number is known, the bar is decorative and the words carry it.
    const maths = within(done).getByRole("heading", { level: 3, name: "Mathematics 9709" }).closest("li")!;
    expect(maths.querySelector(".gd-meter__track")).toHaveAttribute("aria-hidden", "true");
  });

  it("handles one subject with little evidence, no subjects, and no study", async () => {
    preview("one-subject");
    const noor = renderPortal(childHref(NOOR.id, "progress"), <ChildProgress linkId={NOOR.id} />);
    expect(await screen.findByText("No topic with enough practice is in Needs practice.")).toBeInTheDocument();
    expect(within(region("Subjects")).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["Biology 0610"]);
    expect(within(region("Practice so far")).getByText("5 topics across 1 subject, from everything marked so far.", { exact: false })).toBeInTheDocument();
    noor.unmount();

    preview("no-subjects");
    const kofi = renderPortal(childHref(KOFI.id, "progress"), <ChildProgress linkId={KOFI.id} />);
    expect(await screen.findByText("No subjects yet")).toBeInTheDocument();
    expect(sectionTitles()).toEqual(["Subjects"]);
    expect(document.querySelector("main")!.textContent).not.toMatch(/not shared|\b0\b/i);
    kofi.unmount();
    const children = renderPortal("/parent/children", <ChildrenPage />);
    expect(await screen.findByText("CAIE · IGCSE · No subjects yet")).toBeInTheDocument();
    children.unmount();

    preview("no-study");
    renderPortal(childHref(MAYA.id, "progress"), <ChildProgress linkId={MAYA.id} />);
    expect(await screen.findByText("No practice recorded yet")).toBeInTheDocument();
    expect(within(region("Subjects")).getByRole("link", { name: "Biology 0610" })).toHaveAttribute("href", subjectHref(MAYA.id, { name: "Biology", code: "0610" }));
    expect(document.querySelector(".gd-bar, .gd-meter")).toBeNull();
    expect(screen.queryByText(/^0$/)).not.toBeInTheDocument();
  });
});

describe("one subject", () => {
  it("lists every topic with its evidence by source, and explains a topic without enough practice", async () => {
    renderPortal(subjectHref(AISHA.id, PHYSICS), <SubjectProgress linkId={AISHA.id} subject="physics-0625" />);
    const topics = await screen.findByRole("region", { name: "Topics" });
    const physics = subjectView(recordOf(AISHA.id)!.subjects.find((subject) => subject.code === "0625")!);
    expect(within(topics).getAllByRole("listitem").map((item) => item.querySelector(".gd-topic__name")!.textContent)).toEqual(physics.topicViews.map((topic) => topic.name));
    expect(within(topics).getByText("Answer key: 5 of 14 marks, 6 questions · Self-marked: 3 of 8 marks, 2 questions")).toBeInTheDocument();
    const thin = physics.topicViews.find((topic) => topic.category === "insufficient" && topic.questions > 0);
    if (thin) expect(within(topics).getByText(thin.name).closest("li")).toHaveTextContent("A topic needs at least 3 questions marked before it gets a category");
    expect(within(region("Practice so far")).getByText("Marks by marking source")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All of Aisha’s subjects" })).toHaveAttribute("href", childHref(AISHA.id, "progress"));
    // Progress stays the current section inside it.
    expect(within(screen.getByRole("navigation", { name: "Aisha: sections" })).getByRole("link", { name: "Progress" })).toHaveAttribute("aria-current", "true");
    await waitFor(() => expect(document.title).toBe("Physics 0625 · Progress · Aisha · Parent / Guardian · PapaCambridge"));
  });

  it("filters topics by category with counts, from and into the address", async () => {
    window.history.replaceState(null, "", "/?show=needs-practice");
    renderPortal(subjectHref(AISHA.id, PHYSICS), <SubjectProgress linkId={AISHA.id} subject="physics-0625" />, "show=needs-practice");
    const filter = await screen.findByRole("radiogroup", { name: "Show topics" });
    const physics = subjectView(recordOf(AISHA.id)!.subjects.find((subject) => subject.code === "0625")!);
    const count = (category: keyof typeof CATEGORY_LABELS) => physics.mix.find((part) => part.category === category)!.topics;
    expect(within(filter).getAllByRole("radio")).toHaveLength(physics.mix.length + 1);
    const needs = within(filter).getByRole("radio", { name: chip("Needs practice", count("needs-practice")) });
    expect(needs).toHaveAttribute("aria-checked", "true");
    expect(within(region("Topics")).getAllByRole("listitem")).toHaveLength(count("needs-practice"));
    expect(within(region("Topics")).getByRole("list")).toHaveAccessibleName("Needs practice topics in Physics");

    fireEvent.click(within(filter).getByRole("radio", { name: chip("All topics", physics.topics) }));
    expect(within(region("Topics")).getAllByRole("listitem")).toHaveLength(physics.topics);
    expect(window.location.search).toBe("");
    fireEvent.click(within(filter).getByRole("radio", { name: chip("Stronger") }));
    expect(window.location.search).toBe("?show=stronger");
    expect(within(region("Topics")).getAllByRole("listitem")).toHaveLength(count("stronger"));
  });

  it("ignores an unknown filter in the address and shows every topic", async () => {
    renderPortal(subjectHref(AISHA.id, PHYSICS), <SubjectProgress linkId={AISHA.id} subject="physics-0625" />, "show=everything-secret");
    const filter = await screen.findByRole("radiogroup", { name: "Show topics" });
    expect(within(filter).getByRole("radio", { name: chip("All topics") })).toHaveAttribute("aria-checked", "true");
  });

  it("answers an address that isn't one of the child's subjects calmly, and an ended link as not available", async () => {
    const other = renderPortal(`${childHref(AISHA.id, "progress")}/biology-0610`, <SubjectProgress linkId={AISHA.id} subject="biology-0610" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This subject isn’t here" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Aisha’s progress" })).toHaveAttribute("href", childHref(AISHA.id, "progress"));
    other.unmount();

    preview("ended");
    renderPortal(subjectHref(LEO.id, { name: "Physics", code: "9702" }), <SubjectProgress linkId={LEO.id} subject="physics-9702" />);
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
    expect(document.querySelector("main")).not.toHaveTextContent(/Physics|Leo/);
  });

  it("switches child to the other child's Progress, never their subject or filter", async () => {
    renderPortal(subjectHref(AISHA.id, PHYSICS), <SubjectProgress linkId={AISHA.id} subject="physics-0625" />, "show=needs-practice");
    fireEvent.click(await screen.findByRole("button", { name: "Aisha, CAIE IGCSE, switch child" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Leo/ }));
    expect(nav.push).toHaveBeenCalledWith(childHref(LEO.id, "progress"));
  });
});

describe("Activity", () => {
  it("shows study days week by week, and what was finished each week by type", async () => {
    renderPortal(childHref(AISHA.id, "activity"), <ChildActivity linkId={AISHA.id} />);
    const days = await screen.findByRole("region", { name: "Study days" });
    expect(sectionTitles()).toEqual(["Study days", "Finished each week", "Courses in progress"]);
    const record = recordOf(AISHA.id)!;
    const weeks = studyWeeks(record, SAMPLE_FAMILY.asOf);
    const table = within(days).getByRole("table", { name: "Study days by week, Monday to Sunday, newest week first" });
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Week", "MMonday", "TTuesday", "WWednesday", "TThursday", "FFriday", "SSaturday", "SSunday"]);
    expect(within(table).getAllByRole("rowheader")).toHaveLength(weeks.length);
    // A week with no study reads No study on every day, never No data.
    const quiet = within(table).getByRole("rowheader", { name: /week of 16 November 2026/ }).closest("tr")!;
    expect(quiet).toHaveTextContent("0 of 7 days");
    expect(within(quiet).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(Array(7).fill("No study"));
    expect(within(days).getByText("Sample weeks: earlier study days and finished activities are made up.")).toBeInTheDocument();

    const finished = region("Finished each week");
    const rows = [...finished.querySelectorAll(".gd-types__row")].map((row) => row.textContent);
    expect(rows).toEqual(ACTIVITY_KINDS.map((kind) => `${ACTIVITY_LABELS[kind].type}${weeks[0]!.finished[kind] ? activityCountText(kind, weeks[0]!.finished[kind]) : "None this week"}`));
    const chart = within(finished).getByRole("img");
    expect(chart).toHaveAccessibleName(new RegExp(`^Activities finished each week: .*week of 7 December 2026, ${weeks[0]!.total}\\.$`));
    expect(chart.getAttribute("aria-label")!.split("; ")).toHaveLength(weeks.length);
    fireEvent.click(within(finished).getByText("Show as a table"));
    const scroll = within(finished).getByRole("region", { name: "Activities finished each week, by type" });
    expect(scroll).toHaveAttribute("tabindex", "0");
    expect(within(scroll).getAllByRole("row")).toHaveLength(weeks.length + 1);

    const text = document.querySelector("main")!.textContent!;
    expect(text).not.toMatch(/\b\d{1,2}:\d{2}\b|minutes?\b|hours?\b|\bsessions?\b|online now|last seen|streak/i);
  });

  it("tells days with no study apart from days with no data", async () => {
    preview("one-subject");
    renderPortal(childHref(NOOR.id, "activity"), <ChildActivity linkId={NOOR.id} />);
    const table = await screen.findByRole("table", { name: /Study days by week/ });
    const thisWeek = within(table).getByRole("rowheader", { name: /This week/ }).closest("tr")!;
    expect(thisWeek).toHaveTextContent("0 of 7 days");
    expect(within(thisWeek).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(Array(7).fill("No study"));
    // Records begin on 25 November: the Monday and Tuesday before have no data.
    const first = within(table).getByRole("rowheader", { name: /week of 23 November 2026/ }).closest("tr")!;
    expect(first).toHaveTextContent("1 of 5 days with data");
    expect(within(first).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["No data", "No data", "No study", "Studied", "No study", "No study", "No study"]);
    const marks = [...first.querySelectorAll(".gd-dm")].map((mark) => mark.getAttribute("data-state"));
    expect(marks.slice(0, 3)).toEqual(["no-data", "no-data", "none"]);
    expect(within(screen.getByRole("list", { name: "Key" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Studied that day", "No study that day", "No data for that day"]);
    expect(within(region("Courses in progress")).getByText("Noor isn’t following a course yet.")).toBeInTheDocument();
  });

  it("lists courses with their state, and a count alone where the number of lessons isn't known", async () => {
    renderPortal(childHref(LEO.id, "activity"), <ChildActivity linkId={LEO.id} />);
    const list = await screen.findByRole("region", { name: "Courses in progress" });
    const physics = within(list).getByRole("heading", { level: 3, name: "Physics 9702 course" }).closest("li")!;
    expect(physics).toHaveTextContent("In progress");
    expect(physics).toHaveTextContent("8 lessons watched");
    expect(physics).toHaveTextContent("Number of lessons not available");
    expect(physics.querySelector(".gd-meter__track")).toBeNull();
  });

  it("says no study is recorded yet instead of drawing an empty table or zero bars", async () => {
    preview("no-study");
    renderPortal(childHref(MAYA.id, "activity"), <ChildActivity linkId={MAYA.id} />);
    expect(await screen.findByText("No study recorded yet")).toBeInTheDocument();
    expect(screen.getByText("Nothing finished yet.")).toBeInTheDocument();
    expect(document.querySelector(".gd-dtable, .gd-chart, .gd-types")).toBeNull();
    expect(document.querySelector('main [role="img"]')).toBeNull();
  });
});

describe("a category the student keeps to themselves never leaks", () => {
  const NOT_SHARED = /not shared\. Aisha chooses what to share with you\./;

  it("hides practice: no figures, words, bars or filter, and a filter in the address does nothing", async () => {
    const view = renderWithSim(childHref(AISHA.id, "progress"), AISHA.id, <ChildProgress linkId={AISHA.id} />);
    await stopSharing("practice");
    expect(within(region("Practice so far")).getByText(/Practice: not shared\./)).toBeInTheDocument();
    const root = page();
    expect(root.querySelector(".gd-bar, .gd-cat, .gd-filter")).toBeNull();
    expect(shown()).not.toMatch(/Questions marked|May need practice|Needs practice|Developing|Stronger|Not enough practice yet|by answer key|self-marked|\d+ topics? (across|in)\b|topics? may need/);
    expect(within(region("Subjects")).getAllByText("Practice not shared")).toHaveLength(3);
    expect(ariaLabels(root).join(" ")).not.toMatch(/\d|Needs practice|Developing|Stronger/);
    view.unmount();

    window.history.replaceState(null, "", "/?show=needs-practice");
    renderWithSim(subjectHref(AISHA.id, PHYSICS), AISHA.id, <SubjectProgress linkId={AISHA.id} subject="physics-0625" />, "show=needs-practice");
    await stopSharing("practice");
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(shown()).not.toMatch(/Needs practice|Electricity|marks|questions/);
    expect(within(region("Topics")).getByText(/Practice: not shared\./)).toBeInTheDocument();
    expect(window.location.search).toBe("?show=needs-practice");
  });

  it("hides course progress: no lessons, videos, notes or meters, on Progress, the subject and Activity", async () => {
    const progress = renderWithSim(childHref(AISHA.id, "progress"), AISHA.id, <ChildProgress linkId={AISHA.id} />);
    await stopSharing("completion");
    expect(within(region("Courses, videos and notes")).getByText(/Course progress: not shared\./)).toBeInTheDocument();
    expect(page().querySelector(".gd-meter")).toBeNull();
    expect(shown()).not.toMatch(/lessons? watched|videos? watched|notes? completed|Not following a course|isn’t following/);
    expect(within(region("Subjects")).getAllByText("Course progress not shared")).toHaveLength(3);
    progress.unmount();

    const subject = renderWithSim(subjectHref(AISHA.id, PHYSICS), AISHA.id, <SubjectProgress linkId={AISHA.id} subject="physics-0625" />);
    await stopSharing("completion");
    expect(notShared("Course, videos and notes")).toHaveTextContent(NOT_SHARED);
    expect(shown()).not.toMatch(/watched|completed/);
    subject.unmount();

    renderWithSim(childHref(AISHA.id, "activity"), AISHA.id, <ChildActivity linkId={AISHA.id} />);
    await stopSharing("completion");
    expect(notShared("Courses in progress")).toHaveTextContent(NOT_SHARED);
    expect(within(region("Courses in progress")).queryByText(/following a course|lessons/)).not.toBeInTheDocument();
  });

  it("hides study days: no table, marks, legend or day counts, while what they finished stays", async () => {
    renderWithSim(childHref(AISHA.id, "activity"), AISHA.id, <ChildActivity linkId={AISHA.id} />);
    await stopSharing("days");
    expect(within(region("Study days")).getByText(/Study days: not shared\./)).toBeInTheDocument();
    const root = page();
    expect(root.querySelector(".gd-dtable, .gd-dm, .gd-legend")).toBeNull();
    expect(shown()).not.toMatch(/of 7 days|days with data|Studied on|No study|No data|days? with study/);
    expect(ariaLabels(root).join(" ")).not.toMatch(/Study days|Key/);
    expect(within(region("Finished each week")).getByRole("img")).toBeInTheDocument();
  });

  it("hides what they finished: no counts by type, chart, chart text or table", async () => {
    renderWithSim(childHref(AISHA.id, "activity"), AISHA.id, <ChildActivity linkId={AISHA.id} />);
    await stopSharing("finished");
    expect(within(region("Finished each week")).getByText(/What they finished: not shared\./)).toBeInTheDocument();
    const root = page();
    expect(root.querySelector(".gd-chart, .gd-types")).toBeNull();
    expect(within(root).queryByRole("img")).not.toBeInTheDocument();
    expect(shown()).not.toMatch(/activit(y|ies) finished|Nothing finished|None this week|\d+ (sets?|mocks?|tests?|videos?|notes?)\b/);
    expect(ariaLabels(root).join(" ")).not.toMatch(/finished/i);
    // Study days stay.
    expect(within(region("Study days")).getByRole("table")).toBeInTheDocument();
  });

  it("keeps results off Activity: without results, its mocks and tests aren't counted and say so", async () => {
    renderWithSim(childHref(AISHA.id, "activity"), AISHA.id, <ChildActivity linkId={AISHA.id} />);
    await stopSharing("results");
    // Owner decision, 18 Dec 2026: a hidden category never shows through another one's counts.
    expect(shown()).not.toMatch(/Paper 2 mock|\d+ of \d+ marks|Mock exams\s*\d|Practice tests\s*\d/);
    expect([...page().querySelectorAll(".gd-ns")].map((note) => note.textContent)).toEqual(["Mock exams and practice tests: not shared. Aisha chooses what to share with you."]);
  });

  it("shows each category when it is shared", async () => {
    renderWithSim(childHref(AISHA.id, "activity"), AISHA.id, <ChildActivity linkId={AISHA.id} />);
    await sim();
    expect(page().textContent).not.toMatch(/not shared/);
    expect(page().querySelector(".gd-dtable")).not.toBeNull();
    expect(page().querySelector(".gd-chart")).not.toBeNull();
    expect(page().querySelector(".gd-course, .gd-meter")).not.toBeNull();
  });

  it("with every optional category restricted, says Not shared everywhere and shows no figure", async () => {
    preview("shares-nothing");
    const progress = renderPortal(childHref(AISHA.id, "progress"), <ChildProgress linkId={AISHA.id} />);
    expect(await screen.findByText(/Practice: not shared\./)).toBeInTheDocument();
    const quiet = (root: HTMLElement) => {
      expect(root.querySelector(".gd-bar, .gd-meter, .gd-chart, .gd-dtable, .gd-filter, .gd-types, .gd-cat")).toBeNull();
      expect(root.textContent).not.toMatch(/\b\d+ (topics?|questions?|days?|sets?|lessons?|videos?|notes?|activities|mocks?)\b|No practice recorded|No study recorded|Nothing finished/);
    };
    quiet(document.querySelector("main")!);
    progress.unmount();
    renderPortal(childHref(AISHA.id, "activity"), <ChildActivity linkId={AISHA.id} />);
    await screen.findByRole("region", { name: "Study days" });
    expect([...document.querySelectorAll("main .gd-ns")].map((note) => note.textContent)).toEqual([
      "Study days: not shared. Aisha chooses what to share with you.",
      "What they finished: not shared. Aisha chooses what to share with you.",
      "Course progress: not shared. Aisha chooses what to share with you.",
    ]);
    quiet(document.querySelector("main")!);
  });

  it("scopes the record before the page sees it, earlier weeks included", () => {
    const record = recordOf(AISHA.id)!;
    const noDays = scopeRecord(record, hiddenFor(ALL_CATEGORIES.filter((category) => category !== "days")))!;
    expect(noDays.earlier!.every((week) => week.studied.length === 0)).toBe(true);
    expect(noDays.since).toBeUndefined();
    const noFinished = scopeRecord(record, hiddenFor(ALL_CATEGORIES.filter((category) => category !== "finished")))!;
    expect(noFinished.earlier!.every((week) => Object.keys(week.finished).length === 0)).toBe(true);
    expect(noFinished.activity).toEqual([]);
    const neither = scopeRecord(record, hiddenFor(["practice", "results", "completion"]))!;
    expect(neither.earlier).toBeUndefined();
    const noCompletion = scopeRecord(record, hiddenFor(ALL_CATEGORIES.filter((category) => category !== "completion")))!;
    expect(noCompletion.subjects.every((subject) => subject.course === null && subject.resources === undefined)).toBe(true);
  });
});

describe("live changes and sections", () => {
  it("updates the page at once when the student narrows sharing, and closes it when they end the link", async () => {
    renderWithSim(childHref(AISHA.id, "progress"), AISHA.id, <ChildProgress linkId={AISHA.id} />);
    expect(await screen.findByText("3 topics may need practice.")).toBeInTheDocument();
    await stopSharing("practice");
    expect(screen.queryByText("3 topics may need practice.")).not.toBeInTheDocument();
    const box = within(await sim()).getByRole("checkbox", { name: "Practice" });
    await act(async () => {
      fireEvent.click(box);
    });
    expect(await screen.findByText("3 topics may need practice.")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(within(await sim()).getByRole("button", { name: "End the link as Aisha" }));
    });
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: /sections/ })).not.toBeInTheDocument();
    expect(page()).not.toHaveTextContent(/Aisha|Mathematics|Physics/);
  });

  it("keeps the shell usable while each section loads", async () => {
    preview("two-children", "loading");
    renderPortal(childHref(AISHA.id, "activity"), <ChildActivity linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Activity" })).toBeInTheDocument();
    expect(screen.getAllByRole("status", { name: /^Loading / })).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Aisha, CAIE IGCSE, switch child" })).toBeEnabled();
  });

  it("fails one section on its own on each page, and loads it on Try again", async () => {
    preview("two-children", "error");
    const progress = renderPortal(childHref(AISHA.id, "progress"), <ChildProgress linkId={AISHA.id} />);
    const subjects = await screen.findByRole("region", { name: "Subjects" });
    expect(within(subjects).getByRole("alert")).toHaveTextContent("Subjects didn’t load. The rest of the page still works.");
    expect(within(region("Practice so far")).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(region("Courses, videos and notes")).queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(within(subjects).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(within(subjects).getAllByRole("heading", { level: 3 })).toHaveLength(3));
    await waitFor(() => expect(within(subjects).getByRole("heading", { level: 2, name: "Subjects" })).toHaveFocus());
    progress.unmount();

    const subject = renderPortal(subjectHref(AISHA.id, PHYSICS), <SubjectProgress linkId={AISHA.id} subject="physics-0625" />);
    const topics = await screen.findByRole("region", { name: "Topics" });
    expect(within(topics).getByRole("alert")).toBeInTheDocument();
    expect(within(region("Practice so far")).queryByRole("alert")).not.toBeInTheDocument();
    subject.unmount();

    renderPortal(childHref(AISHA.id, "activity"), <ChildActivity linkId={AISHA.id} />);
    const finished = await screen.findByRole("region", { name: "Finished each week" });
    expect(within(finished).getByRole("alert")).toBeInTheDocument();
    expect(within(region("Study days")).getByRole("table")).toBeInTheDocument();
    fireEvent.click(within(finished).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(within(finished).getByRole("img")).toBeInTheDocument());
  });

  it("shows several linked children, each with their own Progress", async () => {
    const aisha = renderPortal(childHref(AISHA.id, "progress"), <ChildProgress linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Progress" })).toBeInTheDocument();
    expect(screen.getByText(/^Aisha · CAIE · IGCSE$/)).toBeInTheDocument();
    aisha.unmount();
    renderPortal(childHref(LEO.id, "progress"), <ChildProgress linkId={LEO.id} />);
    expect(await screen.findByText(/^Leo · CAIE · A Level$/)).toBeInTheDocument();
    expect(within(region("Subjects")).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["Mathematics 9709", "Physics 9702", "Economics 9708"]);
    expect(formatDay(SAMPLE_FAMILY.asOf)).toBe("13 December 2026");
  });
});

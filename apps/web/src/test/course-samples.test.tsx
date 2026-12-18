import CoursePage, { generateStaticParams as coursePageParams } from "@/app/courses/[course]/page";
import CoursePlayerPage, { generateStaticParams as playerParams } from "@/app/prototype/course-player/[course]/page";
import { CourseCatalog, readCourseFilters } from "@/components/courses/course-catalog";
import { navMenus } from "@/components/header/nav-data";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY, getBoardBySlug } from "@/data/boards";
import {
  COURSE_CATEGORIES,
  courseCategoryName,
  courseLessons,
  courseStats,
  filterCourses,
  getCourse,
  getCourses,
  getFeaturedCourses,
  getListedCourseSummaries,
  LESSON_TYPES,
  type Course,
  type CourseCategoryId,
} from "@/data/courses";
import { getQualification, getSubject, getSubjects } from "@/data/curriculum";
import { findPastPaperItem, getPastPapers } from "@/data/past-papers";
import { SYNTHETIC_SEARCH_ITEMS } from "@/data/synthetic-catalog";
import { getTopics, hasTopicalPapers } from "@/data/topics";
import { subjectCoursesHref } from "@/lib/course-links";
import { routes } from "@/lib/routes";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Sample courses in all three categories (owner brief, 18 Dec 2026, `qa/briefs/course-samples-brief.md`):
 * Full Syllabus and Topical Solved Past Papers Video Courses are filled the way the Yearly Solved ones
 * are, from the real subject catalogue, so every category can be reviewed end to end.
 */

const nav = vi.hoisted(() => ({ search: new URLSearchParams(), pathname: "/courses" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  permanentRedirect: (url: string) => {
    throw new Error(`NEXT_PERMANENT_REDIRECT ${url}`);
  },
}));

beforeEach(() => {
  nav.search = new URLSearchParams();
  nav.pathname = "/courses";
  window.history.replaceState(null, "", "/courses");
});

const withProviders = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);

const LISTED = getCourses().filter((course) => course.category !== null);
const inCategory = (id: CourseCategoryId) => LISTED.filter((course) => course.category === id);
const BOARDS = [...new Set(LISTED.map((course) => course.board.slug))];

/** Nothing about real teachers, prices, availability or outcomes may be claimed by a sample course. */
const CLAIMS = /instructor|teacher|tutor|presenter|enrol|guarantee|accredit|certificate|price|\$|£|€|available now|on sale|\d+\s*(students|learners|reviews)/i;

function courseText(course: Course): string {
  return [
    course.title,
    course.summary,
    ...course.objectives,
    ...course.requirements,
    ...course.sections.flatMap((section) => [section.title, ...section.lessons.flatMap((lesson) => [lesson.title, lesson.summary, lesson.paper?.label ?? ""])]),
  ].join("\n");
}

describe("sample courses in every course category", () => {
  it("fill each of the three categories across several boards, levels and subjects", () => {
    for (const { id } of COURSE_CATEGORIES) {
      const courses = inCategory(id);
      expect(courses.length, id).toBeGreaterThanOrEqual(6);
      expect(new Set(courses.map((course) => course.board.slug)).size, id).toBeGreaterThanOrEqual(3);
      expect(new Set(courses.map((course) => `${course.board.slug}/${course.qualification.slug}`)).size, id).toBeGreaterThanOrEqual(3);
      expect(new Set(courses.map((course) => course.subject.name)).size, id).toBeGreaterThanOrEqual(3);
    }
    // One subject in all three, so the category filter can be tried with subject and code.
    const maths = LISTED.filter((course) => course.board.slug === "caie" && course.subject.code === "0580");
    expect(new Set(maths.map((course) => course.category))).toEqual(new Set(COURSE_CATEGORIES.map((category) => category.id)));
  });

  it("take every board, level, subject name and code from the real catalogue", () => {
    for (const course of getCourses()) {
      const { board, qualification, subject } = course;
      expect(getQualification(board.slug, qualification.slug), course.slug).toBe(qualification);
      expect(getSubject(board.slug, qualification.slug, subject.slug), course.slug).toBe(subject);
      expect(getSubjects(board.slug, qualification.slug), course.slug).toContain(subject);
      // The title is the catalogue's name and code, nothing added.
      expect(course.title).toBe(subject.code ? `${subject.name} ${subject.code}` : subject.name);
    }
  });

  it("build every category from the one course model: the same page fields, a Start here section, previews and a demo", () => {
    for (const course of LISTED) {
      const lessons = courseLessons(course);
      expect(course.slug.endsWith(`-${COURSE_CATEGORIES.find((category) => category.id === course.category)!.slugSuffix}`)).toBe(true);
      expect(course.sections[0]!.title, course.slug).toBe("Start here");
      expect(course.sections.length, course.slug).toBeGreaterThanOrEqual(3);
      expect(course.objectives.length, course.slug).toBe(4);
      expect(course.requirements.length, course.slug).toBeGreaterThan(0);
      expect(course.demo, course.slug).toBe("course-demo");
      expect(lessons.map((lesson) => lesson.id)).toEqual(lessons.map((_, i) => `l${i + 1}`));
      expect(lessons.filter((lesson) => lesson.preview).map((lesson) => lesson.preview), course.slug).toEqual(["command-words", "show-working"]);
      const stats = courseStats(course);
      expect(stats.videoSec, course.slug).toBeGreaterThan(0);
      for (const lesson of lessons) {
        expect(Object.keys(LESSON_TYPES)).toContain(lesson.type);
        if (lesson.type === "practice") expect(lesson.durationSec).toBeUndefined();
        else expect(lesson.durationSec, `${course.slug} ${lesson.id}`).toBeGreaterThan(0);
      }
    }
  });

  it("teach every sample topic in a Full Syllabus course, a lesson per subtopic", () => {
    for (const course of inCategory("full-syllabus")) {
      expect(course.format).toBe("syllabus");
      const topics = getTopics(course.subject);
      expect(course.sections.slice(1, -1).map((section) => section.title), course.slug).toEqual(topics.map((topic) => topic.name));
      for (const [i, topic] of topics.entries()) {
        const section = course.sections[i + 1]!;
        expect(section.lessons.slice(0, topic.subtopics.length).map((lesson) => lesson.title)).toEqual([...topic.subtopics]);
        expect(section.lessons.every((lesson) => lesson.topicSlug === topic.slug)).toBe(true);
        expect(section.lessons.at(-1)!.type).toBe("practice");
      }
    }
  });

  it("solve past-paper questions from the topical sample in a Topical Solved course, each opening a paper that exists", () => {
    for (const course of inCategory("topical-solved-past-papers")) {
      expect(course.format).toBe("topical");
      expect(hasTopicalPapers(course.subject), course.slug).toBe(true);
      const collection = getPastPapers(course.subject)!;
      const topicSections = course.sections.slice(1, -1);
      expect(topicSections.length, course.slug).toBeGreaterThanOrEqual(5);
      for (const section of topicSections) {
        const walkthroughs = section.lessons.filter((lesson) => lesson.type === "walkthrough");
        expect(walkthroughs.length, `${course.slug} ${section.title}`).toBeGreaterThanOrEqual(1);
        expect(walkthroughs.length).toBeLessThanOrEqual(3);
        expect(section.lessons[0]!.type).toBe("practice");
        for (const lesson of walkthroughs) {
          expect(findPastPaperItem(collection, lesson.paper!.item)?.type, lesson.paper!.item).toBe("paper");
          expect(getTopics(course.subject).some((topic) => topic.slug === lesson.topicSlug)).toBe(true);
        }
      }
    }
  });

  it("claim no price, instructor, availability or outcome", () => {
    for (const course of LISTED) expect(courseText(course), course.slug).not.toMatch(CLAIMS);
  });
});

describe("sample course pages and lessons", () => {
  it("build a course page and a lesson player for every course", () => {
    const pages = coursePageParams().map((param) => param.course);
    const players = playerParams().map((param) => param.course);
    for (const course of getCourses()) {
      expect(pages).toContain(course.slug);
      expect(players).toContain(course.slug);
      expect(getCourse(course.slug)).toBe(course);
    }
  });

  it.each(COURSE_CATEGORIES.map((category) => [category.title, category.id] as const))(
    "show each %s course as a labelled sample, with its category, facts and curriculum",
    async (title, id) => {
      for (const course of inCategory(id)) {
        nav.pathname = routes.course(course.slug);
        const view = withProviders(await CoursePage({ params: Promise.resolve({ course: course.slug }) } as PageProps<"/courses/[course]">));
        expect(screen.getByRole("heading", { level: 1, name: course.title })).toBeInTheDocument();
        const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
        expect(within(crumbs).getByRole("link", { name: title })).toHaveAttribute("href", routes.courses({ category: id }));
        expect(document.querySelector(".ph__meta .tag--accent")).toHaveTextContent(title);
        expect(document.querySelector(".ph__meta .tag--amber")).toHaveTextContent("Sample course");
        const stats = courseStats(course);
        expect(screen.getByText("Lessons", { selector: "dt" }).nextElementSibling).toHaveTextContent(`${stats.lessons} in ${stats.sections} sections`);
        expect(screen.getByText("Lesson counts and durations are sample values.")).toBeInTheDocument();
        for (const section of course.sections) expect(screen.getAllByText(section.title).length, `${course.slug} ${section.title}`).toBeGreaterThan(0);
        view.unmount();
      }
    },
  );

  it("open any lesson of every sample course in the player", async () => {
    for (const course of LISTED) {
      const lessons = courseLessons(course);
      // The last lesson and one from the middle: lesson addresses resolve all the way through.
      for (const lesson of [lessons[Math.floor(lessons.length / 2)]!, lessons.at(-1)!]) {
        nav.pathname = routes.coursePlayer(course.slug);
        const view = withProviders(
          await CoursePlayerPage({
            params: Promise.resolve({ course: course.slug }),
            searchParams: Promise.resolve({ lesson: lesson.id }),
          } as PageProps<"/prototype/course-player/[course]">),
        );
        expect(screen.getByRole("heading", { level: 1, name: lesson.title }), `${course.slug} ${lesson.id}`).toBeInTheDocument();
        view.unmount();
      }
    }
  }, 60_000);
});

describe("sample courses in discovery", () => {
  it("count each category the same in the catalogue pills as the filter finds, for every board", () => {
    for (const board of BOARDS) {
      nav.search = new URLSearchParams(`board=${board}`);
      window.localStorage.setItem(BOARD_STORAGE_KEY, board);
      const view = withProviders(<CourseCatalog />);
      const pills = screen.getByRole("radiogroup", { name: "Course category" });
      const all = filterCourses(getListedCourseSummaries(), { board });
      expect(within(pills).getAllByRole("radio").map((pill) => pill.textContent), board).toEqual([
        `All courses, ${all.length}`,
        ...COURSE_CATEGORIES.map(({ id, title }) => `${title}, ${filterCourses(getListedCourseSummaries(), { board, category: id }).length}`),
      ]);
      const shown = [...document.querySelectorAll(".ccat__group a")].map((link) => link.getAttribute("href")).sort();
      expect(shown, board).toEqual(all.map((course) => routes.course(course.slug)).sort());
      view.unmount();
    }
  });

  it("filter by category, level, subject and code together, and keep empty combinations honest", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    nav.search = new URLSearchParams("board=caie&category=topical-solved-past-papers&qualification=igcse&subject=mathematics&code=0580");
    let view = withProviders(<CourseCatalog />);
    let shown = [...document.querySelectorAll(".ccat__group a")].map((link) => link.getAttribute("href"));
    expect(shown).toEqual([routes.course("caie-igcse-mathematics-0580-topical-solved-past-papers")]);
    expect(screen.getByText("1 sample CAIE course")).toBeInTheDocument();
    view.unmount();

    // Chemistry 0620 has only a Full Syllabus course: asking for its Topical Solved one finds none.
    nav.search = new URLSearchParams("board=caie&category=topical-solved-past-papers&code=0620");
    view = withProviders(<CourseCatalog />);
    shown = [...document.querySelectorAll(".ccat__group a")].map((link) => link.getAttribute("href"));
    expect(shown).toEqual([]);
    expect(screen.getByText("No courses match these filters")).toBeInTheDocument();
    view.unmount();

    // IB has no past papers, so no solved-paper course of either kind.
    window.localStorage.setItem(BOARD_STORAGE_KEY, "ib");
    nav.search = new URLSearchParams("board=ib&category=yearly-solved-past-papers");
    view = withProviders(<CourseCatalog />);
    expect(screen.getByText("No Yearly Solved Past Papers Video Courses yet")).toBeInTheDocument();
    view.unmount();
  });

  it("give every listed course one search result, named by its category", () => {
    const items = SYNTHETIC_SEARCH_ITEMS.filter((item) => item.kind === "course");
    for (const { id, title } of COURSE_CATEGORIES) {
      const found = items.filter((item) => item.subtitle?.startsWith(`${title} · `));
      expect(found.map((item) => item.href).sort(), id).toEqual(inCategory(id).map((course) => routes.course(course.slug)).sort());
    }
    expect(filterCourses(LISTED, { q: "full syllabus chemistry" }).every((course) => course.category === "full-syllabus")).toBe(true);
    expect(filterCourses(LISTED, { q: "full syllabus chemistry" }).length).toBeGreaterThan(0);
    expect(filterCourses(LISTED, { q: "topical solved physics" }).every((course) => course.category === "topical-solved-past-papers")).toBe(true);
    expect(filterCourses(LISTED, { q: "topical solved physics" }).length).toBeGreaterThan(0);
  });

  it("link each subject page to its courses: one course directly, several through the filtered catalogue", () => {
    for (const course of LISTED) {
      const href = subjectCoursesHref(course.subject)!;
      const forSubject = LISTED.filter((other) => other.subject === course.subject);
      if (forSubject.length === 1) {
        expect(href).toBe(routes.course(course.slug));
        continue;
      }
      const url = new URL(href, "https://example.test");
      expect(url.pathname).toBe("/courses");
      const filters = readCourseFilters(url.searchParams);
      expect(filterCourses(getListedCourseSummaries(), filters).map((other) => other.slug).sort(), course.slug).toEqual(
        forSubject.map((other) => other.slug).sort(),
      );
    }
  });

  it("show all three categories in the CAIE homepage row and in every board's Courses menu", () => {
    const featured = getFeaturedCourses().filter((course) => course.board.slug === "caie");
    expect(new Set(featured.map((course) => course.category))).toEqual(new Set(COURSE_CATEGORIES.map((category) => category.id)));
    for (const board of BOARDS) {
      const menu = navMenus(getBoardBySlug(board)).find((entry) => entry.id === "courses")!;
      const items = menu.groups.flatMap((group) => group.items);
      expect(items.map((item) => item.label)).toEqual(COURSE_CATEGORIES.map((category) => courseCategoryName(category.id)));
    }
  });
});

import BoardHubPage from "@/app/boards/[board]/page";
import CoursePage from "@/app/courses/[course]/page";
import { CartArt } from "@/components/cart/cart-art";
import { CourseCard } from "@/components/courses/course-card";
import { CourseCatalog } from "@/components/courses/course-catalog";
import { COURSE_ICONS, CourseCover, courseCoverOf, courseLineCover, libraryCourseCover } from "@/components/courses/course-cover";
import { CourseShowcase } from "@/components/home/course-showcase";
import { OwnedCourseCard } from "@/components/my-library/cards";
import { AppProviders } from "@/components/providers";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { getCourseSummaries } from "@/data/course-list";
import { COURSE_CATEGORIES, COURSE_MENU_ORDER, courseCategoryName, getCourseCategory, type CourseSummary } from "@/data/course-model";
import { getBoardTerms } from "@/data/curriculum";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { SAMPLE_STUDENT } from "@/lib/demo-state";
import { ownedCourses } from "@/lib/library/sources";
import { ownerForEmail } from "@/lib/owner";
import { BRAND_MANIFEST } from "@papacambridge/theme";
import { render, screen, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/courses",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));

/*
 * The global course thumbnail (owner brief, 16 Dec 2026): one shared `CourseCover`, composed from the
 * course's own data, on every course surface; no subject photos or strip art anywhere.
 */

const SRC = resolve(import.meta.dirname, "..");
const ROOT = resolve(SRC, "../../..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const COURSES = getCourseSummaries();
const WORDMARK = BRAND_MANIFEST.wordmarkDark.src;

const withProviders = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);

/** Checks one drawn cover against the course it stands for. */
function expectCover(cover: Element | null, course: CourseSummary) {
  expect(cover, course.slug).not.toBeNull();
  const showCode = Boolean(getBoardTerms(course.board.slug).codeTerm && course.subject.code);
  expect(cover).toHaveClass("cc__cover", "ccov", `ccov--${course.category ?? "uncategorised"}`);
  expect(cover).toHaveAttribute("aria-hidden", "true");
  expect(cover!.querySelector(".ccov__level")).toHaveTextContent(course.board.code);
  expect(cover!.querySelector(".ccov__subject")).toHaveTextContent(course.subject.name);
  // The category's exact name; a course with no category yet prints no type at all.
  if (course.category) expect(cover!.querySelector(".ccov__type")).toHaveTextContent(getCourseCategory(course.category).title);
  else expect(cover!.querySelector(".ccov__type")).toBeNull();
  const code = cover!.querySelector(".ccov__code")!;
  expect(code).toHaveTextContent(`${showCode ? course.subject.code : ""}${course.qualification.name}`);
  // Its one image is the official wordmark; nothing is a photo or a subject strip.
  expect([...cover!.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([WORDMARK]);
  expect(cover!.querySelector("picture")).toBeNull();
}

describe("course cover: what it prints", () => {
  it("prints the logo, board, subject, code, level and course type from each course's data", () => {
    for (const course of COURSES) {
      const { container, unmount } = render(<CourseCover cover={courseCoverOf(course)} />);
      expectCover(container.firstElementChild, course);
      unmount();
    }
  });

  it("leaves the code out where the board shows none, and keeps long subject names to two smaller lines", () => {
    const ib = COURSES.find((course) => course.board.slug === "ib")!;
    expect(getBoardTerms("ib").codeTerm).toBeUndefined();
    expect(courseCoverOf(ib).code).toBeNull();
    const { container, rerender } = render(<CourseCover cover={courseCoverOf(ib)} />);
    expect(container.querySelectorAll(".ccov__code > span")).toHaveLength(1);
    expect(container.querySelector(".ccov__code")).toHaveTextContent(ib.qualification.name);

    const long = { category: "topical-solved-past-papers", boardCode: "CAIE", qualification: "AS & A Level", subject: "Information and Communication Technology", code: "9626" } as const;
    rerender(<CourseCover cover={long} />);
    expect(container.querySelector(".ccov__subject")).toHaveAttribute("data-long", "xl");
    expect(container.querySelector(".ccov__subject")).toHaveTextContent(long.subject);
    rerender(<CourseCover cover={{ ...long, subject: "Further Mathematics" }} />);
    expect(container.querySelector(".ccov__subject")).toHaveAttribute("data-long", "l");
    rerender(<CourseCover cover={{ ...long, subject: "Physics" }} />);
    expect(container.querySelector(".ccov__subject")).not.toHaveAttribute("data-long");
  });

  it("sets every category's full name as a long type that may wrap beside the logo (owner brief, 17 Dec 2026)", () => {
    for (const { id, title } of COURSE_CATEGORIES) {
      const { container, unmount } = render(<CourseCover cover={{ category: id, boardCode: "CAIE", qualification: "IGCSE", subject: "Physics", code: "0625" }} />);
      const type = container.querySelector(".ccov__type")!;
      expect(type).toHaveTextContent(title);
      expect(type).toHaveAttribute("data-long", "");
      unmount();
    }
    // The long type takes the room beside the logo and wraps there, set right, instead of running off the cover.
    const rule = /\.ccov__type\[data-long\] \{([^}]*)\}/.exec(read("app/covers.css"))?.[1] ?? "";
    expect(rule).toContain("white-space: normal");
    expect(rule).toContain("min-width: 0");
    expect(rule).toContain("text-align: right");
  });

  it("gives every course type its own icon, colour token and cover rule, the same in both themes", () => {
    const tokens = readFileSync(resolve(ROOT, "packages/theme/src/tokens.css"), "utf8");
    const [light, dark] = tokens.split('[data-theme="dark"]');
    const covers = read("app/covers.css");
    expect(new Set(COURSE_MENU_ORDER)).toEqual(new Set(COURSE_CATEGORIES.map((category) => category.id)));
    const icons = new Set<unknown>();
    const colours = new Set<string>();
    const hex = (name: string): string => {
      const value = new RegExp(`${name}:\\s*([^;]+);`).exec(light!)?.[1]?.trim() ?? "";
      const alias = /^var\((--[a-z0-9-]+)\)$/.exec(value);
      return alias ? hex(alias[1]!) : value;
    };
    const luminance = (colour: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    for (const { id } of COURSE_CATEGORIES) {
      icons.add(COURSE_ICONS[id]);
      const token = `--cover-course-${id}`;
      expect(light, token).toContain(`${token}:`);
      expect(dark, `${token} is a printed colour: never redefined for dark`).not.toContain(`${token}:`);
      expect(covers).toContain(`.ccov--${id} { --cv: var(${token}); }`);
      const colour = hex(token);
      expect(colour, token).toMatch(/^#[0-9a-f]{6}$/i);
      colours.add(colour);
      // White type on the cover: at least 6:1 (the pack covers' bar).
      expect((1.05 / (luminance(colour) + 0.05)) >= 6, `${token} ${colour}`).toBe(true);
    }
    expect(icons.size).toBe(COURSE_CATEGORIES.length);
    expect(colours.size).toBe(COURSE_CATEGORIES.length);
  });
});

describe("course cover: every course surface draws it", () => {
  beforeEach(() => window.localStorage.setItem(BOARD_STORAGE_KEY, "caie"));
  const caie = COURSES.filter((course) => course.board.slug === "caie");
  const bySlug = (href: string | null) => COURSES.find((course) => href?.endsWith(`/courses/${course.slug}`));

  it("the course card, the homepage row and the catalogue", () => {
    const one = render(<CourseCard course={caie[0]!} />);
    expectCover(one.container.querySelector(".cc__cover"), caie[0]!);
    one.unmount();

    for (const ui of [<CourseShowcase key="row" />, <CourseCatalog key="catalogue" />]) {
      const view = withProviders(ui);
      const links = [...view.container.querySelectorAll<HTMLAnchorElement>("a.cc__link")];
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) expectCover(link.querySelector(".cc__cover"), bySlug(link.getAttribute("href"))!);
      view.unmount();
    }
  });

  it("the board page's courses, and the course page's cover and related courses", async () => {
    const board = withProviders(await BoardHubPage({ params: Promise.resolve({ board: "caie" }) } as PageProps<"/boards/[board]">));
    const boardLinks = [...board.container.querySelectorAll<HTMLAnchorElement>("a.cc__link")];
    expect(boardLinks.length).toBeGreaterThan(0);
    for (const link of boardLinks) expectCover(link.querySelector(".cc__cover"), bySlug(link.getAttribute("href"))!);
    board.unmount();

    const course = caie[0]!;
    const page = withProviders(await CoursePage({ params: Promise.resolve({ course: course.slug }) } as PageProps<"/courses/[course]">));
    expectCover(page.container.querySelector(".cdp__cover .cc__cover"), course);
    const related = [...page.container.querySelectorAll<HTMLAnchorElement>("a.cc__link")];
    expect(related.length).toBeGreaterThan(0);
    for (const link of related) expectCover(link.querySelector(".cc__cover"), bySlug(link.getAttribute("href"))!);
  });

  it("My Library's owned courses", () => {
    const catalog = buildLibraryCatalog();
    const views = ownedCourses({ owner: ownerForEmail(SAMPLE_STUDENT.email), sample: true, accessState: "active", catalog, from: "/learn/library" }, () => null);
    const drawn = views.filter((view) => view.course);
    expect(drawn.length).toBeGreaterThan(0);
    for (const view of drawn) {
      const { container, unmount } = withProviders(
        <ul>
          <OwnedCourseCard view={view} />
        </ul>,
      );
      expectCover(container.querySelector(".mlib-cover"), COURSES.find((course) => course.slug === view.course!.slug)!);
      expect(libraryCourseCover(view.course!)).toEqual(courseCoverOf(COURSES.find((course) => course.slug === view.course!.slug)!));
      unmount();
    }
  });

  it("cart, checkout and wishlist lines, from what a course line keeps", () => {
    for (const course of COURSES) {
      // What the course page adds to the cart and the wishlist (`CourseAccess`).
      const line = {
        id: course.slug,
        kind: "course" as const,
        title: course.title,
        boardCode: course.board.code,
        category: courseCategoryName(course.category),
        context: `${course.qualification.name} · ${course.subject.name}${course.subject.code ? ` ${course.subject.code}` : ""}`,
        subject: course.subject.name,
        ...(course.subject.code ? { code: course.subject.code } : {}),
      };
      expect(courseLineCover(line)).toEqual(courseCoverOf(course));
      for (const size of ["md", "sm"] as const) {
        const { container, unmount } = render(<CartArt item={line} size={size} />);
        const cover = container.querySelector(".cart-cover");
        expect(cover).toHaveClass(`cart-cover--${size}`);
        expectCover(cover, course);
        unmount();
      }
    }
    // An older line whose id is a legacy slug finds its category from the name it kept, today's or an earlier one.
    expect(courseLineCover({ id: "edexcel-bio-4bi1-crash", category: "Crash Course", boardCode: "Edexcel", context: "International GCSE · Biology 4BI1", subject: "Biology", code: "4BI1" })?.category).toBeNull();
    expect(courseLineCover({ id: "x", category: "Past Paper Course", boardCode: "CAIE", context: "IGCSE · Physics 0625", subject: "Physics", code: "0625" })?.category).toBe("yearly-solved-past-papers");
    expect(courseLineCover({ id: "x", category: "Topical Solved Past Papers Video Courses", boardCode: "CAIE", context: "IGCSE · Physics 0625", subject: "Physics" })?.category).toBe("topical-solved-past-papers");
    // A line saved under a course's earlier address finds today's category from it.
    expect(courseLineCover({ id: "caie-igcse-biology-0610-past-paper-solving", category: "Course", boardCode: "CAIE", context: "IGCSE · Biology 0610", subject: "Biology" })?.category).toBe("yearly-solved-past-papers");
    // A line too old to know its level keeps the plain tile.
    expect(courseLineCover({ id: "x", category: "Past Paper Course", boardCode: "CAIE", subject: "Physics" })).toBeNull();
    const { container } = render(<CartArt item={{ kind: "course", title: "Physics course", category: "Course", subject: "Physics" }} />);
    expect(container.querySelector(".ccov")).toBeNull();
    expect(container.querySelector(".cart-art--course")).not.toBeNull();
  });

  it("no source draws a course thumbnail any other way", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (name !== "test") walk(path);
        } else if (/\.(tsx?|css)$/.test(name)) files.push(path);
      }
    };
    walk(SRC);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      // No subject strip art or photos for courses, anywhere.
      expect(text, file).not.toMatch(/\/art\/course-|course-(maths|physics|biology)|cart-art__strip|cc__art\b/);
      // The 16:9 frame is drawn by CourseCover; elsewhere only as the catalogue's loading skeleton
      // and My Library's placeholder for a course no longer listed.
      if (/className="[^"]*\bcc__cover\b/.test(text)) {
        expect(file.replace(SRC, ""), file).toMatch(/components\/(courses\/course-catalog|my-library\/cards)\.tsx$/);
      }
    }
    expect(read("components/courses/course-cover.tsx")).toContain("cc__cover ccov ccov--");
    // The retired subject strips are gone from public/art.
    expect(readdirSync(resolve(SRC, "../public/art")).filter((name) => name.startsWith("course-"))).toEqual([]);
  });
});

describe("course cover: the homepage row keeps its order", () => {
  it("never puts two courses of one subject side by side", () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "caie");
    withProviders(<CourseShowcase />);
    const subjects = within(screen.getByRole("list", { name: "Sample courses" }))
      .getAllByRole("listitem")
      .map((card) => card.querySelector(".ccov__subject")!.textContent);
    // The approved order (it came from the subject strips before 16 Dec 2026), less the courses with no
    // category since 17 Dec 2026 (the former Crash Courses), which the row no longer lists, plus the
    // Full Syllabus and Topical Solved samples (owner brief, 18 Dec 2026).
    expect(subjects).toEqual(["Mathematics", "Biology", "Chemistry", "Physics", "Mathematics", "Biology"]);
    expect(subjects.every((subject, i) => subject !== subjects[i + 1])).toBe(true);
  });
});

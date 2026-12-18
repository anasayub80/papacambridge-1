import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { navMenus } from "@/components/header/nav-data";
import { getBoardBySlug } from "@/data/boards";
import {
  COURSE_CATEGORIES,
  COURSE_MENU_ORDER,
  courseCategoryName,
  getCourse,
  getCourseSummaries,
  getListedCourseSummaries,
  isListedCourse,
  LEGACY_COURSE_SLUGS,
  UNCATEGORISED_COURSE_LABEL,
} from "@/data/courses";
import { currentCourseCatalogAddress, currentCourseSlug, FORMER_COURSE_CATEGORY_IDS } from "@/data/former-course-categories";
import { planComparison } from "@/data/plan-comparison";
import { FULL_SYLLABUS_BENEFIT, PLAN_FAQS, STUDENT_PLAN_TIERS, TOPICAL_VIDEO_BENEFIT, YEARLY_VIDEO_BENEFIT } from "@/data/student-plans";

/*
 * Owner brief, 17 Dec 2026 ("Course categories"): exactly three course categories, by these names and
 * in this order, everywhere; the outdated ones gone from what anyone sees; the Student Plan benefits
 * renamed to match, with no change to what each plan includes, its price or its access. The course
 * to category mapping and the courses left without one are in `qa/course-categories/mapping.md`.
 */

const NAMES = ["Full Syllabus Video Courses", "Yearly Solved Past Papers Video Courses", "Topical Solved Past Papers Video Courses"];
const SRC = resolve(import.meta.dirname, "..");
// Block comments, and line comments not inside an address ("https://").
const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("the three course categories", () => {
  it("are exactly the owner's three, in the owner's order, each once, with one address each", () => {
    expect(COURSE_CATEGORIES.map((category) => category.title)).toEqual(NAMES);
    expect(COURSE_MENU_ORDER).toEqual(["full-syllabus", "yearly-solved-past-papers", "topical-solved-past-papers"]);
    expect(new Set(COURSE_CATEGORIES.map((category) => category.slugSuffix)).size).toBe(3);
    for (const category of COURSE_CATEGORIES) expect(category.description.length, category.id).toBeGreaterThan(0);
  });

  it("make the header's Courses menu for every board: the three, then All {board} courses", () => {
    for (const board of ["caie", "edexcel", "aqa"] as const) {
      const courses = navMenus(getBoardBySlug(board)).find((menu) => menu.id === "courses")!;
      expect(courses.groups.flatMap((group) => group.items.map((item) => item.label))).toEqual(NAMES);
      expect(courses.groups.at(-1)!.more?.label).toBe(`All ${getBoardBySlug(board).code} courses`);
      expect(courses.groups.flatMap((group) => group.items.map((item) => item.href))).toEqual(
        COURSE_MENU_ORDER.map((id) => `/courses?category=${id}&board=${board}`),
      );
    }
  });

  it("are the only categories any listed course has, and every listed course has one", () => {
    const listed = getListedCourseSummaries();
    expect(listed.length).toBeGreaterThan(0);
    for (const course of listed) expect(NAMES, course.slug).toContain(courseCategoryName(course.category));
    expect(listed.every((course) => course.slug.endsWith(`-${COURSE_CATEGORIES.find((category) => category.id === course.category)!.slugSuffix}`))).toBe(true);
  });

  it("leave the six former Crash Courses without one: unlisted, still open at their own addresses", () => {
    const waiting = getCourseSummaries().filter((course) => !isListedCourse(course));
    expect(waiting.map((course) => course.slug).sort()).toEqual(
      [
        "aqa-gcse-mathematics-8300-crash-course",
        "caie-as-a-level-physics-9702-crash-course",
        "caie-igcse-mathematics-0580-crash-course",
        "caie-igcse-physics-0625-crash-course",
        "edexcel-international-gcse-biology-4bi1-crash-course",
        "ib-dp-physics-crash-course",
      ].sort(),
    );
    for (const course of waiting) {
      expect(getCourse(course.slug), course.slug).toBeDefined();
      expect(courseCategoryName(course.category)).toBe(UNCATEGORISED_COURSE_LABEL);
      expect(course.title, course.slug).not.toMatch(/crash/i);
    }
  });
});

describe("the former categories and addresses", () => {
  it("map to the new categories, or to none for Crash Courses", () => {
    expect(FORMER_COURSE_CATEGORY_IDS).toEqual({
      "past-paper-solving": "yearly-solved-past-papers",
      "topical-past-papers": "topical-solved-past-papers",
      "crash-courses": null,
    });
    expect(currentCourseCatalogAddress({ category: "past-paper-solving", board: "caie" })).toEqual({
      href: "/courses?category=yearly-solved-past-papers&board=caie",
      permanent: true,
    });
    expect(currentCourseCatalogAddress({ category: "crash-courses" })).toEqual({ href: "/courses", permanent: false });
    // Today's addresses stay where they are.
    for (const id of COURSE_MENU_ORDER) expect(currentCourseCatalogAddress({ category: id })).toBeNull();
  });

  it("move every old course slug to a course that exists, and every old preview slug too", () => {
    expect(currentCourseSlug("caie-igcse-mathematics-0580-past-paper-solving")).toBe("caie-igcse-mathematics-0580-yearly-solved-past-papers");
    expect(currentCourseSlug("caie-igcse-mathematics-0580-past-paper-solving@demo")).toBe("caie-igcse-mathematics-0580-yearly-solved-past-papers@demo");
    for (const course of getCourseSummaries()) expect(currentCourseSlug(course.slug)).toBe(course.slug);
    for (const [from, to] of Object.entries(LEGACY_COURSE_SLUGS)) expect(getCourse(to), from).toBeDefined();
  });

  it("are not named anywhere in the code but the one module that keeps them (comments aside)", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (name !== "test") walk(path);
        } else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path);
      }
    };
    walk(SRC);
    const OLD = /Past Paper Solving|Topical Past Papers Video|Crash Course|Past-Paper Solving|Past Paper Course|Full Syllabus Course|Full Syllabus Video Course(?!s)|Yearly Video Solutions|Topical Video Solutions/;
    const offenders = files
      .filter((path) => relative(SRC, path) !== "data/former-course-categories.ts")
      .filter((path) => OLD.test(withoutComments(readFileSync(path, "utf8"))))
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });
});

describe("Student Plans: the video course benefits renamed, nothing else changed", () => {
  it("names them by the categories' own names", () => {
    expect([FULL_SYLLABUS_BENEFIT, YEARLY_VIDEO_BENEFIT, TOPICAL_VIDEO_BENEFIT]).toEqual(NAMES);
    expect(PLAN_FAQS.find((faq) => faq.id === "included")!.a).not.toMatch(/Video Solutions|Video Course\b/);
  });

  it("keeps every plan's price and exactly what it included before, under the new names", () => {
    // As approved since (secondary-edits merge, owner brief of 18 Dec 2026): $19/$99/$149/$199, no Predicted Papers in any
    // plan, Ad-Free directly under Revision Notes, Topical Solved Past Papers and its video course from Plus.
    expect(STUDENT_PLAN_TIERS.map((tier) => tier.price)).toEqual([19, 99, 149, 199].map((amount) => ({ amount, currency: "USD" })));
    const GO = [
      "Revision Notes",
      "Ad-Free Study Experience",
      // Compiled Past Papers, named Bulk Downloading in the plans (owner, 18 Dec 2026; was Bulk Download Past Papers).
      "Bulk Downloading",
      "Write Papers Online",
      "Full Featured Annotation",
      "MCQ Solver",
      "Mark My Answers",
      "Study Assistant",
      "Track Your Progress",
      "Parent / Guardian Dashboard",
    ];
    // Before 17 Dec 2026: Full Syllabus Video Course (Plus), Topical Video Solutions (Pro), Yearly Video Solutions (Ultra).
    const PLUS = [...GO, "Full Syllabus Video Courses", "Topical Past Papers", "Topical Solved Past Papers", "Topical Solved Past Papers Video Courses", "Enhanced AI Usage"];
    const PRO = [...PLUS, "Practice/Mock Papers", "AI Instructor 24/7 Calling", "Higher AI Usage Limits"];
    const ULTRA = [...PRO, "Yearly Solved Past Papers", "Yearly Solved Past Papers Video Courses", "Ultra AI Reasoning", "Near-Unlimited AI Usage"];
    expect(STUDENT_PLAN_TIERS.map((tier) => [...tier.includes])).toEqual([GO, PLUS, PRO, ULTRA]);
  });

  it("keeps the comparison table's cells: each video course benefit on the same plans as before", () => {
    const rows = planComparison().categories.find((category) => category.id === "video")!.rows;
    expect(rows.map((row) => row.name)).toEqual([FULL_SYLLABUS_BENEFIT, TOPICAL_VIDEO_BENEFIT, YEARLY_VIDEO_BENEFIT]);
    const on = (name: string) =>
      STUDENT_PLAN_TIERS.filter((tier) => rows.find((row) => row.name === name)!.cells[tier.id].kind === "included").map((tier) => tier.id);
    expect(on(FULL_SYLLABUS_BENEFIT)).toEqual(["plus", "pro", "ultra"]);
    // From Plus since the secondary-edits merge (17 Dec 2026), with Topical Solved Past Papers.
    expect(on(TOPICAL_VIDEO_BENEFIT)).toEqual(["plus", "pro", "ultra"]);
    expect(on(YEARLY_VIDEO_BENEFIT)).toEqual(["ultra"]);
  });
});

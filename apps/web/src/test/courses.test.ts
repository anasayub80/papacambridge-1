import {
  COURSE_CATEGORIES,
  LEGACY_COURSE_SLUGS,
  LESSON_TYPES,
  SAMPLE_CLIPS,
  courseLessons,
  courseStats,
  filterCourses,
  formatDuration,
  getCourse,
  getCourses,
  getFeaturedCourses,
  lessonAccess,
  previewLessons,
  relatedCourses,
} from "@/data/courses";
import { getPastPapers } from "@/data/past-papers";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PUBLIC = join(__dirname, "..", "..", "public");

describe("course fixtures", () => {
  const courses = getCourses();

  it("give every course a unique slug, a real subject and one of the owner's three categories, or none yet", () => {
    expect(courses.length).toBeGreaterThanOrEqual(12);
    expect(new Set(courses.map((c) => c.slug)).size).toBe(courses.length);
    for (const course of courses) {
      expect(course.slug).toMatch(/^[a-z0-9-]+$/);
      expect(course.subject.boardSlug).toBe(course.board.slug);
      expect(course.subject.qualificationSlug).toBe(course.qualification.slug);
      expect(getCourse(course.slug)).toBe(course);
    }
    // The owner's three categories, in the owner's order (owner brief, 17 Dec 2026), and no other.
    expect(COURSE_CATEGORIES.map((c) => c.title)).toEqual([
      "Full Syllabus Video Courses",
      "Yearly Solved Past Papers Video Courses",
      "Topical Solved Past Papers Video Courses",
    ]);
    expect(COURSE_CATEGORIES.map((c) => c.id)).toEqual(["full-syllabus", "yearly-solved-past-papers", "topical-solved-past-papers"]);
    // Every course is in one of them, or in none until the owner maps it (the former crash courses).
    // Since the owner's brief of 18 Dec 2026 every category has sample courses.
    const known = new Set<string | null>([...COURSE_CATEGORIES.map((c) => c.id), null]);
    for (const course of courses) expect(known.has(course.category), course.slug).toBe(true);
    expect(new Set(courses.map((c) => c.category))).toEqual(new Set([...COURSE_CATEGORIES.map((c) => c.id), null]));
    // Each category is built one way: whole papers are yearly, every topic taught is full syllabus,
    // questions by topic are topical; the topic recaps have no category.
    const FORMAT = { "yearly-solved-past-papers": "papers", "full-syllabus": "syllabus", "topical-solved-past-papers": "topical" } as const;
    for (const course of courses) expect(course.format, course.slug).toBe(course.category ? FORMAT[course.category] : "topics");
    // A title names the subject only: never a category, old or new.
    for (const course of courses) {
      expect(course.title).toBe(course.subject.code ? `${course.subject.name} ${course.subject.code}` : course.subject.name);
      expect(course.title).not.toMatch(/crash|solving|course/i);
    }
  });

  it("build category → course → sections → lessons with stable, unique lesson ids", () => {
    for (const course of courses) {
      expect(course.sections.length).toBeGreaterThanOrEqual(3);
      const lessons = courseLessons(course);
      expect(lessons.map((l) => l.id)).toEqual(lessons.map((_, i) => `l${i + 1}`));
      for (const section of course.sections) expect(section.lessons.length).toBeGreaterThan(0);
      for (const lesson of lessons) {
        expect(Object.keys(LESSON_TYPES)).toContain(lesson.type);
        expect(lesson.summary.length).toBeGreaterThan(10);
        // Durations are sample values, only where a length applies.
        if (lesson.type === "practice") expect(lesson.durationSec).toBeUndefined();
        else expect(lesson.durationSec).toBeGreaterThan(0);
      }
    }
  });

  it("keep media out of locked lessons: only free previews and demos reference a clip", () => {
    const clips = new Set(Object.keys(SAMPLE_CLIPS));
    for (const course of courses) {
      const previews = previewLessons(course);
      expect(previews.length).toBeGreaterThanOrEqual(1);
      for (const lesson of courseLessons(course)) {
        if (lessonAccess(lesson) === "locked") {
          expect(lesson.preview).toBeUndefined();
          expect(JSON.stringify(lesson)).not.toMatch(/\.(mp4|webm|m3u8|vtt)|https?:/);
        } else {
          expect(clips.has(lesson.preview!)).toBe(true);
          expect(LESSON_TYPES[lesson.type].playable).toBe(true);
        }
      }
      if (course.demo) expect(clips.has(course.demo)).toBe(true);
    }
    // One course has no demo connected, so the "no video" state is reachable.
    expect(courses.some((c) => c.demo === null)).toBe(true);
  });

  it("ship each synthetic clip with a poster and captions, all local", () => {
    for (const clip of Object.values(SAMPLE_CLIPS)) {
      for (const file of [clip.src, clip.poster, clip.captions]) {
        expect(file.startsWith("/samples/video/")).toBe(true);
        expect(existsSync(join(PUBLIC, file))).toBe(true);
      }
      const vtt = readFileSync(join(PUBLIC, clip.captions), "utf8");
      expect(vtt.startsWith("WEBVTT")).toBe(true);
      expect(vtt).toMatch(/Synthetic sample video/);
    }
  });

  it("link past-paper courses to papers that exist in the sample listing", () => {
    for (const course of courses.filter((c) => c.category === "yearly-solved-past-papers")) {
      const collection = getPastPapers(course.subject)!;
      const refs = courseLessons(course).flatMap((l) => (l.paper ? [l.paper] : []));
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(collection.papers.some((p) => p.slug === ref.item)).toBe(true);
    }
  });

  it("filter by category, board, qualification, subject, code and search text", () => {
    const yearly = filterCourses(courses, { category: "yearly-solved-past-papers" });
    expect(yearly.length).toBeGreaterThan(0);
    expect(yearly.every((c) => c.category === "yearly-solved-past-papers")).toBe(true);
    // An empty combination stays empty: IB has no past papers, so no solved-paper course.
    expect(filterCourses(courses, { category: "topical-solved-past-papers", board: "ib" })).toHaveLength(0);

    const caieIgcse = filterCourses(courses, { board: "caie", qualification: "igcse" });
    expect(caieIgcse.every((c) => c.board.slug === "caie" && c.qualification.slug === "igcse")).toBe(true);

    const maths = filterCourses(courses, { subject: "mathematics" });
    expect(new Set(maths.map((c) => c.subject.name))).toEqual(new Set(["Mathematics"]));

    // 0580 has a course in each category, and one with no category yet.
    expect(filterCourses(courses, { code: "0580" }).map((c) => c.subject.code)).toEqual(["0580", "0580", "0580", "0580"]);
    // Search by syllabus code, alias code, subject, board and category words.
    expect(filterCourses(courses, { q: "0580" })).toHaveLength(4);
    // 0980 is a subject of its own in the real catalogue (18 Dec 2026), no longer 0580's alias.
    expect(filterCourses(courses, { q: "0980" })).toHaveLength(0);
    expect(filterCourses(courses, { q: "4bi1" }).map((c) => c.subject.code)).toEqual(["4BI1"]);
    // Category words, today's and (for the same category) the earlier ones.
    expect(filterCourses(courses, { q: "mathematics yearly solved" }).every((c) => c.category === "yearly-solved-past-papers")).toBe(true);
    expect(filterCourses(courses, { q: "biology yearly solved" }).length).toBeGreaterThan(0);
    expect(filterCourses(courses, { q: "biology past paper solving" }).every((c) => c.category === "yearly-solved-past-papers")).toBe(true);
    expect(filterCourses(courses, { q: "biology past paper solving" }).length).toBeGreaterThan(0);
    expect(filterCourses(courses, { q: "cambridge biology" }).every((c) => c.board.slug === "caie")).toBe(true);
    expect(filterCourses(courses, { q: "zzzz" })).toHaveLength(0);
  });

  it("keep the homepage row's listed courses in their order and map every old placeholder slug", () => {
    // Courses without a category yet keep their place numbers but aren't listed (so 2, 3, 6 and 7 wait);
    // 8 to 10 are Full Syllabus and Topical Solved samples (owner brief, 18 Dec 2026).
    const featured = getFeaturedCourses();
    expect(featured.map((c) => c.featured)).toEqual([1, 4, 5, 8, 9, 10]);
    expect(featured.every((c) => c.category !== null)).toBe(true);
    for (const slug of Object.values(LEGACY_COURSE_SLUGS)) expect(getCourse(slug)).toBeDefined();
  });

  it("summarise sample durations and suggest related courses, never the course itself", () => {
    const course = getCourse("caie-igcse-mathematics-0580-yearly-solved-past-papers")!;
    const stats = courseStats(course);
    expect(stats.lessons).toBe(courseLessons(course).length);
    expect(stats.previews).toBe(2);
    expect(stats.videoSec).toBeGreaterThan(0);
    const related = relatedCourses(course);
    expect(related).not.toContain(course);
    // Listed courses only: the 0580 course with no category yet is never suggested.
    expect(related.every((c) => c.category !== null)).toBe(true);
    expect(related.length).toBeGreaterThan(0);
    expect(formatDuration(3900)).toBe("1 h 5 min");
    expect(formatDuration(2700)).toBe("45 min");
    expect(formatDuration(7200)).toBe("2 h");
  });
});

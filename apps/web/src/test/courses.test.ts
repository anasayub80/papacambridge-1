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

  it("give every course a unique slug, a real subject and both categories", () => {
    expect(courses.length).toBeGreaterThanOrEqual(12);
    expect(new Set(courses.map((c) => c.slug)).size).toBe(courses.length);
    for (const course of courses) {
      expect(course.slug).toMatch(/^[a-z0-9-]+$/);
      expect(course.subject.boardSlug).toBe(course.board.slug);
      expect(course.subject.qualificationSlug).toBe(course.qualification.slug);
      expect(getCourse(course.slug)).toBe(course);
    }
    // Every course is in a known category. The owner's two new categories (12 Dec 2026) have no course yet:
    // none is invented to fill them.
    const known = new Set(COURSE_CATEGORIES.map((c) => c.id));
    for (const course of courses) expect(known.has(course.category), course.slug).toBe(true);
    expect(new Set(courses.map((c) => c.category))).toEqual(new Set(["past-paper-solving", "crash-courses"]));
    expect(COURSE_CATEGORIES.map((c) => c.id)).toEqual(expect.arrayContaining(["full-syllabus", "topical-past-papers"]));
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
    for (const course of courses.filter((c) => c.category === "past-paper-solving")) {
      const collection = getPastPapers(course.subject)!;
      const refs = courseLessons(course).flatMap((l) => (l.paper ? [l.paper] : []));
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(collection.papers.some((p) => p.slug === ref.item)).toBe(true);
    }
  });

  it("filter by category, board, qualification, subject, code and search text", () => {
    const crash = filterCourses(courses, { category: "crash-courses" });
    expect(crash.length).toBeGreaterThan(0);
    expect(crash.every((c) => c.category === "crash-courses")).toBe(true);

    const caieIgcse = filterCourses(courses, { board: "caie", qualification: "igcse" });
    expect(caieIgcse.every((c) => c.board.slug === "caie" && c.qualification.slug === "igcse")).toBe(true);

    const maths = filterCourses(courses, { subject: "mathematics" });
    expect(new Set(maths.map((c) => c.subject.name))).toEqual(new Set(["Mathematics"]));

    expect(filterCourses(courses, { code: "0580" }).map((c) => c.subject.code)).toEqual(["0580", "0580"]);
    // Search by syllabus code, alias code, subject, board and category words.
    expect(filterCourses(courses, { q: "0580" })).toHaveLength(2);
    // 0980 is a subject of its own in the real catalogue (18 Dec 2026), no longer 0580's alias.
    expect(filterCourses(courses, { q: "0980" })).toHaveLength(0);
    expect(filterCourses(courses, { q: "4bi1" }).map((c) => c.subject.code)).toEqual(["4BI1"]);
    expect(filterCourses(courses, { q: "physics crash" }).every((c) => c.category === "crash-courses")).toBe(true);
    expect(filterCourses(courses, { q: "cambridge biology" }).every((c) => c.board.slug === "caie")).toBe(true);
    expect(filterCourses(courses, { q: "zzzz" })).toHaveLength(0);
  });

  it("keep the homepage row's seven courses in their order and map every old placeholder slug", () => {
    const featured = getFeaturedCourses();
    expect(featured).toHaveLength(7);
    expect(featured.map((c) => c.featured)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const slug of Object.values(LEGACY_COURSE_SLUGS)) expect(getCourse(slug)).toBeDefined();
  });

  it("summarise sample durations and suggest related courses, never the course itself", () => {
    const course = getCourse("caie-igcse-mathematics-0580-past-paper-solving")!;
    const stats = courseStats(course);
    expect(stats.lessons).toBe(courseLessons(course).length);
    expect(stats.previews).toBe(2);
    expect(stats.videoSec).toBeGreaterThan(0);
    const related = relatedCourses(course);
    expect(related).not.toContain(course);
    expect(related[0]?.subject).toBe(course.subject); // the 0580 crash course first
    expect(formatDuration(3900)).toBe("1 h 5 min");
    expect(formatDuration(2700)).toBe("45 min");
    expect(formatDuration(7200)).toBe("2 h");
  });
});

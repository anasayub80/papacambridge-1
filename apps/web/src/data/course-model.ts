import type { ExamBoardCandidate } from "./boards";
import type { Qualification, Subject } from "./curriculum";

/**
 * The course model and its registries (Phase 1A.5), kept apart from the sample fixtures in
 * `courses.ts` so pages that only render a curriculum or a player don't load the fixtures.
 *
 * Model: category → course → sections → lessons. Categories and lesson types are registries, so a
 * new course format or lesson format is one entry here; pages, filters, search and labels read
 * them.
 */

export interface CourseCategoryDef {
  readonly id: string;
  /** Catalog heading and filter label. */
  readonly title: string;
  /** Card label, as students read it. */
  readonly label: string;
  /** Slug suffix for course URLs. */
  readonly slugSuffix: string;
  readonly description: string;
}

/** Display order is array order. Add a category here; nothing else needs restructuring. */
export const COURSE_CATEGORIES = [
  {
    id: "past-paper-solving",
    title: "Past Paper Solving & Practice Courses",
    label: "Past Paper Course",
    slugSuffix: "past-paper-solving",
    description: "Past papers worked through question by question, with practice to try first.",
  },
  {
    id: "crash-courses",
    title: "Crash Courses",
    label: "Crash Course",
    slugSuffix: "crash-course",
    description: "A fast recap of the main topics before the exam, with exam-style questions.",
  },
  // Owner's Courses menu (12 Dec 2026). No course exists in these yet: the catalog says so.
  {
    id: "full-syllabus",
    title: "Full Syllabus Video Courses",
    label: "Full Syllabus Course",
    slugSuffix: "full-syllabus",
    description: "The whole syllabus taught on video, topic by topic.",
  },
  {
    id: "topical-past-papers",
    title: "Topical Past Papers Video Courses",
    label: "Topical Past Papers Course",
    slugSuffix: "topical-past-papers",
    description: "Past-paper questions worked through on video, topic by topic.",
  },
] as const satisfies readonly CourseCategoryDef[];

/**
 * The Courses menu's order (the owner's menu, 12 Dec 2026, with Crash Courses added): the header and
 * the footer list every category in this order, by its `title` (Batch 4B, owner decision D5).
 */
export const COURSE_MENU_ORDER: readonly CourseCategoryId[] = ["full-syllabus", "topical-past-papers", "past-paper-solving", "crash-courses"];

export type CourseCategoryId = (typeof COURSE_CATEGORIES)[number]["id"];

export function isCourseCategory(value: unknown): value is CourseCategoryId {
  return COURSE_CATEGORIES.some((category) => category.id === value);
}

export function getCourseCategory(id: CourseCategoryId): CourseCategoryDef {
  return COURSE_CATEGORIES.find((category) => category.id === id)!;
}

/** Lesson formats. `playable` lessons are videos; the others are practice or reading. */
export const LESSON_TYPES = {
  video: { label: "Video", playable: true },
  walkthrough: { label: "Paper walkthrough", playable: true },
  practice: { label: "Practice", playable: false },
  reading: { label: "Reading", playable: false },
} as const satisfies Record<string, { label: string; playable: boolean }>;

export type LessonType = keyof typeof LESSON_TYPES;

/**
 * The only video files in the prototype: synthetic clips made by
 * `apps/web/scripts/generate-sample-videos.swift` (no footage or voice; a chime at each step).
 */
export const SAMPLE_CLIPS = {
  "course-demo": {
    title: "Sample course demo",
    src: "/samples/video/course-demo.mp4",
    poster: "/samples/video/course-demo.jpg",
    captions: "/samples/video/course-demo.vtt",
    durationSec: 30,
  },
  "command-words": {
    title: "Reading the question: command words",
    src: "/samples/video/command-words.mp4",
    poster: "/samples/video/command-words.jpg",
    captions: "/samples/video/command-words.vtt",
    durationSec: 24,
  },
  "show-working": {
    title: "Showing your working",
    src: "/samples/video/show-working.mp4",
    poster: "/samples/video/show-working.jpg",
    captions: "/samples/video/show-working.vtt",
    durationSec: 24,
  },
} as const;

export type SampleClipId = keyof typeof SAMPLE_CLIPS;
export type SampleClip = (typeof SAMPLE_CLIPS)[SampleClipId];

// ---------------------------------------------------------------------------------------------
// Model

/** A past paper (or its mark scheme) that a lesson works through, opened in the reader. */
export interface LessonPaperRef {
  readonly item: string;
  /** Open the mark scheme instead of the question paper. */
  readonly doc?: "ms";
  readonly label: string;
}

export interface Lesson {
  /** Unique within the course and stable: `l1`, `l2`, … (the player keeps it in the URL). */
  readonly id: string;
  readonly title: string;
  readonly type: LessonType;
  /** Sample value. Absent where a length doesn't apply (practice at your own pace). */
  readonly durationSec?: number;
  /** Public free preview: the only media a lesson may reference in the public model. */
  readonly preview?: SampleClipId;
  readonly summary: string;
  readonly paper?: LessonPaperRef;
  /** Sample topic this lesson covers (crash courses), for its resources. */
  readonly topicSlug?: string;
}

export interface CourseSection {
  readonly id: string;
  readonly title: string;
  readonly lessons: readonly Lesson[];
}

export type CourseArt = "math" | "physics" | "biology";

/** What cards, the catalog and search need: no lessons (so client bundles stay small). */
export interface CourseSummary {
  readonly slug: string;
  readonly category: CourseCategoryId;
  readonly board: ExamBoardCandidate;
  readonly qualification: Qualification;
  readonly subject: Subject;
  readonly title: string;
  readonly summary: string;
  readonly art: CourseArt;
  /** Course demo video, or null where no demo is connected (the page says so). */
  readonly demo: SampleClipId | null;
  /** Position in the homepage row; absent = catalog only. */
  readonly featured?: number;
}

/** The full course, for the course page and the lesson player (server-built). */
export interface Course extends CourseSummary {
  readonly objectives: readonly string[];
  readonly requirements: readonly string[];
  readonly sections: readonly CourseSection[];
}

export type LessonAccess = "preview" | "locked";

/** Public pages: a lesson is a free preview or locked. Display only, never a security boundary. */
export function lessonAccess(lesson: Lesson): LessonAccess {
  return lesson.preview ? "preview" : "locked";
}

export function courseLessons(course: Pick<Course, "sections">): readonly Lesson[] {
  return course.sections.flatMap((section) => section.lessons);
}

export function sectionSeconds(section: CourseSection): number {
  return section.lessons.reduce((sum, lesson) => sum + (lesson.durationSec ?? 0), 0);
}

/** "1 h 5 min", "45 min", "under 1 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return "under 1 min";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}


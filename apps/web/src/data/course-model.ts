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
  /**
   * The category's one name, used everywhere it is named: the Courses menu, footer, catalogue pills
   * and headings, card and cover labels, breadcrumbs, page titles, search and the Student Plans.
   * Never shortened or reworded (owner brief, 17 Dec 2026).
   */
  readonly title: string;
  /** Slug suffix for course URLs. */
  readonly slugSuffix: string;
  readonly description: string;
}

/**
 * The owner's three course categories (owner brief, 17 Dec 2026), in the owner's order: display
 * order is array order everywhere (menus, footer, catalogue, Student Plans). They replace Past Paper
 * Solving & Practice Courses, Crash Courses and Topical Past Papers Video Courses; the earlier ids,
 * names and addresses live only in `former-course-categories.ts`. One entry per category, so a
 * future Admin Panel can manage them as data; nothing else names a category.
 */
export const COURSE_CATEGORIES = [
  {
    id: "full-syllabus",
    title: "Full Syllabus Video Courses",
    slugSuffix: "full-syllabus",
    description: "The whole syllabus taught on video, topic by topic.",
  },
  {
    id: "yearly-solved-past-papers",
    title: "Yearly Solved Past Papers Video Courses",
    slugSuffix: "yearly-solved-past-papers",
    description: "Full past papers solved on video, year by year and question by question.",
  },
  {
    id: "topical-solved-past-papers",
    title: "Topical Solved Past Papers Video Courses",
    slugSuffix: "topical-solved-past-papers",
    description: "Past-paper questions solved on video, grouped by syllabus topic.",
  },
] as const satisfies readonly CourseCategoryDef[];

export type CourseCategoryId = (typeof COURSE_CATEGORIES)[number]["id"];

/** The Courses menu's and the footer's order: the categories' own order (Batch 4B, owner decision D5). */
export const COURSE_MENU_ORDER: readonly CourseCategoryId[] = COURSE_CATEGORIES.map((category) => category.id);

export function isCourseCategory(value: unknown): value is CourseCategoryId {
  return COURSE_CATEGORIES.some((category) => category.id === value);
}

export function getCourseCategory(id: CourseCategoryId): CourseCategoryDef {
  return COURSE_CATEGORIES.find((category) => category.id === id)!;
}

/**
 * A course the owner has not yet put in one of the three categories (`category: null`): the sample
 * courses that were Crash Courses, which match none of them (`qa/course-categories/mapping.md`).
 * Until the owner decides, such a course keeps its page, its player and every link to it, but no
 * listing shows it (listings are by category) and it is labelled with this instead of a category.
 */
export const UNCATEGORISED_COURSE_LABEL = "Not in a course category yet";

/** The name a course's category is shown by: the category's own name, or that it has none yet. */
export function courseCategoryName(id: CourseCategoryId | null): string {
  return id ? getCourseCategory(id).title : UNCATEGORISED_COURSE_LABEL;
}

/** Whether a course appears in listings (catalogue, homepage, search, board and subject pages): only courses in a category. */
export function isListedCourse(course: { readonly category: CourseCategoryId | null }): boolean {
  return course.category !== null;
}

/**
 * A sample course's shape: whole past papers one by one (`papers`), a recap of the main topics
 * (`topics`), every topic taught from the start (`syllabus`), or past-paper questions grouped by
 * topic (`topical`). `courses.ts` builds the sections for each from the same model.
 */
export type CourseFormat = "papers" | "topics" | "syllabus" | "topical";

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
  /** Sample topic this lesson covers (topic-by-topic courses), for its resources. */
  readonly topicSlug?: string;
}

export interface CourseSection {
  readonly id: string;
  readonly title: string;
  readonly lessons: readonly Lesson[];
}

/** What cards, the catalog and search need: no lessons (so client bundles stay small). */
export interface CourseSummary {
  readonly slug: string;
  /** Null: not in a category yet (`UNCATEGORISED_COURSE_LABEL`), so reachable but not listed. */
  readonly category: CourseCategoryId | null;
  /**
   * How the sample course is built (fixtures only, never shown; `CourseFormat`). Not a category: the
   * category is what students see.
   */
  readonly format: CourseFormat;
  readonly board: ExamBoardCandidate;
  readonly qualification: Qualification;
  readonly subject: Subject;
  readonly title: string;
  readonly summary: string;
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


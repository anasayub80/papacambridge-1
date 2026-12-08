import { getBoardBySlug, type BoardSlug } from "./boards";
import {
  getCourseCategory,
  type CourseArt,
  type CourseCategoryId,
  type CourseSummary,
} from "./course-model";
import { getBoardTerms, getQualification, getSubject, slugify, type Subject } from "./curriculum";

/**
 * The sample course list (Phase 1A.5): what cards, the catalog, search and subject links need.
 * Light on purpose (no lessons, papers or topics), so client bundles that list courses stay small;
 * `courses.ts` builds the full courses from it for course pages and the lesson player.
 *
 * Every course here is sample data for design review: titles and summaries are examples, and
 * nothing describes real courses, instructors, availability, prices or outcomes.
 */

interface RawCourse {
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  readonly category: CourseCategoryId;
  readonly title: string;
  readonly summary: string;
  readonly art: CourseArt;
  readonly demo?: false;
  readonly featured?: number;
}

const RAW_COURSES: readonly RawCourse[] = [
  {
    board: "caie",
    qualification: "igcse",
    subject: "mathematics-0580",
    category: "past-paper-solving",
    title: "Mathematics 0580 — Past-Paper Solving",
    summary: "Recent papers worked through question by question, with a focus on method and pacing.",
    art: "math",
    featured: 1,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "physics-0625",
    category: "crash-courses",
    title: "Physics 0625 — Intensive Crash Course",
    summary: "A structured recap of the main topics, each paired with exam-style questions.",
    art: "physics",
    featured: 2,
  },
  {
    board: "edexcel",
    qualification: "international-gcse",
    subject: "biology-4bi1",
    category: "crash-courses",
    title: "Biology 4BI1 — Pre-Exam Crash Course",
    summary: "Topic recaps and worked data questions in the weeks before the exam.",
    art: "biology",
    featured: 3,
  },
  {
    board: "caie",
    qualification: "as-a-level",
    subject: "mathematics-9709",
    category: "past-paper-solving",
    title: "Mathematics 9709 — Past-Paper Solving",
    summary: "Pure Mathematics and Mechanics questions worked through, method first.",
    art: "math",
    featured: 4,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "biology-0610",
    category: "past-paper-solving",
    title: "Biology 0610 — Past-Paper Solving",
    summary: "Theory and practical-skills questions answered step by step.",
    art: "biology",
    featured: 5,
  },
  {
    board: "caie",
    qualification: "as-a-level",
    subject: "physics-9702",
    category: "crash-courses",
    title: "Physics 9702 — AS Crash Course",
    summary: "The AS topics in order, each paired with the kind of question that tests it.",
    art: "physics",
    featured: 6,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "mathematics-0580",
    category: "crash-courses",
    title: "Mathematics 0580 — Crash Course",
    summary: "Number, algebra, geometry and statistics recapped with short exam-style examples.",
    art: "math",
    featured: 7,
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "biology-8461",
    category: "past-paper-solving",
    title: "Biology 8461 — Past-Paper Solving",
    summary: "Recent papers worked through, including the required-practical questions.",
    art: "biology",
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "physics-8463",
    category: "past-paper-solving",
    title: "Physics 8463 — Past-Paper Solving",
    summary: "Calculations and explanations from recent papers, one part at a time.",
    art: "physics",
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "mathematics-8300",
    category: "crash-courses",
    title: "Mathematics 8300 — Crash Course",
    summary: "The main topics recapped quickly, with a worked question for each.",
    art: "math",
  },
  {
    board: "edexcel",
    qualification: "international-gcse",
    subject: "mathematics-a-4ma1",
    category: "past-paper-solving",
    title: "Mathematics A 4MA1 — Past-Paper Solving",
    summary: "Recent papers worked through question by question.",
    art: "math",
  },
  {
    board: "ib",
    qualification: "dp",
    subject: "physics",
    category: "crash-courses",
    title: "Physics — Crash Course",
    summary: "A recap of the main physics topics, with an exam-style question for each.",
    art: "physics",
    // No demo connected: shows the honest "no video" state.
    demo: false,
  },
];

function summarize(raw: RawCourse): CourseSummary {
  const qualification = getQualification(raw.board, raw.qualification);
  const subject = getSubject(raw.board, raw.qualification, raw.subject);
  if (!qualification || !subject) throw new Error(`Course fixture has no subject: ${raw.board}/${raw.subject}`);
  return {
    slug: `${raw.board}-${raw.qualification}-${raw.subject}-${getCourseCategory(raw.category).slugSuffix}`,
    category: raw.category,
    board: getBoardBySlug(raw.board),
    qualification,
    subject,
    title: raw.title,
    summary: raw.summary,
    art: raw.art,
    demo: raw.demo === false ? null : "course-demo",
    ...(raw.featured ? { featured: raw.featured } : {}),
  };
}

const SUMMARIES: readonly CourseSummary[] = RAW_COURSES.map(summarize);

export function getCourseSummaries(): readonly CourseSummary[] {
  return SUMMARIES;
}

/** The homepage row, in its approved order. */
export function getFeaturedCourses(): readonly CourseSummary[] {
  return SUMMARIES.filter((course) => course.featured).sort((a, b) => a.featured! - b.featured!);
}

/** Sample courses for one subject (subject pages link to them). */
export function coursesForSubject(subject: Subject): CourseSummary[] {
  return SUMMARIES.filter((course) => course.subject === subject);
}

export function courseBoards(): BoardSlug[] {
  return [...new Set(SUMMARIES.map((course) => course.board.slug))];
}

// ---------------------------------------------------------------------------------------------
// Catalog filtering

export interface CourseFilters {
  readonly category?: CourseCategoryId;
  readonly board?: BoardSlug;
  readonly qualification?: string;
  /** Subject name as a slug ("mathematics", "physics"), across boards. */
  readonly subject?: string;
  /** Syllabus or specification code. */
  readonly code?: string;
  readonly q?: string;
}

export function subjectKey(course: CourseSummary): string {
  return slugify(course.subject.name);
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[—–_/-]+/g, " ")
    .replace(/[^a-z0-9& ]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function haystack(course: CourseSummary): string {
  const terms = getBoardTerms(course.board.slug);
  const category = getCourseCategory(course.category);
  return normalize(
    [
      course.title,
      course.summary,
      category.title,
      category.label,
      course.board.code,
      terms.displayName,
      ...terms.keywords,
      course.qualification.name,
      course.subject.name,
      course.subject.code ?? "",
      ...(course.subject.aliasCodes ?? []),
      course.subject.tiers ?? "",
    ].join(" "),
  );
}

const HAYSTACKS = new Map(SUMMARIES.map((course) => [course.slug, haystack(course)]));

/** Every word of the query must appear (subject, code, board, qualification, category or title). */
export function matchesCourseQuery(course: CourseSummary, query: string): boolean {
  const tokens = normalize(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return true;
  const text = HAYSTACKS.get(course.slug) ?? haystack(course);
  const words = new Set(text.split(" "));
  return tokens.every((token) => (token.length <= 2 ? words.has(token) : text.includes(token)));
}

export function filterCourses<T extends CourseSummary>(courses: readonly T[], filters: CourseFilters): T[] {
  return courses.filter(
    (course) =>
      (!filters.category || course.category === filters.category) &&
      (!filters.board || course.board.slug === filters.board) &&
      (!filters.qualification || course.qualification.slug === filters.qualification) &&
      (!filters.subject || subjectKey(course) === filters.subject) &&
      (!filters.code || course.subject.code === filters.code) &&
      (!filters.q || matchesCourseQuery(course, filters.q)),
  );
}

/** Old placeholder slugs (`/preview/courses/<slug>`) handed out before Phase 1A.5. */
export const LEGACY_COURSE_SLUGS: Readonly<Record<string, string>> = {
  "igcse-math-0580-past-paper-solving": "caie-igcse-mathematics-0580-past-paper-solving",
  "igcse-physics-0625-crash-course": "caie-igcse-physics-0625-crash-course",
  "edexcel-bio-4bi1-crash": "edexcel-international-gcse-biology-4bi1-crash-course",
  "alevel-math-9709-solving": "caie-as-a-level-mathematics-9709-past-paper-solving",
  "igcse-biology-0610-past-paper-solving": "caie-igcse-biology-0610-past-paper-solving",
  "alevel-physics-9702-crash-course": "caie-as-a-level-physics-9702-crash-course",
  "igcse-math-0580-crash-course": "caie-igcse-mathematics-0580-crash-course",
};

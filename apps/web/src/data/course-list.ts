import { getBoardBySlug, type BoardSlug } from "./boards";
import {
  courseCategoryName,
  getCourseCategory,
  isListedCourse,
  type CourseCategoryId,
  type CourseFormat,
  type CourseSummary,
} from "./course-model";
import { FORMER_COURSE_CATEGORY_TITLES } from "./former-course-categories";
import { getBoardTerms, getQualification, getSubject, slugify, type Subject } from "./curriculum";

/**
 * The sample course list (Phase 1A.5): what cards, the catalog, search and subject links need.
 * Light on purpose (no lessons, papers or topics), so client bundles that list courses stay small;
 * `courses.ts` builds the full courses from it for course pages and the lesson player.
 *
 * Every course here is sample data for design review: titles and summaries are examples, and
 * nothing describes real courses, instructors, availability, prices or outcomes.
 *
 * Categories (owner brief, 17 Dec 2026; `qa/course-categories/mapping.md`): the courses that work
 * through whole past papers are Yearly Solved Past Papers Video Courses. The topic-by-topic recaps
 * (once Crash Courses) match none of the three categories, so they have none (`category: null`)
 * until the owner decides: their pages and links keep working, but no listing shows them. A title
 * is the subject and code; the category is shown beside it, never written into it.
 *
 * Full Syllabus and Topical Solved Past Papers Video Courses got sample courses on the owner's brief
 * of 18 Dec 2026 (`qa/briefs/course-samples-brief.md`), so all three categories can be reviewed.
 * They are entries in this same list, built by the same code: every board, level, subject and code
 * is a real catalogue subject (`curriculum.ts`; `summarize` throws on any other), and the course
 * itself (sections, lessons, durations, summaries) is sample data like the rest.
 */

interface RawCourse {
  readonly board: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  /** Null: not in a category yet (see above). */
  readonly category: CourseCategoryId | null;
  readonly format: CourseFormat;
  /** Address ending of a course with no category yet: the one it had (`-crash-course`), until the owner maps it. */
  readonly slugSuffix?: string;
  readonly summary: string;
  readonly demo?: false;
  readonly featured?: number;
}

const RAW_COURSES: readonly RawCourse[] = [
  {
    board: "caie",
    qualification: "igcse",
    subject: "mathematics-0580",
    category: "yearly-solved-past-papers",
    format: "papers",
    summary: "Recent papers worked through question by question, with a focus on method and pacing.",
    featured: 1,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "physics-0625",
    category: null,
    format: "topics",
    slugSuffix: "crash-course",
    summary: "A structured recap of the main topics, each paired with exam-style questions.",
    featured: 2,
  },
  {
    board: "edexcel",
    qualification: "international-gcse",
    subject: "biology-4bi1",
    category: null,
    format: "topics",
    slugSuffix: "crash-course",
    summary: "Topic recaps and worked data questions in the weeks before the exam.",
    featured: 3,
  },
  {
    board: "caie",
    qualification: "as-a-level",
    subject: "mathematics-9709",
    category: "yearly-solved-past-papers",
    format: "papers",
    summary: "Pure Mathematics and Mechanics questions worked through, method first.",
    featured: 4,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "biology-0610",
    category: "yearly-solved-past-papers",
    format: "papers",
    summary: "Theory and practical-skills questions answered step by step.",
    featured: 5,
  },
  {
    board: "caie",
    qualification: "as-a-level",
    subject: "physics-9702",
    category: null,
    format: "topics",
    slugSuffix: "crash-course",
    summary: "The AS topics in order, each paired with the kind of question that tests it.",
    featured: 6,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "mathematics-0580",
    category: null,
    format: "topics",
    slugSuffix: "crash-course",
    summary: "Number, algebra, geometry and statistics recapped with short exam-style examples.",
    featured: 7,
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "biology-8461",
    category: "yearly-solved-past-papers",
    format: "papers",
    summary: "Recent papers worked through, including the required-practical questions.",
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "physics-8463",
    category: "yearly-solved-past-papers",
    format: "papers",
    summary: "Calculations and explanations from recent papers, one part at a time.",
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "mathematics-8300",
    category: null,
    format: "topics",
    slugSuffix: "crash-course",
    summary: "The main topics recapped quickly, with a worked question for each.",
  },
  {
    board: "edexcel",
    qualification: "international-gcse",
    subject: "mathematics-a-4ma1",
    category: "yearly-solved-past-papers",
    format: "papers",
    summary: "Recent papers worked through question by question.",
  },
  {
    board: "ib",
    qualification: "dp",
    subject: "physics",
    category: null,
    format: "topics",
    slugSuffix: "crash-course",
    summary: "A recap of the main physics topics, with an exam-style question for each.",
    // No demo connected: shows the honest "no video" state.
    demo: false,
  },

  // Full Syllabus Video Courses (sample courses, owner brief 18 Dec 2026): every topic taught in order.
  {
    board: "caie",
    qualification: "igcse",
    subject: "chemistry-0620",
    category: "full-syllabus",
    format: "syllabus",
    summary: "Every topic taught from the start, in syllabus order, with a worked example for each.",
    featured: 8,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "mathematics-0580",
    category: "full-syllabus",
    format: "syllabus",
    summary: "Number to statistics, each topic explained step by step before any exam questions.",
  },
  {
    board: "caie",
    qualification: "as-a-level",
    subject: "biology-9700",
    category: "full-syllabus",
    format: "syllabus",
    summary: "The syllabus taught topic by topic, with diagrams explained and a check after each topic.",
    featured: 10,
  },
  {
    board: "edexcel",
    qualification: "international-gcse",
    subject: "physics-4ph1",
    category: "full-syllabus",
    format: "syllabus",
    summary: "Each topic of the specification taught in order, with the key equations worked through.",
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "chemistry-8462",
    category: "full-syllabus",
    format: "syllabus",
    summary: "The specification taught in order, with the required practicals explained along the way.",
  },
  {
    board: "ocr",
    qualification: "gcse",
    subject: "computer-science-j277",
    category: "full-syllabus",
    format: "syllabus",
    summary: "Every topic of the specification taught in order, with worked examples and short checks.",
  },
  {
    board: "ib",
    qualification: "dp",
    subject: "mathematics-analysis-and-approaches",
    category: "full-syllabus",
    format: "syllabus",
    summary: "The subject guide taught topic by topic, with worked examples at each step.",
  },

  // Topical Solved Past Papers Video Courses (sample courses, owner brief 18 Dec 2026): past-paper
  // questions solved topic by topic. Only subjects with sample topical papers to draw questions from.
  {
    board: "caie",
    qualification: "igcse",
    subject: "physics-0625",
    category: "topical-solved-past-papers",
    format: "topical",
    summary: "Past-paper questions solved topic by topic, from motion and forces onwards.",
    featured: 9,
  },
  {
    board: "caie",
    qualification: "igcse",
    subject: "mathematics-0580",
    category: "topical-solved-past-papers",
    format: "topical",
    summary: "Past-paper questions grouped by topic and solved one step at a time.",
  },
  {
    board: "caie",
    qualification: "as-a-level",
    subject: "chemistry-9701",
    category: "topical-solved-past-papers",
    format: "topical",
    summary: "Past-paper questions solved topic by topic, calculations and explanations alike.",
  },
  {
    board: "caie",
    qualification: "o-level",
    subject: "mathematics-syllabus-d-4024",
    category: "topical-solved-past-papers",
    format: "topical",
    summary: "Past-paper questions on each topic solved in turn, with the method set out in full.",
  },
  {
    board: "edexcel",
    qualification: "gcse",
    subject: "mathematics-1ma1",
    category: "topical-solved-past-papers",
    format: "topical",
    summary: "Past-paper questions grouped by topic and solved on video, one part at a time.",
  },
  {
    board: "aqa",
    qualification: "gcse",
    subject: "combined-science-trilogy-8464",
    category: "topical-solved-past-papers",
    format: "topical",
    summary: "Past-paper questions solved topic by topic, across biology, chemistry and physics.",
  },
  {
    board: "ocr",
    qualification: "gcse",
    subject: "physics-a-gateway-science-j249",
    category: "topical-solved-past-papers",
    format: "topical",
    summary: "Past-paper questions grouped by topic, each calculation and explanation solved in turn.",
  },
];

function summarize(raw: RawCourse): CourseSummary {
  const qualification = getQualification(raw.board, raw.qualification);
  const subject = getSubject(raw.board, raw.qualification, raw.subject);
  if (!qualification || !subject) throw new Error(`Course fixture has no subject: ${raw.board}/${raw.subject}`);
  const suffix = raw.category ? getCourseCategory(raw.category).slugSuffix : raw.slugSuffix;
  if (!suffix) throw new Error(`Course fixture has no address ending: ${raw.board}/${raw.subject}`);
  return {
    slug: `${raw.board}-${raw.qualification}-${raw.subject}-${suffix}`,
    category: raw.category,
    format: raw.format,
    board: getBoardBySlug(raw.board),
    qualification,
    subject,
    title: subject.code ? `${subject.name} ${subject.code}` : subject.name,
    summary: raw.summary,
    demo: raw.demo === false ? null : "course-demo",
    ...(raw.featured ? { featured: raw.featured } : {}),
  };
}

const SUMMARIES: readonly CourseSummary[] = RAW_COURSES.map(summarize);

const LISTED: readonly CourseSummary[] = SUMMARIES.filter(isListedCourse);

/** Every sample course, those not in a category yet included (course pages, the player, My Library, progress). */
export function getCourseSummaries(): readonly CourseSummary[] {
  return SUMMARIES;
}

/** The courses listings show: those in one of the three categories (catalogue, search, homepage, board pages). */
export function getListedCourseSummaries(): readonly CourseSummary[] {
  return LISTED;
}

/** The homepage row, in its approved order (listed courses only). */
export function getFeaturedCourses(): readonly CourseSummary[] {
  return LISTED.filter((course) => course.featured).sort((a, b) => a.featured! - b.featured!);
}

/**
 * Sample courses for one subject: the listed ones for public subject pages, or "all" where a link to
 * a course without a category yet keeps it reachable (the learner subject page, topic resources).
 */
export function coursesForSubject(subject: Subject, scope: "listed" | "all" = "listed"): CourseSummary[] {
  return (scope === "all" ? SUMMARIES : LISTED).filter((course) => course.subject === subject);
}

/** Boards with at least one listed course. */
export function courseBoards(): BoardSlug[] {
  return [...new Set(LISTED.map((course) => course.board.slug))];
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
  return normalize(
    [
      course.title,
      course.summary,
      courseCategoryName(course.category),
      // Earlier names of the same category still find it (never shown).
      ...(course.category ? (FORMER_COURSE_CATEGORY_TITLES[course.category] ?? []) : []),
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

/** Old placeholder slugs (`/preview/courses/<slug>`) handed out before Phase 1A.5, with today's addresses. */
export const LEGACY_COURSE_SLUGS: Readonly<Record<string, string>> = {
  "igcse-math-0580-past-paper-solving": "caie-igcse-mathematics-0580-yearly-solved-past-papers",
  "igcse-physics-0625-crash-course": "caie-igcse-physics-0625-crash-course",
  "edexcel-bio-4bi1-crash": "edexcel-international-gcse-biology-4bi1-crash-course",
  "alevel-math-9709-solving": "caie-as-a-level-mathematics-9709-yearly-solved-past-papers",
  "igcse-biology-0610-past-paper-solving": "caie-igcse-biology-0610-yearly-solved-past-papers",
  "alevel-physics-9702-crash-course": "caie-as-a-level-physics-9702-crash-course",
  "igcse-math-0580-crash-course": "caie-igcse-mathematics-0580-crash-course",
};

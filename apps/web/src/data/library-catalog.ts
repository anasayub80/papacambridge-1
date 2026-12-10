import type { BoardSlug } from "./boards";
import { getBoardTerms } from "./curriculum";
import { courseLessons, getCourseCategory, getCourses, type CourseArt, type CourseCategoryId } from "./courses";
import { resolveSubject, SAMPLE_STUDENT_SUBJECTS, subjectKey } from "./learner";
import { learningContentIndex, LEARNING_SUBJECT_KEYS, type LearningContentIndex } from "./learning/registry";
import { allMcqPapers } from "./mcq/catalog";
import { MCQ_SUBJECTS } from "./mcq/registry";
import { getProducts } from "./products";
import { syllabusFor } from "./syllabus";
import { VIDEOS } from "./video/catalog";
import type { VideoResource } from "./video/model";

/*
 * What My Library needs from the catalogs (Phase 1B.5), built on the server and passed to the page
 * as plain data: which products, courses, notes, decks, cards, questions and multiple-choice papers
 * exist (so a saved item or record whose content has gone says so instead of opening a broken
 * page), course lessons for progress and resume, and topic names for the topic filter. The client
 * never loads the product or course catalogs, question banks, the PDF engine or the video player
 * to draw the library.
 */

export interface CatalogCourse {
  readonly slug: string;
  readonly title: string;
  readonly category: CourseCategoryId;
  readonly categoryLabel: string;
  readonly subjectKey: string;
  readonly board: BoardSlug;
  readonly boardCode: string;
  readonly qualificationName: string;
  readonly subjectName: string;
  /** The subject code where the board shows one ("0625"), else null. */
  readonly code: string | null;
  readonly codeTerm: string | null;
  readonly art: CourseArt;
  /** Lesson ids and titles, in order. */
  readonly lessons: readonly (readonly [id: string, title: string])[];
}

export interface CatalogTopic {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly subtopics: readonly { readonly id: string; readonly name: string }[];
}

export interface LibraryCatalog {
  /** Product slugs on sale today. */
  readonly products: readonly string[];
  readonly courses: readonly CatalogCourse[];
  /** Topic names per subject key, for subjects with study tools or the sample student's subjects. */
  readonly topics: Readonly<Record<string, readonly CatalogTopic[]>>;
  readonly learning: LearningContentIndex;
  /** Multiple-choice paper ids (`board/qualification/subject/paper`). */
  readonly mcqPapers: readonly string[];
  /** Videos by id (Phase 1B.6): what a video record needs to be listed (no media, no transcript). */
  readonly videos: Readonly<Record<string, CatalogVideo>>;
}

export type CatalogVideo = Pick<VideoResource, "id" | "version" | "kind" | "title" | "subjectKey" | "availability" | "access" | "durationSec"> & {
  readonly topicId: string | null;
  readonly chapters: number;
};

let cached: LibraryCatalog | null = null;

export function buildLibraryCatalog(): LibraryCatalog {
  if (cached) return cached;
  const courses: CatalogCourse[] = getCourses().map((course) => {
    const codeTerm = getBoardTerms(course.board.slug).codeTerm ?? null;
    return {
      slug: course.slug,
      title: course.title,
      category: course.category,
      categoryLabel: getCourseCategory(course.category).label,
      subjectKey: subjectKey(course.board.slug, course.qualification.slug, course.subject.slug),
      board: course.board.slug,
      boardCode: course.board.code,
      qualificationName: course.qualification.name,
      subjectName: course.subject.name,
      code: codeTerm && course.subject.code ? course.subject.code : null,
      codeTerm,
      art: course.art,
      lessons: courseLessons(course).map((lesson) => [lesson.id, lesson.title] as const),
    };
  });

  const topics: Record<string, CatalogTopic[]> = {};
  const keys = new Set([...LEARNING_SUBJECT_KEYS, ...MCQ_SUBJECTS.map((rule) => rule.subjectKey), ...SAMPLE_STUDENT_SUBJECTS]);
  for (const key of keys) {
    const subject = resolveSubject(key);
    if (!subject) continue;
    topics[key] = syllabusFor(subject.subject, key).topics.map((topic) => ({
      id: topic.id,
      slug: topic.slug,
      name: topic.name,
      subtopics: topic.subtopics.map((sub) => ({ id: sub.id, name: sub.name })),
    }));
  }

  cached = {
    products: getProducts().map((product) => product.slug),
    courses,
    topics,
    learning: learningContentIndex(),
    mcqPapers: allMcqPapers().map((paper) => paper.id),
    videos: Object.fromEntries(
      VIDEOS.map((video) => [
        video.id,
        {
          id: video.id,
          version: video.version,
          kind: video.kind,
          title: video.title,
          subjectKey: video.subjectKey,
          availability: video.availability,
          access: video.access,
          durationSec: video.durationSec,
          topicId: video.topic?.topicId ?? null,
          chapters: video.chapters.length,
        },
      ]),
    ),
  };
  return cached;
}

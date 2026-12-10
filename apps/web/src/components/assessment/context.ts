import { isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { mockCatalog } from "@/data/assessment/mocks";
import { mockSlug } from "@/data/assessment/model";
import { subjectKey as keyOf, subjectLabel } from "@/data/learner";
import { paperInfo } from "@/data/learning/from-mcq";
import { topicLearningSummary, writtenQuestionsFor } from "@/data/learning/registry";
import { mcqPapersForSubject } from "@/data/mcq/catalog";
import { hasMcqContent } from "@/data/mcq/registry";
import { syllabusFor } from "@/data/syllabus";
import { videosForSubject } from "@/data/video/catalog";
import { questionVideos } from "@/data/video/model";
import type { TopicLinks } from "@/lib/assessment/results";
import { routes } from "@/lib/routes";
import { videoHref } from "@/lib/video/links";
import type { AssessmentContext, QuestionVideoLink } from "./assessment-page";

/*
 * Server side of the assessment pages (Phase 1B.8): everything a subject's exams and reviews need,
 * as plain data. Written questions go without their mark schemes (those load after submission);
 * multiple-choice questions load in the browser by id. Review links are only those that exist.
 */

export function resolveAssessmentSubject(board: string, qualification: string, slug: string) {
  if (!isBoardSlug(board) || !getQualification(board, qualification)) return null;
  const subject = getSubject(board, qualification, slug);
  return subject ? { board, qualification, subject, key: keyOf(board, qualification, subject.slug) } : null;
}

/** Each topic's name and the study resources that exist for it today. */
export function topicLinksFor(found: NonNullable<ReturnType<typeof resolveAssessmentSubject>>): Record<string, TopicLinks> {
  const { board, qualification, subject, key } = found;
  const syllabus = syllabusFor(subject, key);
  const mcq = hasMcqContent(key);
  const topicVideos = new Set(videosForSubject(key).filter((video) => video.kind === "topic-revision" && video.availability === "published").map((video) => video.topic?.topicId));
  return Object.fromEntries(
    syllabus.topics.map((topic) => {
      const summary = topicLearningSummary(key, topic.id);
      const links: TopicLinks = {
        name: topic.name,
        note: summary.note ? routes.learnTopic(board, qualification, subject.slug, topic.slug) : null,
        cards: summary.deck ? routes.learnFlashcards(board, qualification, subject.slug, topic.slug) : null,
        practice: summary.written ? routes.learnPractice(board, qualification, subject.slug, topic.slug) : null,
        mcq: mcq ? routes.mcqPractice(board, qualification, subject.slug, { set: "topic", topic: topic.id }) : null,
        video: topicVideos.has(topic.id) ? routes.learnTopic(board, qualification, subject.slug, topic.slug, { view: "video" }) : null,
      };
      return [topic.id, links];
    }),
  );
}

export async function assessmentContext(board: string, qualification: string, slug: string): Promise<AssessmentContext | null> {
  const found = resolveAssessmentSubject(board, qualification, slug);
  if (!found) return null;
  const { subject, key } = found;
  const syllabus = syllabusFor(subject, key);
  const written = writtenQuestionsFor(key);
  const mocks = await mockCatalog(key);
  const videos: Record<string, QuestionVideoLink> = {};
  for (const [id, mapped] of questionVideos(videosForSubject(key))) {
    const href = videoHref(mapped.video, mapped.chapterId);
    if (href) videos[id] = { href, title: mapped.video.title };
  }
  return {
    subjectKey: key,
    subjectLabel: subjectLabel(subject),
    subjectHref: routes.learnSubject(found.board, found.qualification, subject.slug),
    mocksHref: routes.learnMocks(found.board, found.qualification, subject.slug),
    testsHref: routes.learnTests(found.board, found.qualification, subject.slug),
    content: {
      written: written.questions,
      stimuli: written.stimuli,
      papers: mcqPapersForSubject(subject).map(paperInfo),
      syllabusVersion: syllabus.id,
    },
    mocks: mocks.map((mock) => ({ id: mock.id, calculator: mock.calculator, instructions: mock.instructions, materials: mock.materials, warnings: mock.warnings })),
    topics: topicLinksFor(found),
    videos,
  };
}

export interface ResultsContext {
  readonly subjectKey: string;
  readonly subjectLabel: string;
  readonly subjectHref: string;
  readonly mocksHref: string;
  readonly testsHref: string;
  readonly syllabusVersion: string;
  readonly topics: Readonly<Record<string, TopicLinks>>;
  /** The subject's mocks, for "another mock paper" (cover pages). */
  readonly mocks: readonly { readonly id: string; readonly title: string; readonly href: string; readonly calculator: boolean }[];
}

/** What the results page needs: no question content, only links and names. */
export async function resultsContext(board: string, qualification: string, slug: string): Promise<ResultsContext | null> {
  const found = resolveAssessmentSubject(board, qualification, slug);
  if (!found) return null;
  const { subject, key } = found;
  const mocks = await mockCatalog(key);
  return {
    subjectKey: key,
    subjectLabel: subjectLabel(subject),
    subjectHref: routes.learnSubject(found.board, found.qualification, subject.slug),
    mocksHref: routes.learnMocks(found.board, found.qualification, subject.slug),
    testsHref: routes.learnTests(found.board, found.qualification, subject.slug),
    syllabusVersion: syllabusFor(subject, key).id,
    topics: topicLinksFor(found),
    mocks: mocks.flatMap((mock) => {
      const mockSlugValue = mockSlug(mock.id);
      return mockSlugValue ? [{ id: mock.id, title: mock.title, href: routes.learnMock(found.board, found.qualification, subject.slug, mockSlugValue), calculator: mock.calculator }] : [];
    }),
  };
}

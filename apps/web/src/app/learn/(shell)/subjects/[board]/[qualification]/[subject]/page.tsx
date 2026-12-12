import { ContentReviewLink } from "@/components/content-review/review-link";
import type { SubjectDestinationId } from "@/components/learner/nav-config";
import { SubjectWorkspace, type DestinationLink } from "@/components/learner/subject-workspace";
import { BOARD_SLUGS, isBoardSlug } from "@/data/boards";
import { coursesForSubject } from "@/data/course-list";
import { getQualification, getQualifications, getSubject, getSubjects } from "@/data/curriculum";
import { subjectKey, subjectLabel } from "@/data/learner";
import { hasMocks } from "@/data/assessment/mocks";
import { topicLearningSummary, writtenQuestionsFor } from "@/data/learning/registry";
import { hasMcqContent } from "@/data/mcq/registry";
import { hasPastPapers } from "@/data/past-papers";
import { syllabusFor } from "@/data/syllabus";
import { hasTopicalPapers } from "@/data/topics";
import { videosForSubject } from "@/data/video/catalog";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return BOARD_SLUGS.flatMap((board) =>
    getQualifications(board).flatMap((qualification) =>
      getSubjects(board, qualification.slug).map((subject) => ({ board, qualification: qualification.slug, subject: subject.slug })),
    ),
  );
}

function resolve(board: string, qualification: string, slug: string) {
  if (!isBoardSlug(board) || !getQualification(board, qualification)) return null;
  const subject = getSubject(board, qualification, slug);
  return subject ? { board, qualification, subject } : null;
}

export async function generateMetadata({ params }: PageProps<"/learn/subjects/[board]/[qualification]/[subject]">): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  return { title: found ? subjectLabel(found.subject) : "Subject" };
}

/**
 * Subject page (Phase 1B.1, topics in 1B.2, destinations in 1B.11D). The server works out where
 * each of the eight destinations opens for this subject from the existing fixtures, or that there
 * is nothing yet, and passes the topic tree; the client adds sample progress and the Pro tags.
 */
export default async function LearnerSubjectPage({ params }: PageProps<"/learn/subjects/[board]/[qualification]/[subject]">) {
  const { board: boardParam, qualification: qualParam, subject: subjectParam } = await params;
  const found = resolve(boardParam, qualParam, subjectParam);
  if (!found) notFound();
  const { board, qualification, subject } = found;

  const courses = coursesForSubject(subject);
  const course = courses.find((entry) => entry.category === "crash-courses") ?? courses.find((entry) => entry.category === "past-paper-solving");
  const key = subjectKey(board, qualification, subject.slug);
  const mcq = hasMcqContent(key);
  const syllabus = syllabusFor(subject, key);
  // Sample learning content (Phase 1B.4) exists for a few topics: the tiles open the first of them.
  const learning = syllabus.topics.map((topic) => ({ topic, has: topicLearningSummary(key, topic.id) }));
  const deckTopic = learning.find((entry) => entry.has.deck)?.topic;
  const questionTopic = learning.find((entry) => entry.has.written)?.topic;
  const firstTopic = syllabus.topics[0];
  const topicHref = (slug: string, view?: string) => routes.learnTopic(board, qualification, subject.slug, slug, { view });
  const tests = mcq || writtenQuestionsFor(key).questions.length > 0;
  const videos = videosForSubject(key).length > 0;

  const links: Record<SubjectDestinationId, DestinationLink> = {
    // Signed-in students read notes inside the topic page, beside the video and questions.
    notes: firstTopic ? { href: topicHref(firstTopic.slug, "notes"), feature: "revision-notes" } : { feature: "revision-notes" },
    // Interactive topical questions are Pro; the free topical past papers are a different thing, named as such.
    topical: questionTopic
      ? { href: topicHref(questionTopic.slug, "questions"), feature: "topic-questions" }
      : hasTopicalPapers(subject)
        ? { href: routes.topical(board, qualification, subject.slug), detail: "Topical past papers (PDF)", feature: "topical-papers" }
        : { feature: "topic-questions" },
    papers: hasPastPapers(subject) ? { href: routes.learnSubjectPapers(board, qualification, subject.slug), feature: "past-papers" } : { feature: "past-papers" },
    mcq: mcq ? { href: routes.learnSubjectMcq(board, qualification, subject.slug), feature: "mcq-solver" } : { feature: "mcq-solver" },
    // Straight to the cards, not to the topic's notes.
    flashcards: deckTopic ? { href: routes.learnFlashcards(board, qualification, subject.slug, deckTopic.slug), feature: "flashcards" } : { feature: "flashcards" },
    mocks: hasMocks(key)
      ? { href: routes.learnMocks(board, qualification, subject.slug), feature: "mock-exams" }
      : tests
        ? { href: routes.learnTests(board, qualification, subject.slug), detail: "Build your own test", feature: "custom-tests" }
        : { feature: "mock-exams" },
    videos: videos
      ? { href: routes.learnVideos(board, qualification, subject.slug), feature: "revision-videos" }
      : course
        ? { href: routes.course(course.slug), detail: course.title, feature: "crash-courses" }
        : { feature: "revision-videos" },
    // Progress and the Mistakes Center (1B.9) exist for every subject.
    progress: { href: routes.learnSubjectProgress(board, qualification, subject.slug), feature: "progress" },
  };

  return (
    <>
      <SubjectWorkspace subjectKey={key} publicHref={routes.subject(board, qualification, subject.slug)} links={links} syllabus={syllabus} />
      {/* Local review mode only: renders nothing in a normal or public build. */}
      <ContentReviewLink board={board} qualification={qualification} subject={subject.slug} />
    </>
  );
}

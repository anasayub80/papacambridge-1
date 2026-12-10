import { SubjectWorkspace, type ToolLink } from "@/components/learner/subject-workspace";
import { BOARD_SLUGS, isBoardSlug } from "@/data/boards";
import { coursesForSubject } from "@/data/course-list";
import { getBoardTerms, getQualification, getQualifications, getSubject, getSubjects } from "@/data/curriculum";
import type { LearnerToolId } from "@/data/learner-access";
import { subjectKey, subjectLabel } from "@/data/learner";
import { hasMocks } from "@/data/assessment/mocks";
import { topicLearningSummary, writtenQuestionsFor } from "@/data/learning/registry";
import { hasMcqContent } from "@/data/mcq/registry";
import { hasPastPapers } from "@/data/past-papers";
import { syllabusFor } from "@/data/syllabus";
import { hasRevisionNotes, hasTopicalPapers } from "@/data/topics";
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
 * Subject workspace (Phase 1B.1, topics in 1B.2). The server works out what each tool can open for
 * this subject from the existing fixtures and passes the subject's topic tree; the client adds the
 * sample progress and Pro labels.
 */
export default async function LearnerSubjectPage({ params }: PageProps<"/learn/subjects/[board]/[qualification]/[subject]">) {
  const { board: boardParam, qualification: qualParam, subject: subjectParam } = await params;
  const found = resolve(boardParam, qualParam, subjectParam);
  if (!found) notFound();
  const { board, qualification, subject } = found;

  const courses = coursesForSubject(subject);
  const crash = courses.find((course) => course.category === "crash-courses");
  const solving = courses.find((course) => course.category === "past-paper-solving");
  const papers = hasPastPapers(subject);
  const key = subjectKey(board, qualification, subject.slug);
  const mcq = hasMcqContent(key);
  const syllabus = syllabusFor(subject, key);
  // Sample learning content (Phase 1B.4) exists for a few topics: the tools open the first of them.
  const learning = syllabus.topics.map((topic) => ({ topic, has: topicLearningSummary(key, topic.id) }));
  const deckTopic = learning.find((entry) => entry.has.deck)?.topic;
  const questionTopic = learning.find((entry) => entry.has.written)?.topic;
  const topicHref = (slug: string, view?: string) => routes.learnTopic(board, qualification, subject.slug, slug, { view });
  // Videos (1B.6) open where they belong; the subject's video index lists them.
  const videos = videosForSubject(key);
  const paperVideos = videos.some((video) => video.kind === "paper-solution" || video.kind === "question-explanation");
  const topicVideo = videos.find((video) => video.kind === "topic-revision" && video.topic);
  const videoTopic = topicVideo ? syllabus.topics.find((topic) => topic.id === topicVideo.topic!.topicId) : undefined;
  const tools: Partial<Record<LearnerToolId, ToolLink>> = {
    "revision-notes": hasRevisionNotes(subject)
      ? { href: routes.notes(board, qualification, subject.slug) }
      : { none: "No revision notes for this subject in the prototype" },
    "past-papers": papers
      ? { href: routes.pastPapers(board, qualification, subject.slug) }
      : { none: "No sample past papers for this subject yet" },
    "crash-courses": crash ? { href: routes.course(crash.slug) } : { none: "No crash course for this subject yet" },
    flashcards: deckTopic ? { href: topicHref(deckTopic.slug) } : { none: "No flashcards for this subject in the prototype yet" },
    "topic-questions": questionTopic
      ? { href: topicHref(questionTopic.slug, "questions") }
      : {
          none: "No interactive questions for this subject in the prototype yet",
          ...(hasTopicalPapers(subject)
            ? { related: { label: "Topical past papers (available now)", href: routes.topical(board, qualification, subject.slug) } }
            : {}),
        },
    "mcq-solver": mcq
      ? { href: routes.mcqSubject(board, qualification, subject.slug) }
      : { none: "No multiple-choice papers prepared for this subject yet" },
    // The Mistakes Center (1B.9) collects mistakes from every question type, so every subject has one.
    mistakes: { href: routes.learnSubjectProgress(board, qualification, subject.slug, { view: "mistakes" }) },
    strengths: { href: routes.learnSubjectProgress(board, qualification, subject.slug, { view: "topics" }) },
    progress: { href: routes.learnSubjectProgress(board, qualification, subject.slug) },
    "solving-videos": paperVideos
      ? { href: routes.learnVideos(board, qualification, subject.slug) }
      : {
          none: "No solution videos for this subject in the prototype yet",
          ...(solving ? { related: { label: "Past-Paper Solving course (available now)", href: routes.course(solving.slug) } } : {}),
        },
    "revision-videos": videoTopic ? { href: topicHref(videoTopic.slug, "video") } : { none: "No topic videos for this subject in the prototype yet" },
    // Mock exams and custom tests (1B.8): sample mocks exist for two subjects; a custom test needs sample questions.
    "mock-exams": hasMocks(key)
      ? { href: routes.learnMocks(board, qualification, subject.slug) }
      : { none: "No sample mock papers for this subject yet", ...(mcq ? { related: { label: "MCQ papers in exam mode (available now)", href: routes.mcqSubject(board, qualification, subject.slug) } } : {}) },
    "custom-tests":
      mcq || writtenQuestionsFor(key).questions.length
        ? { href: routes.learnTests(board, qualification, subject.slug) }
        : { none: "No sample questions to build a test from for this subject yet" },
  };

  return (
    <SubjectWorkspace
      subjectKey={key}
      codeTerm={getBoardTerms(board).codeTerm ?? "Code"}
      publicHref={routes.subject(board, qualification, subject.slug)}
      tools={tools}
      syllabus={syllabus}
    />
  );
}

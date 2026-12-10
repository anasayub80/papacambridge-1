import { resolveAssessmentSubject } from "@/components/assessment/context";
import { TestBuilderPage, type BuilderTopic } from "@/components/assessment/test-builder";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { builderBank } from "@/data/assessment/bank";
import { hasMocks, MOCK_SUBJECT_KEYS } from "@/data/assessment/mocks";
import { contextLabel, resolveSubject, subjectLabel } from "@/data/learner";
import { LEARNING_SUBJECT_KEYS } from "@/data/learning/registry";
import { mcqSubjects } from "@/data/mcq/catalog";
import { syllabusFor } from "@/data/syllabus";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "@/app/mcq/mcq.css";
import "@/app/learn/assessment.css";
import "@/app/learn/progress.css";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/tests">;

/** Subjects with sample questions are prerendered; any other subject renders its honest empty state on demand. */
export const dynamicParams = true;

export function generateStaticParams() {
  return [...new Set([...MOCK_SUBJECT_KEYS, ...LEARNING_SUBJECT_KEYS, ...mcqSubjects().map((entry) => entry.key)])].flatMap((key) => {
    const found = resolveSubject(key);
    return found ? [{ board: found.board, qualification: found.qualification.slug, subject: found.subject.slug }] : [];
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolveAssessmentSubject(board, qualification, subject);
  return { title: found ? `Custom tests · ${subjectLabel(found.subject)}` : "Custom tests" };
}

/**
 * The custom test builder (Phase 1B.8D). The server sends the subject's topic tree and a compact
 * question bank (ids, topics, types, marks and flags: no question text, no mark schemes); the page
 * counts and assembles from it, and the workspace loads question content only once a test starts.
 */
export default async function TestsRoute({ params }: Props) {
  const { board, qualification, subject: slug } = await params;
  const found = resolveAssessmentSubject(board, qualification, slug);
  if (!found) notFound();
  const { subject, key } = found;
  const syllabus = syllabusFor(subject, key);
  const bank = await builderBank(subject, key, syllabus);
  const topics: BuilderTopic[] = syllabus.topics.map((topic) => ({ id: topic.id, name: topic.name, subtopics: topic.subtopics.map((sub) => ({ id: sub.id, name: sub.name })) }));

  return (
    <Suspense fallback={<ContentSkeleton label="Loading the test builder" />}>
      <TestBuilderPage
        subjectKey={key}
        subjectName={subject.name}
        subjectLabel={subjectLabel(subject)}
        eyebrow={contextLabel(found.board, found.qualification)}
        subjectHref={routes.learnSubject(found.board, found.qualification, subject.slug)}
        mocksHref={hasMocks(key) ? routes.learnMocks(found.board, found.qualification, subject.slug) : null}
        syllabusVersion={syllabus.id}
        syllabusLabel={syllabus.label}
        topics={topics}
        bank={bank}
      />
    </Suspense>
  );
}

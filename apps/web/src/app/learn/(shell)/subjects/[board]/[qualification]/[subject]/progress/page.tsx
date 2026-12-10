import { ContentSkeleton } from "@/components/learner/session-gate";
import { SubjectProgressPage } from "@/components/progress/subject-progress";
import { isBoardSlug } from "@/data/boards";
import { MOCK_SUBJECT_KEYS } from "@/data/assessment/mocks";
import { getQualification, getSubject } from "@/data/curriculum";
import { resolveSubject, subjectKey, subjectLabel } from "@/data/learner";
import { LEARNING_SUBJECT_KEYS } from "@/data/learning/registry";
import { mcqSubjects } from "@/data/mcq/catalog";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "../../../../../../progress.css";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/progress">;

/** Subjects with questions are prerendered; any other subject renders on demand (with its honest empty state). */
export const dynamicParams = true;

export function generateStaticParams() {
  return [...new Set([...MOCK_SUBJECT_KEYS, ...LEARNING_SUBJECT_KEYS, ...mcqSubjects().map((entry) => entry.key)])].flatMap((key) => {
    const found = resolveSubject(key);
    return found ? [{ board: found.board, qualification: found.qualification.slug, subject: found.subject.slug }] : [];
  });
}

function resolve(board: string, qualification: string, slug: string) {
  if (!isBoardSlug(board) || !getQualification(board, qualification)) return null;
  const subject = getSubject(board, qualification, slug);
  return subject ? { subject, key: subjectKey(board, qualification, subject.slug) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  return { title: found ? `Progress · ${subjectLabel(found.subject)}` : "Progress" };
}

/** One subject's progress (Phase 1B.9): My Progress with the subject fixed. */
export default async function SubjectProgressRoute({ params }: Props) {
  const { board, qualification, subject: slug } = await params;
  const found = resolve(board, qualification, slug);
  if (!found) notFound();
  return (
    <Suspense fallback={<ContentSkeleton label="Loading the subject's progress" />}>
      <SubjectProgressPage subjectKey={found.key} />
    </Suspense>
  );
}

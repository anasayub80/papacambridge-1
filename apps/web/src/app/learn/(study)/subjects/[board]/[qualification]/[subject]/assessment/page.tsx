import { AssessmentPage } from "@/components/assessment/assessment-page";
import { assessmentContext } from "@/components/assessment/context";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { MOCK_SUBJECT_KEYS } from "@/data/assessment/mocks";
import { LEARNING_SUBJECT_KEYS } from "@/data/learning/registry";
import { resolveSubject, subjectLabel } from "@/data/learner";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "@/app/content.css";
import "@/app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css";
import "@/app/mcq/[board]/[qualification]/[subject]/solve/solver.css";
import "@/app/mcq/mcq.css";
import "@/app/learn/assessment.css";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/assessment">;

/** Subjects with sample questions are prerendered; any other subject has nothing to sit. */
export const dynamicParams = true;

export function generateStaticParams() {
  return [...new Set([...MOCK_SUBJECT_KEYS, ...LEARNING_SUBJECT_KEYS])].flatMap((key) => {
    const found = resolveSubject(key);
    return found ? [{ board: found.board, qualification: found.qualification.slug, subject: found.subject.slug }] : [];
  });
}

/** Full window, like the reader and the MCQ solver: draw under notches and shrink with the keyboard. */
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolveSubject(`${board}/${qualification}/${subject}`);
  return { title: found ? `Exam · ${subjectLabel(found.subject)}` : "Exam" };
}

/**
 * The assessment workspace (Phase 1B.8B/C) for one attempt (`?attempt=`): the exam while it is in
 * progress, the review once submitted. The server sends the subject's written questions (without
 * mark schemes), the multiple-choice papers' metadata, the mocks' settings and the review links.
 */
export default async function AssessmentRoute({ params }: Props) {
  const { board, qualification, subject } = await params;
  const ctx = await assessmentContext(board, qualification, subject);
  if (!ctx) notFound();
  return (
    <Suspense fallback={<ContentSkeleton label="Opening your exam" />}>
      <AssessmentPage ctx={ctx} />
    </Suspense>
  );
}

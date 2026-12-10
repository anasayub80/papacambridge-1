import { resultsContext } from "@/components/assessment/context";
import { ResultsPage } from "@/components/assessment/results-page";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { MOCK_SUBJECT_KEYS } from "@/data/assessment/mocks";
import { LEARNING_SUBJECT_KEYS } from "@/data/learning/registry";
import { resolveSubject, subjectLabel } from "@/data/learner";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "@/app/mcq/mcq.css";
import "@/app/learn/assessment.css";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/results">;

export const dynamicParams = true;

export function generateStaticParams() {
  return [...new Set([...MOCK_SUBJECT_KEYS, ...LEARNING_SUBJECT_KEYS])].flatMap((key) => {
    const found = resolveSubject(key);
    return found ? [{ board: found.board, qualification: found.qualification.slug, subject: found.subject.slug }] : [];
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolveSubject(`${board}/${qualification}/${subject}`);
  return { title: found ? `Results · ${subjectLabel(found.subject)}` : "Results" };
}

/** Results of one submitted mock exam or custom test (Phase 1B.8C), for the attempt in `?attempt=`. */
export default async function ResultsRoute({ params }: Props) {
  const { board, qualification, subject } = await params;
  const ctx = await resultsContext(board, qualification, subject);
  if (!ctx) notFound();
  return (
    <Suspense fallback={<ContentSkeleton label="Loading your results" />}>
      <ResultsPage ctx={ctx} />
    </Suspense>
  );
}

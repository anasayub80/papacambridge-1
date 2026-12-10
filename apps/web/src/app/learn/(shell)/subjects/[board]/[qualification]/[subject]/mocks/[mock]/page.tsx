import { ExamCover } from "@/components/assessment/exam-cover";
import { resolveAssessmentSubject } from "@/components/assessment/context";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { findMock, mockSlugs } from "@/data/assessment/mocks";
import { codeTerm, contextLabel, resolveSubject, subjectLabel } from "@/data/learner";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "@/app/content.css";
import "@/app/mcq/mcq.css";
import "@/app/learn/assessment.css";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/mocks/[mock]">;

export const dynamicParams = true;

export function generateStaticParams() {
  return mockSlugs().flatMap(({ subjectKey, slug }) => {
    const found = resolveSubject(subjectKey);
    return found ? [{ board: found.board, qualification: found.qualification.slug, subject: found.subject.slug, mock: slug }] : [];
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, mock } = await params;
  const found = resolveAssessmentSubject(board, qualification, subject);
  const definition = found ? await findMock(found.key, mock) : null;
  return { title: definition && found ? `${definition.title} · ${subjectLabel(found.subject)}` : "Mock exam" };
}

/** A mock's cover page (Phase 1B.8B): the paper's facts and conditions; nothing starts here. */
export default async function MockCoverPage({ params }: Props) {
  const { board, qualification, subject: slug, mock } = await params;
  const found = resolveAssessmentSubject(board, qualification, slug);
  const definition = found ? await findMock(found.key, mock) : null;
  if (!found || !definition) notFound();
  const { subject } = found;
  return (
    <Suspense fallback={<ContentSkeleton label="Loading the mock exam" />}>
      <ExamCover
        definition={definition}
        subjectName={subject.name}
        subjectLabel={subjectLabel(subject)}
        eyebrow={contextLabel(found.board, found.qualification)}
        code={subject.code ? { term: codeTerm(found.board), value: subject.code } : null}
        subjectHref={routes.learnSubject(found.board, found.qualification, subject.slug)}
        mocksHref={routes.learnMocks(found.board, found.qualification, subject.slug)}
      />
    </Suspense>
  );
}

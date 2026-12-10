import { MockCatalog, type MockEntry } from "@/components/assessment/mock-catalog";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { MOCK_SUBJECT_KEYS, mockCatalog } from "@/data/assessment/mocks";
import { mockSlug } from "@/data/assessment/model";
import { codeTerm, contextLabel, resolveSubject, subjectKey, subjectLabel } from "@/data/learner";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import "@/app/learn/assessment.css";

/** Subjects with sample mocks are prerendered; any other subject renders its honest empty state on demand. */
export const dynamicParams = true;

export function generateStaticParams() {
  return MOCK_SUBJECT_KEYS.flatMap((key) => {
    const found = resolveSubject(key);
    return found ? [{ board: found.board, qualification: found.qualification.slug, subject: found.subject.slug }] : [];
  });
}

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/mocks">;

function resolve(board: string, qualification: string, slug: string) {
  if (!isBoardSlug(board) || !getQualification(board, qualification)) return null;
  const subject = getSubject(board, qualification, slug);
  return subject ? { board, qualification, subject, key: subjectKey(board, qualification, subject.slug) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  return { title: found ? `Mock exams · ${subjectLabel(found.subject)}` : "Mock exams" };
}

/**
 * A subject's sample mock exams (Phase 1B.8A). The server resolves each mock against the question
 * bank and passes plain facts (counts, marks, minutes); no question content loads on this page.
 */
export default async function SubjectMocksPage({ params }: Props) {
  const { board, qualification, subject: slug } = await params;
  const found = resolve(board, qualification, slug);
  if (!found) notFound();
  const { subject, key } = found;
  const definitions = await mockCatalog(key);
  const mocks: MockEntry[] = definitions.map((definition) => ({
    id: definition.id,
    title: definition.title,
    setId: definition.set?.id ?? "other",
    setLabel: definition.set?.label ?? "Other papers",
    component: definition.component?.number ? `${definition.component.term} ${definition.component.number}` : "PapaCambridge format",
    componentName: definition.component?.name ?? definition.title,
    tier: definition.tier,
    format: definition.format,
    questions: definition.questions.length,
    marks: definition.totalMarks,
    minutes: definition.minutes ?? 0,
    calculator: definition.calculator,
    materials: definition.materials.length,
    note: definition.note,
    href: routes.learnMock(found.board, found.qualification, subject.slug, mockSlug(definition.id)!),
  }));

  return (
    <Suspense fallback={<ContentSkeleton label="Loading the mock exams" />}>
      <MockCatalog
        subjectName={subject.name}
        subjectLabel={subjectLabel(subject)}
        eyebrow={contextLabel(found.board, found.qualification)}
        subjectHref={routes.learnSubject(found.board, found.qualification, subject.slug)}
        codeText={subject.code ? `${codeTerm(found.board)} ${subject.code}` : null}
        mocks={mocks}
        alternatives={[
          { label: "Past papers", href: routes.pastPapers(found.board, found.qualification, subject.slug) },
          { label: "Free MCQ solver", href: routes.mcq() },
        ]}
        testsHref={routes.learnTests(found.board, found.qualification, subject.slug)}
      />
    </Suspense>
  );
}

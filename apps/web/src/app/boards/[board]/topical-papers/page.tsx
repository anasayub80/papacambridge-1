import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { BoardSubjectIndex } from "@/components/library/board-subject-index";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import { describeSubject, getBoardTerms, getQualifications, getSubjects } from "@/data/curriculum";
import { hasTopicalPapers } from "@/data/topics";
import { routes } from "@/lib/routes";
import { boardCrumbs } from "@/lib/subject-page";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return BOARD_SLUGS.map((board) => ({ board }));
}

export async function generateMetadata({ params }: PageProps<"/boards/[board]/topical-papers">): Promise<Metadata> {
  const { board } = await params;
  if (!isBoardSlug(board)) return {};
  return {
    title: `${getBoardBySlug(board).code} topical papers`,
    description: `Sample past-paper questions by topic for ${getBoardTerms(board).displayName} subjects.`,
  };
}

export default async function BoardTopicalPapersPage({ params }: PageProps<"/boards/[board]/topical-papers">) {
  const { board: boardParam } = await params;
  if (!isBoardSlug(boardParam)) notFound();
  const board = getBoardBySlug(boardParam);
  const terms = getBoardTerms(board.slug);
  const sections = getQualifications(board.slug)
    .map((qualification) => ({
      qualification,
      subjects: getSubjects(board.slug, qualification.slug).filter(hasTopicalPapers),
    }))
    .filter((section) => section.subjects.length > 0);

  return (
    <PageContainer>
      <PageIntro
        crumbs={boardCrumbs(board, [
          { label: "Study library", href: routes.boardResources(board.slug) },
          { label: "Topical papers" },
        ])}
        eyebrow={terms.displayName}
        title={`${board.code} topical papers`}
        description="Past-paper questions grouped by topic, for subjects that offer them. Choose a subject."
      />

      {sections.length > 0 ? (
        <BoardSubjectIndex
          sections={sections}
          href={(subject) => routes.topical(board.slug, subject.qualificationSlug, subject.slug)}
          meta={(subject) => describeSubject(subject) || null}
        />
      ) : (
        <div className="state">
          <p className="state__title">No topical papers for {board.code} in the sample</p>
        </div>
      )}

      <Link href={routes.boardResources(board.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{board.code} study library</span>
      </Link>

      <PrototypeNote>
        Prototype: subjects, topics and the questions placed in them are sample data. Which subjects get topical
        papers is not decided.
      </PrototypeNote>
    </PageContainer>
  );
}

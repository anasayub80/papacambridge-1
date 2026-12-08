import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { BoardSubjectIndex } from "@/components/library/board-subject-index";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import { describeSubject, getBoardTerms, getQualifications, getSubjects } from "@/data/curriculum";
import { hasRevisionNotes } from "@/data/topics";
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

export async function generateMetadata({ params }: PageProps<"/boards/[board]/revision-notes">): Promise<Metadata> {
  const { board } = await params;
  if (!isBoardSlug(board)) return {};
  return {
    title: `${getBoardBySlug(board).code} revision notes`,
    description: `Revision notes layout for ${getBoardTerms(board).displayName} subjects.`,
  };
}

export default async function BoardRevisionNotesPage({ params }: PageProps<"/boards/[board]/revision-notes">) {
  const { board: boardParam } = await params;
  if (!isBoardSlug(boardParam)) notFound();
  const board = getBoardBySlug(boardParam);
  const terms = getBoardTerms(board.slug);
  const sections = getQualifications(board.slug)
    .map((qualification) => ({
      qualification,
      subjects: getSubjects(board.slug, qualification.slug).filter(hasRevisionNotes),
    }))
    .filter((section) => section.subjects.length > 0);

  return (
    <PageContainer>
      <PageIntro
        crumbs={boardCrumbs(board, [
          { label: "Study library", href: routes.boardResources(board.slug) },
          { label: "Revision notes" },
        ])}
        eyebrow={terms.displayName}
        title={`${board.code} revision notes`}
        description={`Notes that follow each ${terms.syllabusTerm.toLowerCase()} topic by topic. Choose a subject.`}
      />

      {sections.length > 0 ? (
        <BoardSubjectIndex
          sections={sections}
          href={(subject) => routes.notes(board.slug, subject.qualificationSlug, subject.slug)}
          meta={(subject) => describeSubject(subject) || null}
        />
      ) : (
        <div className="state">
          <p className="state__title">No revision notes for {board.code} in the sample</p>
        </div>
      )}

      <Link href={routes.boardResources(board.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{board.code} study library</span>
      </Link>

      <PrototypeNote>
        Prototype: subjects and topics are sample data, and no notes have been written yet. Who writes them and
        whether they are free is not decided.
      </PrototypeNote>
    </PageContainer>
  );
}

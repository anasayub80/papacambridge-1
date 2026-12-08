import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { BoardSubjectIndex } from "@/components/library/board-subject-index";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import { describeSubject, getBoardTerms, getQualifications, getSubjects } from "@/data/curriculum";
import { hasSyllabusPage } from "@/data/topics";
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

function plural(term: string) {
  return term.endsWith("s") ? term : `${term}s`;
}

export async function generateMetadata({ params }: PageProps<"/boards/[board]/syllabuses">): Promise<Metadata> {
  const { board } = await params;
  if (!isBoardSlug(board)) return {};
  const term = plural(getBoardTerms(board).syllabusTerm);
  return {
    title: `${getBoardBySlug(board).code} ${term.toLowerCase()}`,
    description: `Sample ${term.toLowerCase()} outlines for ${getBoardTerms(board).displayName} subjects.`,
  };
}

export default async function BoardSyllabusesPage({ params }: PageProps<"/boards/[board]/syllabuses">) {
  const { board: boardParam } = await params;
  if (!isBoardSlug(boardParam)) notFound();
  const board = getBoardBySlug(boardParam);
  const terms = getBoardTerms(board.slug);
  const term = plural(terms.syllabusTerm);
  const sections = getQualifications(board.slug)
    .map((qualification) => ({
      qualification,
      subjects: getSubjects(board.slug, qualification.slug).filter(hasSyllabusPage),
    }))
    .filter((section) => section.subjects.length > 0);

  return (
    <PageContainer>
      <PageIntro
        crumbs={boardCrumbs(board, [{ label: "Study library", href: routes.boardResources(board.slug) }, { label: term }])}
        eyebrow={terms.displayName}
        title={`${board.code} ${term.toLowerCase()}`}
        description={`Each subject's ${terms.syllabusTerm.toLowerCase()}: its topics and how it is assessed. Choose a subject.`}
      />

      <BoardSubjectIndex
        sections={sections}
        href={(subject) => routes.syllabus(board.slug, subject.qualificationSlug, subject.slug)}
        meta={(subject) => describeSubject(subject) || null}
      />

      <Link href={routes.boardResources(board.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{board.code} study library</span>
      </Link>

      <PrototypeNote>
        Prototype: subjects, codes and topic outlines are sample data. The {terms.syllabusTerm.toLowerCase()}{" "}
        documents themselves are not part of this prototype.
      </PrototypeNote>
    </PageContainer>
  );
}

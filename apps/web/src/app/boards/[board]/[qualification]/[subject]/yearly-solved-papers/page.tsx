import { PageContainer, PageIntro } from "@/components/discovery/page-intro";
import { RelatedResources } from "@/components/discovery/related-resources";
import { SolvedPapersSeriesList } from "@/components/papers/solved/yearly-solved-list";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms, getQualification, getSubject } from "@/data/curriculum";
import { YEARLY_SOLVED_ID } from "@/data/solved-past-papers";
import { routes } from "@/lib/routes";
import { getSolvedPapersForSubject } from "@/lib/yearly-solved-papers/store";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import "./[item]/solved.css";

export const dynamic = "force-dynamic";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/yearly-solved-papers">;

function resolve(boardParam: string, qualificationParam: string, subjectParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  const papers = getSolvedPapersForSubject(boardParam, qualificationParam, subjectParam);
  if (papers.length === 0) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject, papers };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) return NOT_FOUND_METADATA;
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  return {
    title: `${found.subject.name}${code} Yearly Solved Past Papers · ${found.board.code} ${found.qualification.name}`,
    description: `Yearly solved past papers for ${found.board.code} ${found.qualification.name} ${found.subject.name}${code}, with original questions and worked solutions.`,
    alternates: { canonical: routes.yearlySolvedPapers(found.board.slug, found.qualification.slug, found.subject.slug) },
  };
}

export default async function SubjectYearlySolvedPapersPage({ params }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = resolve(b, q, s);
  if (!found) notFound();

  const { board, qualification, subject, papers } = found;
  const terms = getBoardTerms(board.slug);
  const code = subject.code && terms.codeTerm ? `${terms.codeTerm} ${subject.code}` : null;
  const listHref = routes.yearlySolvedPapers(board.slug, qualification.slug, subject.slug);

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Exam boards", href: routes.boards() },
          { label: board.code, href: routes.board(board.slug) },
          { label: qualification.name, href: routes.qualification(board.slug, qualification.slug) },
          { label: subject.name, href: routes.subject(board.slug, qualification.slug, subject.slug) },
          { label: "Yearly solved past papers" },
        ]}
        eyebrow={[`${board.code} ${qualification.name}`, code].filter(Boolean).join(" · ")}
        title={`${subject.name} yearly solved past papers`}
        description="Select a paper to read each question with its provided worked solution underneath."
      />

      <SolvedPapersSeriesList papers={papers} fromPath={listHref} />

      <RelatedResources found={{ ...found, terms }} current={YEARLY_SOLVED_ID} />

      <Link href={routes.subject(board.slug, qualification.slug, subject.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>
          {subject.name}
          {subject.code ? ` ${subject.code}` : ""} resources
        </span>
      </Link>
    </PageContainer>
  );
}

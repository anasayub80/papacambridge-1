import { FreeUseNote } from "@/components/access/free-access";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { RelatedResources } from "@/components/discovery/related-resources";
import { OwnedStrip } from "@/components/my-library/owned-strip";
import { PaperListing } from "@/components/papers/paper-listing";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms, getQualification, getSubject } from "@/data/curriculum";
import { freeAccessOffer } from "@/data/free-access-offers";
import { subjectKey } from "@/data/learner";
import { getPastPapers, pluralDocLabel } from "@/data/past-papers";
import { papersWithVideos } from "@/data/video/catalog";
import { routes } from "@/lib/routes";
import { getSolvedPapersForSubject } from "@/lib/yearly-solved-papers/store";
import { freeSubjectOf, resourceDescription } from "@/lib/subject-page";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

function resolve(boardParam: string, qualificationParam: string, subjectParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  const collection = getPastPapers(subject);
  if (!collection) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject, collection };
}


type Props = PageProps<"/boards/[board]/[qualification]/[subject]/past-papers">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) return NOT_FOUND_METADATA;
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  const years = found.collection.groups.map((group) => group.year);
  return {
    title: `${found.subject.name}${code} past papers · ${found.board.code} ${found.qualification.name}`,
    description: resourceDescription(
      `Question papers and mark schemes, ${Math.min(...years)}–${Math.max(...years)}, by year and series,`,
      found,
      "Sample papers in this prototype.",
    ),
    alternates: { canonical: routes.pastPapers(found.board.slug, found.qualification.slug, found.subject.slug) },
  };
}

/**
 * Rendered per request (like /search), so a shared or refreshed filtered URL arrives filtered.
 * The client island keeps the URL in step while the student filters, without navigations.
 */
export default async function PastPapersPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s } = await params;
  await searchParams;
  const found = resolve(b, q, s);
  if (!found) notFound();

  const { board, qualification, subject, collection } = found;
  const terms = getBoardTerms(board.slug);
  const code = subject.code && terms.codeTerm ? `${terms.codeTerm} ${subject.code}` : null;
  const years = collection.groups.map((group) => group.year);

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Exam boards", href: routes.boards() },
          { label: board.code, href: routes.board(board.slug) },
          { label: qualification.name, href: routes.qualification(board.slug, qualification.slug) },
          { label: subject.name, href: routes.subject(board.slug, qualification.slug, subject.slug) },
          { label: "Past papers" },
        ]}
        eyebrow={[`${board.code} ${qualification.name}`, code].filter(Boolean).join(" · ")}
        title={`${subject.name} past papers`}
        description={`${pluralDocLabel(collection.rules.docs.qp.label)} and ${pluralDocLabel(collection.rules.docs.ms.label).toLowerCase()}, ${Math.min(...years)}–${Math.max(...years)}. Open one to read, compare or annotate it.`}
      />

      <OwnedStrip board={board.slug} subjectKey={subjectKey(board.slug, qualification.slug, subject.slug)} />
      <FreeUseNote meter="past-papers" subject={freeSubjectOf(found)} offer={freeAccessOffer(board.slug, qualification.slug, subject.slug, "past-papers")} />

      <PaperListing
        board={board.slug}
        qualificationSlug={qualification.slug}
        qualificationName={qualification.name}
        subjectSlug={subject.slug}
        videoPapers={[...papersWithVideos(subjectKey(board.slug, qualification.slug, subject.slug))]}
        solvedPapers={getSolvedPapersForSubject(board.slug, qualification.slug, subject.slug).map((entry) => entry.paperSlug)}
      />

      <RelatedResources found={{ ...found, terms }} current="past-papers" />

      <Link href={routes.subject(board.slug, qualification.slug, subject.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>
          {subject.name}
          {subject.code ? ` ${subject.code}` : ""} resources
        </span>
      </Link>

      <PrototypeNote>
        Prototype: the years, series, papers and documents listed are synthetic samples, not real
        availability. Every document opens the same sample PDF for this type of subject.
      </PrototypeNote>
    </PageContainer>
  );
}

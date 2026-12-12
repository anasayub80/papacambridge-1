import { EmptyNote, PageHead } from "@/components/learner/parts";
import { PaperListing } from "@/components/papers/paper-listing";
import { isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import { subjectKey, subjectLabel } from "@/data/learner";
import { getPastPapers, pluralDocLabel } from "@/data/past-papers";
import { papersWithVideos } from "@/data/video/catalog";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = PageProps<"/learn/subjects/[board]/[qualification]/[subject]/papers">;

function resolve(board: string, qualificationParam: string, slug: string) {
  if (!isBoardSlug(board)) return null;
  const qualification = getQualification(board, qualificationParam);
  const subject = getSubject(board, qualificationParam, slug);
  return qualification && subject ? { board, qualification, subject } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  return { title: found ? `Past papers · ${subjectLabel(found.subject)}` : "Past papers" };
}

/**
 * One subject's past papers in the learner area (1B.11E, owner decision Q2-A): the same
 * listing as the public page (`PaperListing`), inside the shell, so the student keeps the
 * sidebar and the subject trail. Papers open in the same reader, whose Back control returns
 * here; "Solve online" returns here too. Rendered per request, like the public page, so a
 * filtered URL arrives filtered.
 */
export default async function LearnerSubjectPapersPage({ params, searchParams }: Props) {
  const { board, qualification: q, subject: slug } = await params;
  await searchParams;
  const found = resolve(board, q, slug);
  if (!found) notFound();
  const { qualification, subject } = found;
  const collection = getPastPapers(subject);
  const name = subjectLabel(subject);

  if (!collection) {
    return (
      <div className="lpage">
        <PageHead title={`${subject.name} past papers`} />
        <EmptyNote title={`No past papers for ${name} yet`}>
          <Link href={routes.learnSubject(found.board, qualification.slug, subject.slug)}>Back to {name}</Link>
        </EmptyNote>
      </div>
    );
  }

  const years = collection.groups.map((group) => group.year);
  const here = routes.learnSubjectPapers(found.board, qualification.slug, subject.slug);
  return (
    <div className="lpage lpapers">
      <PageHead
        title={`${subject.name} past papers`}
        lede={`${pluralDocLabel(collection.rules.docs.qp.label)} and ${pluralDocLabel(collection.rules.docs.ms.label).toLowerCase()}, ${Math.min(...years)}–${Math.max(...years)}. Open one to read, compare or annotate it.`}
      />
      <PaperListing
        board={found.board}
        qualificationSlug={qualification.slug}
        qualificationName={qualification.name}
        subjectSlug={subject.slug}
        videoPapers={[...papersWithVideos(subjectKey(found.board, qualification.slug, subject.slug))]}
        solveFrom={here}
      />
    </div>
  );
}

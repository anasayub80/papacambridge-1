import { ContentReviewLink } from "@/components/content-review/review-link";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { ResourceCategoryList, getSubjectCategories } from "@/components/discovery/resource-categories";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import {
  getBoardTerms,
  getQualification,
  getQualifications,
  getSubject,
  getSubjects,
} from "@/data/curriculum";
import { hasFlashcards } from "@/data/learning/flashcard-catalog";
import { hasMcqContent } from "@/data/mcq/registry";
import { routes } from "@/lib/routes";
import { ArrowLeft, ChevronRight, Layers, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return BOARD_SLUGS.flatMap((board) =>
    getQualifications(board).flatMap((qualification) =>
      getSubjects(board, qualification.slug).map((subject) => ({
        board,
        qualification: qualification.slug,
        subject: subject.slug,
      })),
    ),
  );
}

function resolve(boardParam: string, qualificationParam: string, subjectParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject };
}

export async function generateMetadata({
  params,
}: PageProps<"/boards/[board]/[qualification]/[subject]">): Promise<Metadata> {
  const { board, qualification, subject } = await params;
  const found = resolve(board, qualification, subject);
  if (!found) return NOT_FOUND_METADATA;
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  return {
    title: `${found.subject.name}${code} · ${found.board.code} ${found.qualification.name}`,
    description: `Past papers, yearly and topical solved past papers, topical past papers and study resources for ${found.board.code} ${found.qualification.name} ${found.subject.name}${code}.`,
    alternates: { canonical: routes.subject(found.board.slug, found.qualification.slug, found.subject.slug) },
  };
}

export default async function SubjectPage({
  params,
}: PageProps<"/boards/[board]/[qualification]/[subject]">) {
  const { board: b, qualification: q, subject: s } = await params;
  const found = resolve(b, q, s);
  if (!found) notFound();

  const { board, qualification, subject } = found;
  const terms = getBoardTerms(board.slug);
  const categories = getSubjectCategories(board.slug, subject, terms);
  const mcq = hasMcqContent(`${board.slug}/${qualification.slug}/${subject.slug}`);
  const flashcards = hasFlashcards(`${board.slug}/${qualification.slug}/${subject.slug}`);
  const facts = [
    subject.code && terms.codeTerm ? { label: terms.codeTerm, value: subject.code } : null,
    subject.aliasCodes?.length ? { label: "Also listed as", value: subject.aliasCodes.join(", ") } : null,
    subject.tiers ? { label: terms.tierTerm, value: subject.tiers } : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Exam boards", href: routes.boards() },
          { label: board.code, href: routes.board(board.slug) },
          { label: qualification.name, href: routes.qualification(board.slug, qualification.slug) },
          { label: subject.name },
        ]}
        eyebrow={`${board.code} ${qualification.name}`}
        title={subject.name}
      >
        {facts.length > 0 ? (
          <dl className="facts pg__facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </PageIntro>

      <section className="pg__block" aria-labelledby="resources-heading">
        <h2 id="resources-heading" className="pg-h2">
          Study resources
        </h2>
        <ResourceCategoryList entries={categories} />
      </section>

      {mcq || flashcards ? (
        <section className="pg__block" aria-labelledby="mcq-heading">
          <h2 id="mcq-heading" className="pg-h2">
            Practise online
          </h2>
          <ul className="rows">
            {mcq ? (
              <li>
                <Link href={routes.mcqSubject(board.slug, qualification.slug, subject.slug)} className="row-link">
                  <ListChecks className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  <span className="row-link__txt">
                    <span className="row-link__title">Multiple-choice practice</span>
                    <span className="row-link__sub">Solve multiple-choice papers online, by paper or by topic, and get marked. Free.</span>
                  </span>
                  <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ) : null}
            {/* Owner brief, 17 Dec 2026: the subject's flashcards in the learner area (sign-in first). */}
            {flashcards ? (
              <li>
                <Link href={routes.learnSubjectFlashcards(board.slug, qualification.slug, subject.slug)} className="row-link">
                  <Layers className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  <span className="row-link__txt">
                    <span className="row-link__title">Flashcards</span>
                    <span className="row-link__sub">Revise key concepts and test your knowledge, topic by topic, in your learner account.</span>
                  </span>
                  <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}

      {/* Local review mode only: renders nothing in a normal or public build. */}
      <ContentReviewLink board={board.slug} qualification={qualification.slug} subject={subject.slug} />

      <Link
        href={routes.qualification(board.slug, qualification.slug)}
        className="pg__back"
      >
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>
          All {board.code} {qualification.name} subjects
        </span>
      </Link>

      <PrototypeNote />
    </PageContainer>
  );
}

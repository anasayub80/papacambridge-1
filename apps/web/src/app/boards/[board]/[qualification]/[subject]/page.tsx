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
import { routes } from "@/lib/routes";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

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
  if (!found) return {};
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  return {
    title: `${found.subject.name}${code} · ${found.board.code} ${found.qualification.name}`,
    description: `Past papers, notes and study resources for ${found.board.code} ${found.qualification.name} ${found.subject.name}${code}.`,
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
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-[12px] font-medium text-muted">{fact.label}</dt>
                <dd className="pc-tabular mt-0.5 text-[16px] font-semibold text-text">{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </PageIntro>

      <section aria-labelledby="resources-heading">
        <h2 id="resources-heading" className="mb-3 text-[18px] sm:text-[20px] font-semibold tracking-[-0.01em] text-text">
          Study resources
        </h2>
        <ResourceCategoryList entries={categories} />
      </section>

      <Link
        href={routes.qualification(board.slug, qualification.slug)}
        className="mt-6 inline-flex min-h-11 items-center gap-2 text-[14px] font-medium text-text-secondary hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        <span className="underline underline-offset-4 decoration-border-strong">
          All {board.code} {qualification.name} subjects
        </span>
      </Link>

      <PrototypeNote />
    </PageContainer>
  );
}

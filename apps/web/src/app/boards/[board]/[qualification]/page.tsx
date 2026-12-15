import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { QualificationSwitcher } from "@/components/discovery/qualification-switcher";
import { SubjectDirectory, SubjectDirectoryFromUrl } from "@/components/discovery/subject-directory";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import { filterCourses, getCourseSummaries } from "@/data/course-list";
import { getBoardTerms, getQualification, getQualifications, getSubjects } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return BOARD_SLUGS.flatMap((board) =>
    getQualifications(board).map((qualification) => ({ board, qualification: qualification.slug })),
  );
}

function resolve(boardParam: string, qualificationParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  if (!qualification) return null;
  return { board: getBoardBySlug(boardParam), qualification };
}

export async function generateMetadata({
  params,
}: PageProps<"/boards/[board]/[qualification]">): Promise<Metadata> {
  const { board, qualification } = await params;
  const found = resolve(board, qualification);
  if (!found) return NOT_FOUND_METADATA;
  return {
    title: `${found.board.code} ${found.qualification.name} subjects`,
    description: `Find ${found.board.code} ${found.qualification.name} subjects by name or code.`,
  };
}

export default async function QualificationPage({
  params,
}: PageProps<"/boards/[board]/[qualification]">) {
  const { board: boardParam, qualification: qualificationParam } = await params;
  const found = resolve(boardParam, qualificationParam);
  if (!found) notFound();

  const { board, qualification } = found;
  const terms = getBoardTerms(board.slug);
  const subjects = getSubjects(board.slug, qualification.slug);
  const courseCount = filterCourses(getCourseSummaries(), { board: board.slug, qualification: qualification.slug }).length;
  const directoryProps = {
    board: board.slug,
    qualificationSlug: qualification.slug,
    qualificationName: qualification.name,
    codeTerm: terms.codeTerm,
    subjects,
  };

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Exam boards", href: routes.boards() },
          { label: board.code, href: routes.board(board.slug) },
          { label: qualification.name },
        ]}
        eyebrow={terms.displayName}
        title={`${qualification.name} subjects`}
        description={
          terms.codeTerm
            ? `Find a subject by name or ${terms.codeTerm.toLowerCase()}, then choose past papers, syllabuses and more.`
            : "Find a subject by name, then choose past papers, syllabuses and more."
        }
      >
        <QualificationSwitcher
          board={board.slug}
          boardCode={board.code}
          qualificationTerm={terms.qualificationTerm}
          current={qualification.slug}
        />
      </PageIntro>

      {/* The static page renders the full list; the URL's search and group apply on load. */}
      <Suspense fallback={<SubjectDirectory {...directoryProps} />}>
        <SubjectDirectoryFromUrl {...directoryProps} />
      </Suspense>

      {courseCount > 0 ? (
        <section className="pg__block" aria-labelledby="courses-heading">
          <h2 id="courses-heading" className="pg-h2">
            Video courses
          </h2>
          <p className="pg-sub">
            {courseCount === 1 ? "One sample course" : `${courseCount} sample courses`} for {board.code}{" "}
            {qualification.name}: past-paper solving and crash courses.
          </p>
          <p className="ph__meta">
            <Link href={routes.courses({ board: board.slug, qualification: qualification.slug })} className="link-arrow">
              {board.code} {qualification.name} courses
              <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </p>
        </section>
      ) : null}

      <PrototypeNote />
    </PageContainer>
  );
}

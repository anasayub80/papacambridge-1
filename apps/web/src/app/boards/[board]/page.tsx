import { CourseCard } from "@/components/courses/course-card";
import { LastViewedBadge } from "@/components/discovery/board-list";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import { filterCourses, getCourseSummaries } from "@/data/course-list";
import { getBoardTerms, getQualifications, getSubjects, searchExample } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return BOARD_SLUGS.map((board) => ({ board }));
}

export async function generateMetadata({ params }: PageProps<"/boards/[board]">): Promise<Metadata> {
  const { board } = await params;
  if (!isBoardSlug(board)) return NOT_FOUND_METADATA;
  const terms = getBoardTerms(board);
  return {
    title: terms.displayName,
    description: `Browse ${terms.displayName} ${terms.qualificationTerm.toLowerCase()}s and subjects.`,
  };
}

function plural(term: string): string {
  return term.endsWith("s") ? term : `${term}s`;
}

export default async function BoardHubPage({ params }: PageProps<"/boards/[board]">) {
  const { board: boardParam } = await params;
  if (!isBoardSlug(boardParam)) notFound();

  const board = getBoardBySlug(boardParam);
  const terms = getBoardTerms(board.slug);
  const qualifications = getQualifications(board.slug);
  const qualificationLabel = plural(terms.qualificationTerm);
  const allSubjects = qualifications.flatMap((q) => getSubjects(board.slug, q.slug));
  const example = searchExample(allSubjects);
  // The submit button shares the field, so keep the hint to an example that fits a 320px phone.
  const placeholder = `e.g. ${example}`;
  const courses = filterCourses(getCourseSummaries(), { board: board.slug });

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Exam boards", href: routes.boards() },
          { label: board.code },
        ]}
        eyebrow={board.region}
        title={terms.displayName}
        description={
          terms.codeTerm
            ? `Choose a ${terms.qualificationTerm.toLowerCase()} to see its subjects, or search by subject name or ${terms.codeTerm.toLowerCase()}.`
            : `Choose a ${terms.qualificationTerm.toLowerCase()} to see its subjects, or search by subject name.`
        }
      >
        <div className="pg__search">
          <Form action={routes.search()} role="search" className="pg__search-form">
            <input type="hidden" name="board" value={board.slug} />
            <label htmlFor="board-hub-search" className="pg__label">
              Search {board.code} subjects
            </label>
            <div className="field">
              <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <input
                id="board-hub-search"
                name="q"
                type="search"
                required
                placeholder={placeholder}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
              />
              <button type="submit" className="gx__submit">
                <Search className="gx__submit-ic" width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                <span>Search</span>
              </button>
            </div>
          </Form>
          <Link href={routes.boards()} className="pg__change">
            Change board
          </Link>
        </div>
      </PageIntro>

      <section className="pg__block" aria-labelledby="qualifications-heading">
        <h2 id="qualifications-heading" className="pg-h2">
          {qualificationLabel}
        </h2>
        <ul className="cards cards--3">
          {qualifications.map((qualification) => {
            const subjects = getSubjects(board.slug, qualification.slug);
            const preview = subjects.slice(0, 4).map((s) => s.name).join(", ");
            return (
              <li key={qualification.slug}>
                <Link href={routes.qualification(board.slug, qualification.slug)} className="card-link">
                  <span className="card-link__top">
                    <span className="card-link__title">{qualification.name}</span>
                    <LastViewedBadge board={board.slug} qualification={qualification.slug} />
                  </span>
                  <span className="card-link__name">{subjects.length === 1 ? "1 subject" : `${subjects.length} subjects`}</span>
                  <span className="card-link__meta">
                    <span className="min-w-0 truncate">
                      {preview}
                      {subjects.length > 4 ? ", …" : ""}
                    </span>
                    <ChevronRight className="card-link__go shrink-0" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="pg__block" aria-labelledby="library-heading">
        <h2 id="library-heading" className="pg-h2">
          Study library
        </h2>
        <p className="pg-sub">
          {terms.syllabusTerm.endsWith("s") ? terms.syllabusTerm : `${terms.syllabusTerm}s`}, topical papers, exam
          timetables and products for {board.code}.
        </p>
        <p className="ph__meta">
          <Link href={routes.boardResources(board.slug)} className="link-arrow">
            Open the {board.code} study library
            <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </p>
      </section>

      {courses.length > 0 ? (
        <section className="pg__block" aria-labelledby="courses-heading">
          <div className="ccat__head">
            <h2 id="courses-heading" className="pg-h2">
              Video courses
            </h2>
            <p className="pg-sub">Sample past-paper solving courses and crash courses for {board.code}.</p>
          </div>
          <ul className="cgrid">
            {courses.slice(0, 4).map((course) => (
              <CourseCard key={course.slug} course={course} />
            ))}
          </ul>
          <p className="ph__meta">
            <Link href={routes.courses({ board: board.slug })} className="link-arrow">
              {courses.length > 4 ? `All ${courses.length} ${board.code} courses` : `Browse ${board.code} courses`}
              <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </p>
        </section>
      ) : null}

      <PrototypeNote />
    </PageContainer>
  );
}

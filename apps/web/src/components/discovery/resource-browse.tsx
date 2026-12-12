import { LastViewedBadge } from "@/components/discovery/board-list";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { QualificationSwitcher } from "@/components/discovery/qualification-switcher";
import { SubjectDirectory, SubjectDirectoryFromUrl } from "@/components/discovery/subject-directory";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug, type BoardSlug } from "@/data/boards";
import { getBoardTerms, getQualification, getQualifications, getSubjects, type BoardTerms, type Subject } from "@/data/curriculum";
import { hasPastPapers } from "@/data/past-papers";
import { hasRevisionNotes, hasSyllabusPage, hasTopicalPapers } from "@/data/topics";
import { routes, type BrowseResource } from "@/lib/routes";
import { boardCrumbs } from "@/lib/subject-page";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

/*
 * A resource chosen before a subject (owner, 12 Dec 2026): the level first, then the subject, then
 * that subject's resource; never the subject page, which would ask what to study again. One flow for
 * past papers, topical papers, revision notes and syllabuses, so they never drift apart. Server only.
 */

/** "Syllabus" → "Syllabuses", "Specification" → "Specifications", "Programme" → "Programmes". */
export const pluralTerm = (term: string) => (term.endsWith("us") ? `${term}es` : term.endsWith("s") ? term : `${term}s`);

interface BrowseSpec {
  /** Title and trail name in the board's terms: "Past papers", "Specifications". */
  readonly name: (terms: BoardTerms) => string;
  readonly has: (subject: Subject) => boolean;
  readonly href: (board: BoardSlug, subject: Subject) => string;
  /** What it is, on the levels page. */
  readonly about: (terms: BoardTerms) => string;
  /** What a subject opens, on a level's page: "its question papers and mark schemes". */
  readonly opens: (terms: BoardTerms) => string;
  /** The prototype note, when the default one is not enough. */
  readonly note?: (terms: BoardTerms) => string;
}

const SPECS: Readonly<Record<BrowseResource, BrowseSpec>> = {
  "past-papers": {
    name: () => "Past papers",
    has: hasPastPapers,
    href: (board, subject) => routes.pastPapers(board, subject.qualificationSlug, subject.slug),
    about: () => "Question papers and mark schemes by year and exam series.",
    opens: () => "its question papers and mark schemes",
  },
  "topical-papers": {
    name: () => "Topical papers",
    has: hasTopicalPapers,
    href: (board, subject) => routes.topical(board, subject.qualificationSlug, subject.slug),
    about: () => "Past-paper questions grouped by topic.",
    opens: () => "its past-paper questions by topic",
    note: () =>
      "Prototype: subjects, topics and the questions placed in them are sample data. Which subjects get topical papers is not decided.",
  },
  "revision-notes": {
    name: () => "Revision notes",
    has: hasRevisionNotes,
    href: (board, subject) => routes.notes(board, subject.qualificationSlug, subject.slug),
    about: (terms) => `Notes that follow each ${terms.syllabusTerm.toLowerCase()} topic by topic.`,
    opens: () => "its revision notes",
    note: () =>
      "Prototype: subjects and topics are sample data, and no notes have been written yet. Who writes them and whether they are free is not decided.",
  },
  syllabuses: {
    name: (terms) => pluralTerm(terms.syllabusTerm),
    has: hasSyllabusPage,
    href: (board, subject) => routes.syllabus(board, subject.qualificationSlug, subject.slug),
    about: (terms) => `Each subject's ${terms.syllabusTerm.toLowerCase()}: its topics and how it is assessed.`,
    opens: (terms) => `its ${terms.syllabusTerm.toLowerCase()}`,
    note: (terms) =>
      `Prototype: subjects, codes and topic outlines are sample data. The ${terms.syllabusTerm.toLowerCase()} documents themselves are not part of this prototype.`,
  },
};

const levelSubjects = (resource: BrowseResource, board: BoardSlug, qualification: string) =>
  getSubjects(board, qualification).filter(SPECS[resource].has);

/** The board's levels that have at least one subject with the resource. */
const levelsWith = (resource: BrowseResource, board: BoardSlug) =>
  getQualifications(board)
    .map((qualification) => ({ qualification, subjects: levelSubjects(resource, board, qualification.slug) }))
    .filter((level) => level.subjects.length > 0);

// Next also passes `searchParams`; these static pages ignore it.
type BoardProps = { params: Promise<{ board: string }>; searchParams?: Promise<unknown> };
type LevelProps = { params: Promise<{ board: string; qualification: string }>; searchParams?: Promise<unknown> };

/** `/boards/{board}/{resource}`: the board's levels that have the resource, each opening its subjects. */
export function resourceLevelsRoute(resource: BrowseResource) {
  const spec = SPECS[resource];

  async function generateMetadata({ params }: BoardProps): Promise<Metadata> {
    const { board } = await params;
    if (!isBoardSlug(board)) return {};
    const terms = getBoardTerms(board);
    const name = spec.name(terms).toLowerCase();
    return {
      title: `${getBoardBySlug(board).code} ${name}`,
      description: `Sample ${name} for ${terms.displayName} subjects, by ${terms.qualificationTerm.toLowerCase()}.`,
    };
  }

  async function Page({ params }: BoardProps) {
    const { board: boardParam } = await params;
    if (!isBoardSlug(boardParam)) notFound();
    const board = getBoardBySlug(boardParam);
    const terms = getBoardTerms(board.slug);
    const name = spec.name(terms);
    const levels = levelsWith(resource, board.slug);

    return (
      <PageContainer>
        <PageIntro
          crumbs={boardCrumbs(board, [{ label: "Study library", href: routes.boardResources(board.slug) }, { label: name }])}
          eyebrow={terms.displayName}
          title={`${board.code} ${name.toLowerCase()}`}
          description={`${spec.about(terms)} Choose your ${terms.qualificationTerm.toLowerCase()}, then your subject.`}
        />

        {levels.length > 0 ? (
          <section className="pg__block" aria-labelledby="levels-heading">
            <h2 id="levels-heading" className="pg-h2">
              {pluralTerm(terms.qualificationTerm)}
            </h2>
            <ul className="cards cards--3">
              {levels.map(({ qualification, subjects }) => {
                const preview = subjects.slice(0, 4).map((subject) => subject.name).join(", ");
                return (
                  <li key={qualification.slug}>
                    <Link href={routes.qualificationResource(board.slug, qualification.slug, resource)} className="card-link">
                      <span className="card-link__top">
                        <span className="card-link__title">{qualification.name}</span>
                        <LastViewedBadge board={board.slug} qualification={qualification.slug} />
                      </span>
                      <span className="card-link__name">
                        {subjects.length === 1 ? "1 sample subject" : `${subjects.length} sample subjects`}
                      </span>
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
        ) : (
          <div className="state">
            <p className="state__title">
              No {name.toLowerCase()} for {board.code} in the sample
            </p>
          </div>
        )}

        <Link href={routes.boardResources(board.slug)} className="pg__back">
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          <span>{board.code} study library</span>
        </Link>

        <PrototypeNote>{spec.note?.(terms)}</PrototypeNote>
      </PageContainer>
    );
  }

  return { generateStaticParams: () => BOARD_SLUGS.map((board) => ({ board })), generateMetadata, Page };
}

/**
 * `/boards/{board}/{qualification}/{resource}`: the level's searchable subject list (as on the
 * qualification page), each subject opening its resource; the level switcher stays on the resource.
 * Every qualification has the page, so links and board switches never 404; one without the
 * resource says so.
 */
export function resourceSubjectsRoute(resource: BrowseResource) {
  const spec = SPECS[resource];

  function resolve(boardParam: string, qualificationParam: string) {
    if (!isBoardSlug(boardParam)) return null;
    const qualification = getQualification(boardParam, qualificationParam);
    if (!qualification) return null;
    return { board: getBoardBySlug(boardParam), qualification, subjects: levelSubjects(resource, boardParam, qualification.slug) };
  }

  const generateStaticParams = () =>
    BOARD_SLUGS.flatMap((board) => getQualifications(board).map((qualification) => ({ board, qualification: qualification.slug })));

  async function generateMetadata({ params }: LevelProps): Promise<Metadata> {
    const { board, qualification } = await params;
    const found = resolve(board, qualification);
    if (!found) return {};
    const name = spec.name(getBoardTerms(found.board.slug)).toLowerCase();
    return {
      title: `${found.board.code} ${found.qualification.name} ${name}`,
      description: `Sample ${name} for ${found.board.code} ${found.qualification.name} subjects.`,
    };
  }

  async function Page({ params }: LevelProps) {
    const { board: boardParam, qualification: qualificationParam } = await params;
    const found = resolve(boardParam, qualificationParam);
    if (!found) notFound();
    const { board, qualification, subjects } = found;
    const terms = getBoardTerms(board.slug);
    const name = spec.name(terms);
    const levelsHref = routes.boardResource(board.slug, resource);
    const directoryProps = {
      board: board.slug,
      qualificationSlug: qualification.slug,
      qualificationName: qualification.name,
      codeTerm: terms.codeTerm,
      subjects,
      subjectHrefs: Object.fromEntries(subjects.map((subject) => [subject.slug, spec.href(board.slug, subject)])),
    };

    return (
      <PageContainer>
        <PageIntro
          crumbs={boardCrumbs(board, [{ label: name, href: levelsHref }, { label: qualification.name }])}
          eyebrow={terms.displayName}
          title={`${qualification.name} ${name.toLowerCase()}`}
          description={
            terms.codeTerm
              ? `Find a subject by name or ${terms.codeTerm.toLowerCase()} to open ${spec.opens(terms)}.`
              : `Find a subject by name to open ${spec.opens(terms)}.`
          }
        >
          <QualificationSwitcher
            board={board.slug}
            boardCode={board.code}
            qualificationTerm={terms.qualificationTerm}
            current={qualification.slug}
            qualifications={levelsWith(resource, board.slug).map((level) => level.qualification)}
            href={(other) => routes.qualificationResource(board.slug, other.slug, resource)}
          />
        </PageIntro>

        {subjects.length > 0 ? (
          <>
            {/* The static page renders the full list; the URL's search and group apply on load. */}
            <Suspense fallback={<SubjectDirectory {...directoryProps} />}>
              <SubjectDirectoryFromUrl {...directoryProps} />
            </Suspense>
            <Link href={levelsHref} className="pg__back">
              <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span>
                All {board.code} {name.toLowerCase()}
              </span>
            </Link>
          </>
        ) : (
          <>
            <div className="state">
              <p className="state__title">
                No {board.code} {qualification.name} {name.toLowerCase()} in the sample
              </p>
            </div>
            <Link href={routes.qualification(board.slug, qualification.slug)} className="pg__back">
              <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span>
                All {board.code} {qualification.name} subjects
              </span>
            </Link>
          </>
        )}

        <PrototypeNote>{spec.note?.(terms)}</PrototypeNote>
      </PageContainer>
    );
  }

  return { generateStaticParams, generateMetadata, Page };
}

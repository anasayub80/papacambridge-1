import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { TimetableView, type TimetableRow } from "@/components/library/timetable-view";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms, getQualifications } from "@/data/curriculum";
import { getPaperRules } from "@/data/past-papers";
import { formatExamDate, getTimetable } from "@/data/timetables";
import { routes } from "@/lib/routes";
import { boardCrumbs } from "@/lib/subject-page";
import { ArrowLeft, CalendarDays, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

type Props = PageProps<"/boards/[board]/timetables">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board } = await params;
  if (!isBoardSlug(board)) return NOT_FOUND_METADATA;
  return {
    title: `${getBoardBySlug(board).code} exam timetables`,
    description: `Sample exam timetable layout for ${getBoardTerms(board).displayName}.`,
  };
}

/** Rendered per request, so a shared or refreshed filtered URL arrives filtered. */
export default async function TimetablesPage({ params, searchParams }: Props) {
  const { board: boardParam } = await params;
  await searchParams;
  if (!isBoardSlug(boardParam)) notFound();
  const board = getBoardBySlug(boardParam);
  const terms = getBoardTerms(board.slug);
  const timetable = getTimetable(board.slug);

  const rows: TimetableRow[] =
    timetable?.entries.map((entry) => ({
      id: entry.id,
      date: entry.date,
      dateLabel: formatExamDate(entry.date),
      time: entry.time,
      qualification: entry.qualification.slug,
      qualificationName: entry.qualification.name,
      subjectName: entry.subject.name,
      ...(entry.subject.code ? { subjectCode: entry.subject.code } : {}),
      papersHref: routes.pastPapers(board.slug, entry.qualification.slug, entry.subject.slug, { paper: entry.paper }),
      paperLabel: entry.paperLabel,
      ...(entry.tier ? { tier: entry.tier } : {}),
      ...(entry.zoneVariants ? { zoneVariants: entry.zoneVariants } : {}),
    })) ?? [];
  const qualifications = getQualifications(board.slug)
    .filter((q) => rows.some((row) => row.qualification === q.slug))
    .map((q) => ({ value: q.slug, label: q.name }));
  const zones = (timetable?.zones ?? []).map((zone) => ({ value: zone.id, label: zone.label }));

  return (
    <PageContainer>
      <PageIntro
        crumbs={boardCrumbs(board, [
          { label: "Study library", href: routes.boardResources(board.slug) },
          { label: "Exam timetables" },
        ])}
        eyebrow={terms.displayName}
        title={`${board.code} exam timetables`}
        description={
          timetable
            ? `Exam days and sessions for the ${timetable.seriesLabel} series, by ${terms.qualificationTerm.toLowerCase()} and subject.`
            : "Exam days and sessions, by qualification and subject."
        }
      />

      {timetable ? (
        <>
          <p className="note tt-warn">
            <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            <span>
              <span className="tag tag--amber">Sample timetable</span> These dates are made up for the prototype and
              belong to a series that has already passed. They are not {board.code}&rsquo;s exam dates. Durations are
              not shown.
            </span>
          </p>
          <TimetableView
            rows={rows}
            qualifications={qualifications}
            zones={zones}
            {...(getPaperRules(board.slug).variantTerm ? { variantTerm: getPaperRules(board.slug).variantTerm } : {})}
          />
        </>
      ) : (
        <div className="state">
          <CalendarDays width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
          <p className="state__title">No sample timetable for {board.code}</p>
          <p>The sample data has no past papers for {board.code}, so there is nothing to place on a timetable.</p>
        </div>
      )}

      <Link href={routes.boardResources(board.slug)} className="pg__back">
        <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{board.code} study library</span>
      </Link>

      <PrototypeNote>
        Prototype: where timetables come from, and whether PapaCambridge shows dates or links to {board.code}, is not
        decided.
      </PrototypeNote>
    </PageContainer>
  );
}

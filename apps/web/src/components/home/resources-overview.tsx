"use client";

import { useBoard } from "@/context/board-provider";
import { EDUCATIONAL_RESOURCES } from "@/data/synthetic-catalog";
import { routes } from "@/lib/routes";
import { BookOpen, Calendar, FileCheck2, FileText } from "lucide-react";
import Link from "next/link";

const RESOURCE_ICONS = {
  "past-papers": FileText,
  syllabuses: FileCheck2,
  notes: BookOpen,
  timetables: Calendar,
} as const;

/**
 * What PapaCambridge brings together for the selected board: three short pillars, then the
 * study library as icon tiles that open a short description on hover or focus.
 */
export function ResourcesOverviewSection() {
  const { board, boardSlug } = useBoard();
  const libraryHref = {
    "past-papers": routes.boardPastPapers(boardSlug),
    syllabuses: routes.boardSyllabuses(boardSlug),
    notes: routes.boardNotes(boardSlug),
    timetables: routes.timetables(boardSlug),
  } as const;

  return (
    <section className="included" id="resources" aria-labelledby="resources-heading">
      <div className="wrap">
        <h2 id="resources-heading" className="h-section reveal">
          Study resources for {board.code}, organised by subject.
        </h2>
        <div className="pillars">
          <div className="pillar reveal">
            <h3>Past papers by subject</h3>
            <p>
              Question papers and mark schemes, filtered by year, session and paper.{" "}
              <Link href={routes.boardPastPapers(boardSlug)}>Browse {board.code} past papers</Link>
            </p>
          </div>
          <div className="pillar reveal d1">
            <h3>Syllabus and revision</h3>
            <p>Syllabuses, revision notes and exam timetables for each subject, next to its papers.</p>
          </div>
          <div className="pillar reveal d2">
            <h3>Packs and courses</h3>
            <p>
              Predicted, solved and topical papers, and <Link href="#courses">video courses</Link> built around past
              papers.
            </p>
          </div>
        </div>

        <h3 className="includes__title reveal">The {board.code} study library includes:</h3>
        <ul className="includes reveal" aria-label={`${board.code} study library`}>
          {EDUCATIONAL_RESOURCES.map((item) => {
            const Icon = RESOURCE_ICONS[item.id];
            const cardId = `library-${item.id}`;
            return (
              <li key={item.id} className="app">
                <Link href={libraryHref[item.id]} className="app__btn" aria-describedby={cardId}>
                  <Icon className="app__icon" width={32} height={32} strokeWidth={1.7} aria-hidden="true" />
                  <span className="app__name">{item.title}</span>
                </Link>
                <div className="app__card" role="tooltip" id={cardId}>
                  <Icon width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
                  <b>{item.title}</b>
                  <p>{item.scope}</p>
                  <span aria-hidden="true">Open preview</span>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="includes__note reveal">
          Previews use sample data. Which boards, subjects and years are covered is not decided yet.
        </p>
      </div>
    </section>
  );
}

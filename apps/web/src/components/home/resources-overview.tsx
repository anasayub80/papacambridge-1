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
  const { selectedBoard } = useBoard();
  // Until a board is chosen every link opens the board list (choose the board, then the resource);
  // headings never name a board the student did not choose.
  const slug = selectedBoard?.slug ?? null;
  const code = selectedBoard?.code ?? null;
  const libraryHref = {
    "past-papers": slug ? routes.boardPastPapers(slug) : routes.boards(),
    syllabuses: slug ? routes.boardSyllabuses(slug) : routes.boards(),
    notes: slug ? routes.boardNotes(slug) : routes.boards(),
    timetables: slug ? routes.timetables(slug) : routes.boards(),
  } as const;

  return (
    <section className="included" id="resources" aria-labelledby="resources-heading">
      <div className="wrap">
        <h2 id="resources-heading" className="h-section reveal">
          {code ? <>Study resources for {code}, organised by subject.</> : <>Study resources for your exam board, organised by subject.</>}
        </h2>
        <div className="pillars">
          <div className="pillar reveal">
            <h3>Past papers by subject</h3>
            <p>
              Question papers and mark schemes, filtered by year, session and paper.{" "}
              <Link href={libraryHref["past-papers"]}>{code ? `Browse ${code} past papers` : "Browse past papers by exam board"}</Link>
            </p>
          </div>
          <div className="pillar reveal d1">
            <h3>Syllabus and revision</h3>
            <p>Syllabuses, revision notes and exam timetables for each subject, next to its papers.</p>
          </div>
          <div className="pillar reveal d2">
            <h3>Products and courses</h3>
            <p>
              Predicted, solved and topical papers, and <Link href="#courses">video courses</Link> built around past
              papers.
            </p>
          </div>
        </div>

        <h3 className="includes__title reveal">{code ? `The ${code} study library includes:` : "Each board’s study library includes:"}</h3>
        <ul className="includes reveal" aria-label={code ? `${code} study library` : "Study library"}>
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

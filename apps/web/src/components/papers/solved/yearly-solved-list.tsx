import { routes } from "@/lib/routes";
import { formatVariantLabel, solvedSeriesLabel, type SolvedPaperSubjectGroup, type SolvedPaperSummary } from "@/lib/yearly-solved-papers/model";
import { BookOpen, ChevronRight, PencilLine } from "lucide-react";
import Link from "next/link";

/*
 * Reusable server-safe listing components for actual Yearly Solved Past Papers.
 * Used on the subject's `/yearly-solved-papers` page, on Yearly Solved Past Papers product pages,
 * and on the Yearly Solved Past Papers catalogue view (`/products?type=yearly-solved-papers`).
 */

function paperMetaLine(paper: SolvedPaperSummary): string {
  const parts = [
    formatVariantLabel(paper.variant),
    `${paper.totalMarks} marks`,
    `${paper.partCount} ${paper.partCount === 1 ? "part" : "parts"}`,
    paper.visualCount > 0 ? `${paper.visualCount} ${paper.visualCount === 1 ? "diagram" : "diagrams"}` : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

function solveHrefFor(paper: SolvedPaperSummary, fromPath?: string): string {
  return routes.paperAnswer(paper.boardSlug, paper.qualificationSlug, paper.subjectSlug, paper.paperSlug, {
    from: fromPath ?? null,
  });
}

/** Grouped-by-series list of available Yearly Solved Past Papers for a single subject. */
export function SolvedPapersSeriesList({
  papers,
  fromPath,
}: {
  papers: readonly SolvedPaperSummary[];
  fromPath?: string;
}) {
  const groups = new Map<string, { label: string; items: SolvedPaperSummary[] }>();
  for (const paper of papers) {
    const key = `${paper.year}-${paper.sessionSlug}`;
    const entry = groups.get(key) ?? { label: solvedSeriesLabel(paper.session, paper.year), items: [] };
    entry.items.push(paper);
    groups.set(key, entry);
  }

  return (
    <div className="sp-series-list">
      {[...groups.entries()].map(([key, group]) => (
        <section key={key} className="pg__block sp-series" aria-labelledby={`sp-series-${key}`}>
          <h2 id={`sp-series-${key}`} className="pg-h2 pc-tabular">
            {group.label}
          </h2>
          <ul className="rows">
            {group.items.map((paper) => {
              const solvedHref = fromPath ? `${paper.href}?from=${encodeURIComponent(fromPath)}` : paper.href;
              const answerHref = solveHrefFor(paper, fromPath);
              return (
                <li key={paper.id} className="sp-row">
                  <div className="sp-row__main">
                    <BookOpen className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    <div className="row-link__txt">
                      <p className="row-link__title">
                        {paper.title}
                        {paper.syllabusCode ? ` (${paper.syllabusCode}/${paper.component})` : ""}
                        {paper.status === "review_needed" ? (
                          <span className="tag tag--amber sp-inline-tag">Source note</span>
                        ) : null}
                      </p>
                      <p className="row-link__sub">{paperMetaLine(paper)}</p>
                    </div>
                  </div>
                  <div className="sp-row__acts">
                    <Link href={solvedHref} className="btn btn--primary btn--sm">
                      <BookOpen width={15} height={15} strokeWidth={2} aria-hidden="true" />
                      <span>View solutions</span>
                    </Link>
                    <Link href={answerHref} className="btn btn--outline btn--sm">
                      <PencilLine width={15} height={15} strokeWidth={2} aria-hidden="true" />
                      <span>Solve online</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Compact section on a Yearly Solved Past Papers product page showing every available paper to open. */
export function ProductSolvedPapersSection({
  subjectName,
  papers,
  listHref,
  productHref,
}: {
  subjectName: string;
  papers: readonly SolvedPaperSummary[];
  listHref: string;
  productHref: string;
}) {
  if (papers.length === 0) return null;
  return (
    <section className="pg__block sp-pdp" aria-labelledby="sp-pdp-heading">
      <div className="sp-pdp__head">
        <div>
          <h2 id="sp-pdp-heading" className="pg-h2">
            Available solved papers
          </h2>
          <p className="sp-pdp__lede">
            Open any {subjectName} paper below to read the provided worked solutions or answer the questions online.
          </p>
        </div>
        <Link href={listHref} className="link-arrow">
          <span>View all {papers.length} papers</span>
          <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
      <ul className="rows">
        {papers.map((paper) => (
          <li key={paper.id} className="sp-row">
            <div className="sp-row__main">
              <BookOpen className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <div className="row-link__txt">
                <p className="row-link__title">
                  {solvedSeriesLabel(paper.session, paper.year)} · {paper.title} ({paper.syllabusCode}/{paper.component})
                  {paper.status === "review_needed" ? (
                    <span className="tag tag--amber sp-inline-tag">Source note</span>
                  ) : null}
                </p>
                <p className="row-link__sub">{paperMetaLine(paper)}</p>
              </div>
            </div>
            <div className="sp-row__acts">
              <Link href={`${paper.href}?from=${encodeURIComponent(productHref)}`} className="btn btn--primary btn--sm">
                <BookOpen width={15} height={15} strokeWidth={2} aria-hidden="true" />
                <span>View solutions</span>
              </Link>
              <Link href={solveHrefFor(paper, productHref)} className="btn btn--outline btn--sm">
                <PencilLine width={15} height={15} strokeWidth={2} aria-hidden="true" />
                <span>Solve online</span>
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Catalogue-level section shown on `/products?type=yearly-solved-papers` so reviewers and learners
 * can immediately jump into every integrated subject and its Yearly Solved Past Papers.
 */
export function CatalogSolvedPapersSection({
  subjects,
  fromPath,
}: {
  subjects: readonly SolvedPaperSubjectGroup[];
  fromPath: string;
}) {
  if (subjects.length === 0) return null;
  const totalPapers = subjects.reduce((sum, s) => sum + s.papers.length, 0);
  return (
    <section className="sp-cat" aria-labelledby="sp-cat-heading">
      <div className="sp-cat__head">
        <div>
          <h2 id="sp-cat-heading" className="sp-cat__title">
            Available Yearly Solved Past Papers
          </h2>
          <p className="sp-cat__lede">
            {totalPapers} solved {totalPapers === 1 ? "paper" : "papers"} across {subjects.length}{" "}
            {subjects.length === 1 ? "subject" : "subjects"} ready to view or solve online.
          </p>
        </div>
      </div>
      <ul className="sp-cat__grid">
        {subjects.map((group) => (
          <li key={`${group.boardSlug}-${group.qualificationSlug}-${group.subjectSlug}`} className="sp-cat__card">
            <div className="sp-cat__top">
              <p className="sp-cat__eyebrow">
                {group.boardCode} {group.qualificationName} · {group.syllabusCode}
              </p>
              <h3 className="sp-cat__name">
                <Link href={group.listHref}>{group.subjectName}</Link>
              </h3>
              <p className="sp-cat__meta">
                {group.papers.length} {group.papers.length === 1 ? "paper" : "papers"} ·{" "}
                {solvedSeriesLabel(group.papers[0]!.session, group.papers[0]!.year)}
              </p>
            </div>
            <ul className="sp-cat__papers" aria-label={`${group.subjectName} solved papers`}>
              {group.papers.map((paper) => (
                <li key={paper.id}>
                  <Link
                    href={`${paper.href}?from=${encodeURIComponent(fromPath)}`}
                    className="pill-link sp-cat__pill"
                  >
                    <span>{paper.title}</span>
                    <span className="sp-cat__pill-marks pc-tabular">{paper.totalMarks}m</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={group.listHref} className="link-arrow sp-cat__all">
              <span>View solutions &amp; solve online</span>
              <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

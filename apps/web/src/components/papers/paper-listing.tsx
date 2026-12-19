"use client";

import { STUDENT_PLAN } from "@/data/pricing";
import { requiredPlan } from "@/data/learner-access";
import type { BoardSlug } from "@/data/boards";
import {
  countActiveFilters,
  filterPastPapers,
  filtersToParams,
  getFacets,
  getPastPapersFor,
  paperDetail,
  paperHeading,
  parsePaperFilters,
  seriesDocScopeLabel,
  seriesDocWiderScope,
  seriesLabel,
  type DocKind,
  type PaperFilters,
  type PastPaper,
  type PastPaperCollection,
  type SeriesGroup,
} from "@/data/past-papers";
import { isSupportedPaper } from "@/data/mcq/registry";
import { hasInteractivePaper } from "@/data/papers/interactive/catalog";
import { rememberListing } from "@/lib/paper-return";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState, ErrorState, Skeleton } from "@papacambridge/ui";
import { BookOpen, CirclePlay, Columns2, ListChecks, PencilLine, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { ActLabel } from "./act-label";
import { RowOpen } from "./row-open";
import { FilterSelect } from "./filter-select";

/** Series rendered at first; "Show more" adds the same again. Keeps long lists light. */
export const SERIES_PER_PAGE = 4;

export interface PaperListingProps {
  board: BoardSlug;
  qualificationSlug: string;
  qualificationName: string;
  subjectSlug: string;
  /** Paper slugs with a solution video (1B.6): their rows add "Video solution · Pro". */
  videoPapers?: readonly string[];
  /** Paper slugs with an integrated Yearly Solved Past Paper (`subjects/` JSON). */
  solvedPapers?: readonly string[];
  /** Same-site page "Solve online" returns to (1B.11E: the learner-area listing). */
  solveFrom?: string;
}

const NO_VIDEOS: readonly string[] = [];
const NO_SOLVED: readonly string[] = [];

function clean(filters: PaperFilters): PaperFilters {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined && value !== ""),
  ) as PaperFilters;
}

export function PaperListing({ board, qualificationSlug, qualificationName, subjectSlug, videoPapers = NO_VIDEOS, solvedPapers = NO_SOLVED, solveFrom }: PaperListingProps) {
  const collection = useMemo(
    () => getPastPapersFor(board, qualificationSlug, subjectSlug),
    [board, qualificationSlug, subjectSlug],
  );
  if (!collection) return null;
  return (
    <ListingBody
      collection={collection}
      board={board}
      qualificationSlug={qualificationSlug}
      qualificationName={qualificationName}
      videoPapers={videoPapers}
      solvedPapers={solvedPapers}
      solveFrom={solveFrom}
    />
  );
}

function ListingBody({
  collection,
  board,
  qualificationSlug,
  qualificationName,
  videoPapers,
  solvedPapers,
  solveFrom,
}: {
  collection: PastPaperCollection;
  board: BoardSlug;
  qualificationSlug: string;
  qualificationName: string;
  videoPapers: readonly string[];
  solvedPapers: readonly string[];
  solveFrom?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const inputId = useId();
  const moreId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const subject = collection.subject;
  const facets = useMemo(() => getFacets(collection), [collection]);

  // The URL is the source of truth on mount, so refresh, back and shared links restore filters.
  const [filters, setFilters] = useState<PaperFilters>(() => parsePaperFilters(params, facets));
  const [moreOpen, setMoreOpen] = useState(() => Boolean(filters.variant || filters.doc));
  const [limit, setLimit] = useState(SERIES_PER_PAGE);
  const [previewState, setPreviewState] = useState<"ready" | "loading" | "error">("ready");

  const groups = useMemo(() => filterPastPapers(collection, filters), [collection, filters]);
  const paperCount = groups.reduce((sum, group) => sum + group.papers.length, 0);
  const shown = groups.slice(0, limit);
  const active = countActiveFilters(filters);
  const hiddenActive = (filters.variant ? 1 : 0) + (filters.doc ? 1 : 0);
  const hasMore = facets.variants.length > 0 || facets.docs.length > 0;

  const update = (patch: Partial<PaperFilters>, delay = 0) => {
    const next = clean({ ...filters, ...patch });
    setFilters(next);
    setLimit(SERIES_PER_PAGE);
    replaceSearchParams(filtersToParams(next), delay);
  };
  const clearAll = () => {
    setFilters({});
    setLimit(SERIES_PER_PAGE);
    replaceSearchParams(filtersToParams({}), 0);
  };

  const paperHref = (paper: PastPaper, doc?: DocKind, split = false) =>
    routes.paper(board, qualificationSlug, subject.slug, paper.slug, {
      ...(doc && doc !== "qp" ? { doc } : {}),
      ...(split ? { view: "split" as const } : {}),
    });
  // Opens the reader with its solution panel (the student's own request, so it may open).
  const videoHref = (paper: PastPaper) =>
    videoPapers.includes(paper.slug) ? routes.paper(board, qualificationSlug, subject.slug, paper.slug, { watch: "1" }) : null;
  // Opens the integrated Yearly Solved Past Paper when actual JSON content exists for this paper.
  const solvedHref = (paper: PastPaper) =>
    solvedPapers.includes(paper.slug)
      ? routes.yearlySolvedPaper(board, qualificationSlug, subject.slug, paper.slug, { from: solveFrom ?? null })
      : null;

  // Enter opens the paper when the search names exactly one (e.g. a pasted identifier).
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = filters.q?.trim();
    if (!q) return;
    const papers = groups.flatMap((group) => group.papers);
    const exact = papers.find((paper) => paper.identifier?.toLowerCase() === q.toLowerCase());
    const target = exact ?? (papers.length === 1 ? papers[0] : undefined);
    if (target) {
      rememberListing(window.location.href);
      router.push(paperHref(target));
    }
  };

  // Any paper link remembers this filtered listing for the reader's Back control.
  const onListClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("a")) rememberListing(window.location.href);
  };

  const codeTerm = subject.code ? "identifier" : "paper";
  const status =
    previewState === "ready"
      ? paperCount === 0
        ? ""
        : `${paperCount} ${paperCount === 1 ? "paper" : "papers"} in ${groups.length} series`
      : "";

  return (
    <section aria-label={`${subject.name} past papers`} className="pp">
      <div className="pp__tools">
        <form role="search" onSubmit={handleSubmit} className="pg__search-form pp__search">
          <label htmlFor={inputId} className="pg__label">
            Find a paper
          </label>
          <div className="field">
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={filters.q ?? ""}
              onChange={(event) => update({ q: event.target.value }, 250)}
              placeholder={
                subject.code ? `e.g. ${collection.papers[0]?.identifier ?? subject.code} or “paper 2”` : "e.g. unit 1 or 2024"
              }
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              aria-describedby={`${inputId}-hint`}
            />
            {filters.q ? (
              <button
                type="button"
                className="gx__clear"
                onClick={() => {
                  update({ q: undefined });
                  inputRef.current?.focus();
                }}
                aria-label="Clear paper search"
              >
                <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <p id={`${inputId}-hint`} className="sr-only">
            Type a paper {codeTerm}, number, year or series. Press Enter to open a single match.
          </p>
        </form>

        <div className="pp__filters" role="group" aria-label="Filter papers">
          {facets.years.length > 0 ? (
            <FilterSelect
              label="Year"
              allLabel="All years"
              value={filters.year}
              options={facets.years}
              onChange={(year) => update({ year })}
            />
          ) : null}
          {facets.sessions.length > 0 ? (
            <FilterSelect
              label={collection.rules.sessionTerm}
              allLabel={`All ${collection.rules.sessionTerm.toLowerCase()}`}
              value={filters.session}
              options={facets.sessions}
              onChange={(session) => update({ session })}
            />
          ) : null}
          {facets.papers.length > 0 ? (
            <FilterSelect
              label={collection.componentTerm}
              allLabel="All"
              value={filters.paper}
              options={facets.papers}
              onChange={(paper) => update({ paper })}
            />
          ) : null}
          {facets.tiers.length > 0 ? (
            <FilterSelect
              label="Tier"
              allLabel="All tiers"
              value={filters.tier}
              options={facets.tiers}
              onChange={(tier) => update({ tier })}
            />
          ) : null}
          {hasMore ? (
            <button
              type="button"
              className="pill-link pp__more"
              aria-expanded={moreOpen}
              aria-controls={moreId}
              onClick={() => setMoreOpen((open) => !open)}
            >
              <SlidersHorizontal width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>More filters</span>
              {hiddenActive > 0 ? <span className="count">{hiddenActive}</span> : null}
            </button>
          ) : null}
          {active > 0 ? (
            <button type="button" className="pp__clear" onClick={clearAll}>
              Clear filters
            </button>
          ) : null}
        </div>

        {hasMore ? (
          <div id={moreId} className="pp__filters pp__filters--more" hidden={!moreOpen}>
            {facets.variants.length > 0 ? (
              <FilterSelect
                label={collection.rules.variantTerm ?? "Variant"}
                allLabel="All"
                value={filters.variant}
                options={facets.variants}
                onChange={(variant) => update({ variant })}
              />
            ) : null}
            {facets.docs.length > 0 ? (
              <FilterSelect
                label="Documents"
                allLabel="Any"
                value={filters.doc}
                options={facets.docs}
                onChange={(doc) => update({ doc })}
              />
            ) : null}
          </div>
        ) : null}
      </div>

      <p aria-live="polite" className="srch__status pc-tabular pp__status">
        {status}
      </p>

      {previewState === "loading" ? (
        <div role="status" aria-label="Loading papers" className="pp__groups">
          {[0, 1].map((group) => (
            <div key={group} className="pp-group">
              <Skeleton className="h-6 w-40" />
              <ul className="pp-rows">
                {[0, 1, 2, 3].map((row) => (
                  <li key={row} className="pp-row">
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/3" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                    <Skeleton className="h-9 w-48 rounded-full" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : previewState === "error" ? (
        <ErrorState
          title="Papers couldn't load"
          description="Check your connection and try again. Your filters are kept."
          onRetry={() => setPreviewState("ready")}
        />
      ) : groups.length === 0 ? (
        <EmptyState
          title={filters.q ? `No papers match “${filters.q.trim()}”` : "No papers match these filters"}
          description="Try another year or series, or clear the filters to see every sample paper."
          action={
            <>
              <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
                Clear filters
              </button>
              {filters.q ? (
                <Link href={routes.search(filters.q)} className="btn btn--neutral btn--sm">
                  Search all boards
                </Link>
              ) : null}
            </>
          }
        />
      ) : (
        <div className="pp__groups" onClick={onListClick}>
          {shown.map((group) => (
            <SeriesSection
              key={group.key}
              group={group}
              collection={collection}
              qualificationName={qualificationName}
              seriesHref={(slug) => routes.paper(board, qualificationSlug, subject.slug, slug)}
              paperHref={paperHref}
              videoHref={videoHref}
              solvedHref={solvedHref}
              solveFrom={solveFrom}
            />
          ))}
          {groups.length > shown.length ? (
            <div className="pp__more-row">
              <button
                type="button"
                className="btn btn--neutral btn--md"
                onClick={() => setLimit((current) => current + SERIES_PER_PAGE)}
              >
                Show {Math.min(SERIES_PER_PAGE, groups.length - shown.length)} more series
                <span className="sr-only">
                  {" "}
                  ({groups.length - shown.length} not shown)
                </span>
              </button>
            </div>
          ) : null}
        </div>
      )}

      {process.env.PC_FIXTURES === "1" ? (
        <p className="dir__qa">
          <span>Preview states:</span>
          <button
            type="button"
            onClick={() => {
              setPreviewState("loading");
              window.setTimeout(() => setPreviewState("ready"), 900);
            }}
          >
            Loading
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => setPreviewState((s) => (s === "error" ? "ready" : "error"))}>
            {previewState === "error" ? "Restore" : "Error"}
          </button>
        </p>
      ) : null}
    </section>
  );
}

function SeriesSection({
  group,
  collection,
  qualificationName,
  seriesHref,
  paperHref,
  videoHref,
  solvedHref,
  solveFrom,
}: {
  solveFrom?: string;
  group: SeriesGroup;
  collection: PastPaperCollection;
  qualificationName: string;
  seriesHref: (slug: string) => string;
  paperHref: (paper: PastPaper, doc?: DocKind, split?: boolean) => string;
  videoHref: (paper: PastPaper) => string | null;
  solvedHref: (paper: PastPaper) => string | null;
}) {
  const headingId = useId();
  const docs = group.docs.filter((doc) => doc.available);
  return (
    <section className="pp-group" aria-labelledby={headingId}>
      <div className="pp-group__head">
        <h2 id={headingId} className="pp-group__title pc-tabular">
          {seriesLabel(group)}
        </h2>
        {docs.length > 0 ? (
          <ul className="pp-group__docs" aria-label={`${seriesLabel(group)} documents`}>
            {docs.map((doc) => {
              // One line per document: the scope shows only when it is wider than this subject.
              const wider = seriesDocWiderScope(doc, qualificationName);
              return (
                <li key={doc.slug}>
                  <Link href={seriesHref(doc.slug)} className="pp-sdoc">
                    <span className="pp-sdoc__name">{collection.rules.docs[doc.kind].label}</span>
                    {wider ? (
                      <span className="pp-sdoc__scope">
                        <span className="sr-only">, </span>
                        {wider}
                      </span>
                    ) : (
                      <span className="sr-only">, {seriesDocScopeLabel(collection, doc, qualificationName)}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <ul className="pp-rows">
        {group.papers.map((paper) => (
          <PaperRow key={paper.slug} paper={paper} collection={collection} paperHref={paperHref} videoHref={videoHref(paper)} solvedHref={solvedHref(paper)} solveFrom={solveFrom} />
        ))}
      </ul>
    </section>
  );
}

function PaperRow({
  paper,
  collection,
  paperHref,
  videoHref,
  solvedHref,
  solveFrom,
}: {
  solveFrom?: string;
  paper: PastPaper;
  collection: PastPaperCollection;
  paperHref: (paper: PastPaper, doc?: DocKind, split?: boolean) => string;
  videoHref: string | null;
  solvedHref: string | null;
}) {
  const titleId = useId();
  const detail = paperDetail(paper);
  const rules = collection.rules;
  const ms = paper.docs.find((doc) => doc.kind === "ms");
  const extras = paper.docs.filter((doc) => (doc.kind === "in" || doc.kind === "er") && doc.available);
  // Prepared multiple-choice papers can also be solved online (free, Phase 1B.3).
  const subject = collection.subject;
  const key = `${subject.boardSlug}/${subject.qualificationSlug}/${subject.slug}`;
  const solveHref =
    /multiple choice/i.test(paper.title ?? "") && isSupportedPaper(key, { paper: paper.paper, year: paper.year, variant: paper.variant ?? null })
      ? routes.mcqPaper(subject.boardSlug, subject.qualificationSlug, subject.slug, paper.slug, { from: solveFrom ?? null })
      : null;
  // Retyped written papers or integrated `subjects/` papers can be answered online (Solve Online).
  const answerHref =
    hasInteractivePaper(key, paper.slug) || Boolean(solvedHref)
      ? routes.paperAnswer(subject.boardSlug, subject.qualificationSlug, subject.slug, paper.slug, { from: solveFrom ?? null })
      : null;

  return (
    <li className="pp-row">
      <RowOpen href={paperHref(paper)} />
      <div className="pp-row__main">
        <p id={titleId} className="pp-row__title">
          {paperHeading(collection, paper)}
          {paper.identifier ? <span className="sr-only">{`, ${paper.identifier}`}</span> : null}
        </p>
        {detail || paper.identifier ? (
          <p className="pp-row__meta">
            {detail ? <span>{detail}</span> : null}
            {paper.identifier ? (
              <span className="pp-row__id pc-tabular" aria-hidden="true">
                {paper.identifier}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="pp-row__acts" role="group" aria-labelledby={titleId}>
        <Link href={paperHref(paper)} className="pp-act pp-act--qp">
          <ActLabel short={rules.docs.qp.short} long={rules.docs.qp.label} />
        </Link>
        {ms?.available ? (
          <Link href={paperHref(paper, "ms")} className="pp-act">
            <ActLabel short={rules.docs.ms.short} long={rules.docs.ms.label} />
          </Link>
        ) : (
          <span className="pp-act is-off" aria-disabled="true" title="Not in the sample set">
            <ActLabel short={rules.docs.ms.short} long={rules.docs.ms.label} />
            <span className="sr-only"> not available</span>
          </span>
        )}
        {ms?.available ? (
          <Link href={paperHref(paper, undefined, true)} className="pp-act pp-act--split">
            <Columns2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
            <span>Split</span>
            <span className="pp-act__long-only"> view</span>
          </Link>
        ) : null}
        {extras.map((doc) => (
          <Link key={doc.kind} href={paperHref(paper, doc.kind)} className="pp-act pp-act--extra">
            <ActLabel short={rules.docs[doc.kind].short} long={rules.docs[doc.kind].label} />
          </Link>
        ))}
        {solveHref ? (
          <Link href={solveHref} className="pp-act pp-act--solve">
            <ListChecks width={16} height={16} strokeWidth={2} aria-hidden="true" />
            <span>Solve</span>
            <span className="pp-act__long-only"> online</span>
          </Link>
        ) : null}
        {answerHref ? (
          <Link href={answerHref} className="pp-act pp-act--solve">
            <PencilLine width={16} height={16} strokeWidth={2} aria-hidden="true" />
            <span>Answer</span>
            <span className="pp-act__long-only"> this paper</span>
          </Link>
        ) : null}
        {solvedHref ? (
          <Link href={solvedHref} className="pp-act pp-act--solve">
            <BookOpen width={16} height={16} strokeWidth={2} aria-hidden="true" />
            <span>Solved</span>
            <span className="pp-act__long-only"> paper</span>
          </Link>
        ) : null}
        {videoHref ? (
          <Link href={videoHref} className="pp-act pp-act--video">
            <CirclePlay width={16} height={16} strokeWidth={2} aria-hidden="true" />
            <span>Video</span>
            <span className="pp-act__long-only"> solution</span>
            <span className="pp-act__pro">
              <span className="sr-only">, </span>
              {requiredPlan("solving-videos")?.name ?? STUDENT_PLAN}
            </span>
          </Link>
        ) : null}
      </div>
    </li>
  );
}

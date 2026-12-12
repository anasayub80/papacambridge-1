"use client";

import { ActLabel } from "@/components/papers/act-label";
import { RowOpen } from "@/components/papers/row-open";
import { FilterSelect } from "@/components/papers/filter-select";
import type { BoardSlug } from "@/data/boards";
import {
  getPastPapersFor,
  paperHeading,
  seriesLabel,
  type DocKind,
  type FacetOption,
  type PastPaper,
  type PastPaperCollection,
} from "@/data/past-papers";
import { getTopicalQuestions, getTopic, type TopicalQuestion } from "@/data/topics";
import { rememberListing } from "@/lib/paper-return";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState } from "@papacambridge/ui";
import { Columns2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useState, type MouseEvent } from "react";

/** Series shown at first; "Show more" adds the same again. */
export const TOPIC_SERIES_PER_PAGE = 4;

interface TopicFilters {
  sub?: string;
  year?: number;
  paper?: string;
}

interface SeriesQuestions {
  key: string;
  label: string;
  questions: TopicalQuestion[];
}

export interface TopicQuestionsProps {
  board: BoardSlug;
  qualificationSlug: string;
  subjectSlug: string;
  topicSlug: string;
}

export function TopicQuestions(props: TopicQuestionsProps) {
  const { board, qualificationSlug, subjectSlug } = props;
  const collection = useMemo(
    () => getPastPapersFor(board, qualificationSlug, subjectSlug),
    [board, qualificationSlug, subjectSlug],
  );
  if (!collection) return null;
  return <TopicQuestionsBody {...props} collection={collection} />;
}

function TopicQuestionsBody({
  board,
  qualificationSlug,
  topicSlug,
  collection,
}: TopicQuestionsProps & { collection: PastPaperCollection }) {
  const params = useSearchParams();
  const subject = collection.subject;
  const topic = getTopic(subject, topicSlug);
  const all = useMemo(
    () => getTopicalQuestions(collection).filter((question) => question.topic === topicSlug),
    [collection, topicSlug],
  );

  const facets = useMemo(() => {
    const years = [...new Set(all.map((q) => q.paper.year))].sort((a, b) => b - a);
    const papers = [...new Set(all.map((q) => q.paper.paper))].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true }),
    );
    const subs = (topic?.subtopics ?? []).filter((name) => all.some((q) => q.subtopic === name));
    return {
      subs: subs.map((name): FacetOption => ({ value: name, label: name })),
      years: years.map((year): FacetOption<number> => ({ value: year, label: String(year) })),
      papers: papers.map((p): FacetOption => ({ value: p, label: `${collection.componentTerm} ${p}` })),
    };
  }, [all, topic, collection.componentTerm]);

  // The URL is the source of truth on mount: refresh, Back and shared links keep the filters.
  const [filters, setFilters] = useState<TopicFilters>(() => {
    const sub = params.get("sub") ?? undefined;
    const year = Number(params.get("year"));
    const paper = params.get("paper") ?? undefined;
    return {
      ...(sub && facets.subs.some((o) => o.value === sub) ? { sub } : {}),
      ...(facets.years.some((o) => o.value === year) ? { year } : {}),
      ...(paper && facets.papers.some((o) => o.value === paper) ? { paper } : {}),
    };
  });
  const [limit, setLimit] = useState(TOPIC_SERIES_PER_PAGE);

  const update = (patch: TopicFilters) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setLimit(TOPIC_SERIES_PER_PAGE);
    replaceSearchParams(
      { sub: next.sub ?? null, year: next.year ? String(next.year) : null, paper: next.paper ?? null },
      0,
    );
  };
  const clearAll = () => update({ sub: undefined, year: undefined, paper: undefined });
  const active = [filters.sub, filters.year, filters.paper].filter((v) => v !== undefined).length;

  const groups = useMemo(() => {
    const matching = all.filter(
      (q) =>
        (!filters.sub || q.subtopic === filters.sub) &&
        (!filters.year || q.paper.year === filters.year) &&
        (!filters.paper || q.paper.paper === filters.paper),
    );
    const bySeries = new Map<string, SeriesQuestions>();
    for (const group of collection.groups) {
      bySeries.set(group.key, { key: group.key, label: seriesLabel(group), questions: [] });
    }
    for (const question of matching) {
      const group = collection.groups.find((g) => g.papers.includes(question.paper));
      if (group) bySeries.get(group.key)?.questions.push(question);
    }
    return [...bySeries.values()].filter((group) => group.questions.length > 0);
  }, [all, filters, collection]);

  const count = groups.reduce((sum, group) => sum + group.questions.length, 0);
  const shown = groups.slice(0, limit);

  const paperHref = (paper: PastPaper, doc?: DocKind, split = false) =>
    routes.paper(board, qualificationSlug, subject.slug, paper.slug, {
      ...(doc && doc !== "qp" ? { doc } : {}),
      ...(split ? { view: "split" as const } : {}),
    });
  // Paper links remember this filtered topic page, so the reader's Back returns here.
  const onListClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("a")) rememberListing(window.location.href);
  };

  return (
    <section aria-label={`${topic?.name ?? "Topic"} questions`} className="pp">
      <div className="pp__tools">
        <div className="pp__filters" role="group" aria-label="Filter questions">
          {facets.subs.length > 1 ? (
            <FilterSelect
              label="Subtopic"
              allLabel="All"
              value={filters.sub}
              options={facets.subs}
              onChange={(sub) => update({ sub })}
            />
          ) : null}
          {facets.years.length > 1 ? (
            <FilterSelect
              label="Year"
              allLabel="All years"
              value={filters.year}
              options={facets.years}
              onChange={(year) => update({ year })}
            />
          ) : null}
          {facets.papers.length > 1 ? (
            <FilterSelect
              label={collection.componentTerm}
              allLabel="All"
              value={filters.paper}
              options={facets.papers}
              onChange={(paper) => update({ paper })}
            />
          ) : null}
          {active > 0 ? (
            <button type="button" className="pp__clear" onClick={clearAll}>
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      <p aria-live="polite" className="srch__status pc-tabular pp__status">
        {count > 0 ? `${count} sample ${count === 1 ? "question" : "questions"} in ${groups.length} series` : ""}
      </p>

      {groups.length === 0 ? (
        <EmptyState
          title="No questions match these filters"
          description="Try another subtopic or year, or clear the filters."
          action={
            <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="pp__groups" onClick={onListClick}>
          {shown.map((group) => (
            <QuestionSeries key={group.key} group={group} collection={collection} paperHref={paperHref} />
          ))}
          {groups.length > shown.length ? (
            <div className="pp__more-row">
              <button
                type="button"
                className="btn btn--neutral btn--md"
                onClick={() => setLimit((current) => current + TOPIC_SERIES_PER_PAGE)}
              >
                Show {Math.min(TOPIC_SERIES_PER_PAGE, groups.length - shown.length)} more series
                <span className="sr-only"> ({groups.length - shown.length} not shown)</span>
              </button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

function QuestionSeries({
  group,
  collection,
  paperHref,
}: {
  group: SeriesQuestions;
  collection: PastPaperCollection;
  paperHref: (paper: PastPaper, doc?: DocKind, split?: boolean) => string;
}) {
  const headingId = useId();
  return (
    <section className="pp-group" aria-labelledby={headingId}>
      <div className="pp-group__head">
        <h2 id={headingId} className="pp-group__title pc-tabular">
          {group.label}
        </h2>
      </div>
      <ul className="pp-rows">
        {group.questions.map((question) => (
          <QuestionRow
            key={`${question.paper.slug}-${question.number}`}
            question={question}
            collection={collection}
            paperHref={paperHref}
          />
        ))}
      </ul>
    </section>
  );
}

function QuestionRow({
  question,
  collection,
  paperHref,
}: {
  question: TopicalQuestion;
  collection: PastPaperCollection;
  paperHref: (paper: PastPaper, doc?: DocKind, split?: boolean) => string;
}) {
  const titleId = useId();
  const { paper } = question;
  const rules = collection.rules;
  const ms = paper.docs.find((doc) => doc.kind === "ms");
  const heading = paperHeading(collection, paper);
  return (
    <li className="pp-row">
      <RowOpen href={paperHref(paper)} />
      <div className="pp-row__main">
        <p id={titleId} className="pp-row__title">
          Question {question.number}
          <span className="sr-only">{`, ${heading}`}</span>
        </p>
        <p className="pp-row__meta">
          <span aria-hidden="true">{heading}</span>
          {paper.tier ? <span>{paper.tier}</span> : null}
          {paper.identifier ? (
            <span className="pp-row__id pc-tabular" aria-hidden="true">
              {paper.identifier}
            </span>
          ) : null}
          <span>{question.subtopic}</span>
        </p>
      </div>
      <div className="pp-row__acts" role="group" aria-labelledby={titleId}>
        <Link href={paperHref(paper)} className="pp-act pp-act--qp">
          <ActLabel short={rules.docs.qp.short} long={rules.docs.qp.label} />
        </Link>
        {ms?.available ? (
          <>
            <Link href={paperHref(paper, "ms")} className="pp-act">
              <ActLabel short={rules.docs.ms.short} long={rules.docs.ms.label} />
            </Link>
            <Link href={paperHref(paper, undefined, true)} className="pp-act pp-act--split">
              <Columns2 width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>Split</span>
              <span className="pp-act__long-only"> view</span>
            </Link>
          </>
        ) : (
          <span className="pp-act is-off" aria-disabled="true" title="Not in the sample set">
            <ActLabel short={rules.docs.ms.short} long={rules.docs.ms.label} />
            <span className="sr-only"> not available</span>
          </span>
        )}
      </div>
    </li>
  );
}

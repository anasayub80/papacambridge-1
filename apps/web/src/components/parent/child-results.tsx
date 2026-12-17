"use client";

import type { ChildLink, ChildRecord, ResultRecord, ShareCategory } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { MIN_QUESTIONS } from "@/lib/progress/aggregate";
import { Select } from "@papacambridge/ui/select";
import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Equal } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { childHref, portalTitle, resultHref } from "./nav-config";
import {
  attemptsOf,
  awaitingText,
  changeText,
  compareWithPrevious,
  filterFrom,
  marksText,
  matchesFilter,
  NO_FILTER,
  NOT_COMPARED_TEXT,
  percentOf,
  RESULT_KIND_LABELS,
  resultFilterOptions,
  resultsNewestFirst,
  resultsSummary,
  SOURCE_LABELS,
  SOURCE_WORDS,
  sourceScores,
  sourceText,
  stillMarking,
  topicMarks,
  type AttemptComparison,
  type FilterOption,
  type ResultFilter,
  type ResultFilterOptions,
  type SourceChange,
  type SourceId,
  type SourceScore,
} from "./overview-model";
import { useParentUi } from "./parent-context";
import { DataSection, longDay, NotShared, PageHead, PracticeNote, SampleTag, SectionSkeleton, usePortalTitle } from "./parts";

/*
 * Results (S10) and one result (S11), Phase 1D.5. Mock exams and practice tests, each with its marks
 * by marking source: the answer key and the student's own marks, always apart and never added
 * together, with a percentage only within one source of one result and only once it is fully marked.
 * Attempts of the same mock or test are compared only at the same content version and within one
 * source; otherwise the page says why. Every figure comes from the one derivation model
 * (overview-model.ts) on a record already scoped to what the student shares (G21): with results not
 * shared, no result, count, filter, option or address says anything. Never the questions, answers,
 * working, AI estimates, or an official, predicted or board grade (1D.1 §5).
 */

type Hidden = ReadonlySet<ShareCategory>;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const kindWord = (result: Pick<ResultRecord, "kind">) => (result.kind === "mock" ? "mock" : "test");

function Loading({ label }: { label: string }) {
  return (
    <div className="gd-results" aria-busy="true">
      <ChildHeadSkeleton />
      <SectionSkeleton rows={3} label={label} />
    </div>
  );
}

/** Words a parent may not know, explained once (1D.1 §12). */
function AboutResults({ name }: { name: string }) {
  return (
    <details className="gd-more">
      <summary>About these results</summary>
      <dl className="gd-about">
        <div>
          <dt>Practice, not grades</dt>
          <dd>Mock exams and practice tests {name} finished on PapaCambridge. They are practice: never an official, examiner, predicted or exam board grade.</dd>
        </div>
        <div>
          <dt>Answer key and self-marked</dt>
          <dd>
            Answer key: marked automatically against the correct answers, for example multiple-choice questions. Self-marked: {name} marked their own written answers against the mark
            scheme. The two are always shown apart and never added together, and estimates from the study assistant are never included.
          </dd>
        </div>
        <div>
          <dt>Percentages</dt>
          <dd>A percentage is the share of the marks in one marking source of one result. There is no overall score across results or sources.</dd>
        </div>
        <div>
          <dt>Still to self-mark</dt>
          <dd>Written answers {name} hasn’t marked yet are neither counted as right nor wrong. Until they are, the self-marked marks are “so far” and show no percentage.</dd>
        </div>
        <div>
          <dt>Comparing attempts</dt>
          <dd>
            Two attempts are compared only when they are the same mock or test with the same questions, and only within one marking source. If the questions were updated or the
            attempts were marked differently, the page says so instead.
          </dd>
        </div>
        <div>
          <dt>What isn’t here</dt>
          <dd>The questions, {name}’s answers and working, which questions were right or wrong, and study assistant conversations stay with {name}.</dd>
        </div>
      </dl>
    </details>
  );
}

/* ---------- Results (S10) ---------- */

function NoResultsYet({ name }: { name: string }) {
  return (
    <div className="state gd-nostudy">
      <p className="state__title">No mock exams or practice tests yet</p>
      <p>When {name} finishes a mock exam or a practice test on PapaCambridge, its marks show here, by how they were marked.</p>
    </div>
  );
}

function ResultsSoFar({ results }: { results: readonly ResultRecord[] }) {
  const summary = resultsSummary(results);
  const latest = resultsNewestFirst(results)[0]!;
  const kinds = [summary.mocks ? plural(summary.mocks, "mock exam", "mock exams") : null, summary.tests ? plural(summary.tests, "practice test", "practice tests") : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <p className="gd-sentence">
        Latest: {latest.title}, {latest.subject} {latest.code}, on {longDay(latest.day)}.
      </p>
      <dl className="gd-key">
        <div className="gd-fact">
          <dt>Results</dt>
          <dd>
            <span className="gd-fact__v">{summary.total}</span>
            <span className="gd-fact__note">{kinds}</span>
          </dd>
        </div>
        <div className="gd-fact">
          <dt>Subjects with results</dt>
          <dd>
            <span className="gd-fact__v">{summary.subjects}</span>
            <span className="gd-fact__note">Since {formatDay(summary.first!)}</span>
          </dd>
        </div>
        <div className="gd-fact">
          <dt>Still being marked</dt>
          <dd>
            <span className="gd-fact__v">{summary.marking}</span>
            <span className="gd-fact__note">{summary.marking ? "With written answers still to self-mark" : "Every result is fully marked"}</span>
          </dd>
        </div>
      </dl>
    </>
  );
}

/** "Up 5 marks from the previous attempt (26 of 40, answer key, 26 November 2026)", or why there is no comparison. */
function ChangeLine({ comparison }: { comparison: AttemptComparison }) {
  if (comparison.kind === "not-compared") {
    return (
      <p className="gd-res__change gd-res__change--none">
        Not compared with the previous attempt ({formatDay(comparison.previous.day)}): {NOT_COMPARED_TEXT[comparison.reason].replace(/^./, (first) => first.toLowerCase())}
      </p>
    );
  }
  return (
    <>
      {comparison.changes.map((change) => (
        <p key={change.source} className="gd-res__change">
          <ChangeIcon change={change} />
          {changeText(change)} from the previous attempt ({change.from.earned} of {change.from.available}, {SOURCE_WORDS[change.source]}, {formatDay(comparison.previous.day)})
        </p>
      ))}
    </>
  );
}

function ChangeIcon({ change }: { change: Pick<SourceChange, "direction"> }) {
  const Icon = change.direction === "up" ? ArrowUp : change.direction === "down" ? ArrowDown : Equal;
  return <Icon className="gd-chg" data-direction={change.direction} width={16} height={16} strokeWidth={2} aria-hidden="true" />;
}

function SourceLines({ result }: { result: ResultRecord }) {
  const sources = sourceScores(result);
  if (!sources.length) return <span className="gd-res__src">Not marked yet</span>;
  return (
    <>
      {sources.map((item) => (
        <span key={item.source} className="gd-res__src">
          {SOURCE_LABELS[item.source]}: <b>{marksText(item.score)}</b>
          {item.percent === null ? null : <> ({item.percent}%)</>}
          {awaitingText(item.score) ? <span className="gd-res__wait"> · {awaitingText(item.score)}</span> : null}
        </span>
      ))}
    </>
  );
}

function ResultRow({ linkId, result, results }: { linkId: string; result: ResultRecord; results: readonly ResultRecord[] }) {
  const comparison = compareWithPrevious(result, results);
  return (
    <li className="gd-res gd-res--row">
      <div className="gd-res__top">
        <h3 className="gd-res__name">
          <Link className="gd-res__link" href={resultHref(linkId, result.id)}>
            {result.subject} {result.code} · {result.title}
          </Link>
        </h3>
        <span className="gd-res__day">{formatDay(result.day)}</span>
      </div>
      <p className="gd-res__scores">
        <span className="tag">{RESULT_KIND_LABELS[result.kind].one}</span>
        <span className="tag">{result.timed ? "Timed" : "Untimed"}</span>
        <SourceLines result={result} />
      </p>
      {comparison ? <ChangeLine comparison={comparison} /> : null}
      <span className="gd-res__open" aria-hidden="true">
        <span className="gd-res__cue">Details</span>
        <ArrowRight width={16} height={16} strokeWidth={2} />
      </span>
    </li>
  );
}

/** Keeps the filters in the address without a navigation, so a reload or a shared link keeps them. */
function writeFilter(filter: ResultFilter) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const set = (key: string, value: string) => (value === "all" ? url.searchParams.delete(key) : url.searchParams.set(key, value));
  set("subject", filter.subject);
  set("type", filter.kind);
  set("period", filter.period);
  if (url.href === window.location.href) return;
  try {
    window.history.replaceState(null, "", url);
  } catch {
    /* throttled by the browser: the page's own state is still right */
  }
}

/** A filter pill: its label is the control's name, the choice its value (the site's themed select). */
function FilterPill<V extends string>({
  id,
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: V | "all";
  options: readonly FilterOption<V>[];
  onChange: (value: V | "all") => void;
}) {
  const items = [{ value: "all", label: allLabel }, ...options.map((option) => ({ value: option.value as string, label: `${option.label} (${option.count})` }))];
  const current = options.find((option) => option.value === value);
  return (
    <Select
      id={id}
      className="gd-fsel"
      data-set={current ? "" : undefined}
      aria-label={label}
      value={value}
      options={items}
      onValueChange={(raw) => onChange(raw === "all" ? "all" : (options.find((option) => option.value === raw)?.value ?? "all"))}
    >
      <span className="gd-fsel__k" aria-hidden="true">
        {label}
      </span>
      <span className="gd-fsel__v">{current?.label ?? allLabel}</span>
      <ChevronDown className="gd-fsel__chev" width={16} height={16} strokeWidth={2} aria-hidden="true" />
    </Select>
  );
}

function ResultsList({ linkId, results, weekStart, options }: { linkId: string; results: readonly ResultRecord[]; weekStart: string; options: ResultFilterOptions }) {
  const params = useSearchParams();
  const { announce } = useParentUi();
  const id = useId();
  const [filter, setFilter] = useState<ResultFilter>(() => filterFrom(params, options));
  const ordered = resultsNewestFirst(results);
  const shown = ordered.filter((result) => matchesFilter(result, filter, weekStart));
  const filtered = filter.subject !== "all" || filter.kind !== "all" || filter.period !== "all";
  const change = (next: ResultFilter) => {
    setFilter(next);
    writeFilter(next);
    const count = ordered.filter((result) => matchesFilter(result, next, weekStart)).length;
    announce(count ? `Showing ${count} of ${plural(ordered.length, "result", "results")}.` : "No results match these filters.");
  };
  // Only the filters the shared results support (resultFilterOptions); none when nothing would narrow.
  const offered = { subject: options.subjects.length > 0, kind: options.kinds.length > 0, period: options.periods.length > 0 };
  const any = offered.subject || offered.kind || offered.period;
  const reset = () => {
    change(NO_FILTER);
    // The reset button goes with the filters it cleared: focus the first filter instead.
    const first = (["subject", "kind", "period"] as const).find((key) => offered[key]);
    requestAnimationFrame(() => (first ? document.getElementById(`${id}-${first}`)?.focus() : undefined));
  };
  return (
    <>
      {any ? (
        <div className="gd-filters" role="group" aria-label="Filter results">
          {offered.subject ? (
            <FilterPill id={`${id}-subject`} label="Subject" allLabel="All subjects" value={filter.subject} options={options.subjects} onChange={(subject) => change({ ...filter, subject })} />
          ) : null}
          {offered.kind ? (
            <FilterPill id={`${id}-kind`} label="Type" allLabel="All types" value={filter.kind} options={options.kinds} onChange={(kind) => change({ ...filter, kind })} />
          ) : null}
          {offered.period ? (
            <FilterPill id={`${id}-period`} label="Period" allLabel="Any time" value={filter.period} options={options.periods} onChange={(period) => change({ ...filter, period })} />
          ) : null}
          {filtered ? (
            <button type="button" className="gd-textbtn" onClick={reset}>
              Reset filters
            </button>
          ) : null}
        </div>
      ) : null}
      {any ? (
        <p className="gd-count">
          {filtered ? `Showing ${shown.length} of ${plural(ordered.length, "result", "results")}` : `${plural(ordered.length, "result", "results")}, newest first`}
        </p>
      ) : null}
      {shown.length ? (
        <ul className="gd-rows" aria-label={filtered ? "Results matching the filters" : "Results, newest first"}>
          {shown.map((result) => (
            <ResultRow key={result.id} linkId={linkId} result={result} results={results} />
          ))}
        </ul>
      ) : (
        <div className="gd-nomatch">
          <p className="gd-empty">No results match these filters.</p>
          <button type="button" className="btn btn--outline btn--sm" onClick={reset}>
            Reset filters
          </button>
        </div>
      )}
    </>
  );
}

function Results({ link, record, hidden }: { link: ChildLink; record: ChildRecord | null; hidden: Hidden }) {
  const { view } = useParentUi();
  const results = record?.results ?? [];
  const weekStart = record?.week.start ?? "";
  return (
    <div className="gd-results">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="Results"
        tags={<SampleTag />}
        lede={`Mock exams and practice tests ${link.name} finished on PapaCambridge, with marks by how they were marked. Practice, never an official or predicted grade.`}
      />
      {hidden.has("results") ? (
        <DataSection id="gd-rall" title="Mock exams and practice tests" skeletonRows={2}>
          {() => <NotShared name={link.name} what="Mock and test results" />}
        </DataSection>
      ) : !results.length ? (
        <DataSection id="gd-rall" title="Mock exams and practice tests" skeletonRows={2}>
          {() => <NoResultsYet name={link.name} />}
        </DataSection>
      ) : (
        <>
          <DataSection id="gd-rsum" title="Results so far" skeletonRows={2}>
            {() => <ResultsSoFar results={results} />}
          </DataSection>
          <DataSection id="gd-rall" title="Mock exams and practice tests" failsInPreview>
            {() => <ResultsList linkId={link.id} results={results} weekStart={weekStart} options={resultFilterOptions(results, weekStart)} />}
          </DataSection>
        </>
      )}
      {hidden.has("results") ? null : <AboutResults name={link.name} />}
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** S10: one child's mock and practice test results (1D.1 §8). */
export function ChildResults({ linkId }: { linkId: string }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  usePortalTitle(access.status === "ready" ? portalTitle("Results", access.link.name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <Loading label="results" />;
  // Keyed by child: filters never follow to another child.
  return <Results key={linkId} link={access.link} record={access.record} hidden={access.hidden} />;
}

/* ---------- One result (S11) ---------- */

/** One source's marks, with an honest decorative meter only once it is fully marked. */
function SourceBlock({ item, name }: { item: SourceScore; name: string }) {
  const waiting = awaitingText(item.score);
  return (
    <div className="gd-src" data-source={item.source}>
      <dt>
        {SOURCE_LABELS[item.source]}
        <span className="gd-src__how">{item.source === "answerKey" ? "Marked automatically against the correct answers" : `${name} marked their own answers against the mark scheme`}</span>
      </dt>
      <dd>
        <span className="gd-src__marks">{marksText(item.score)}</span>
        {item.percent !== null ? (
          <>
            <span className="gd-src__pct">{item.percent}%</span>
            <span className="gd-meter__track gd-src__track" aria-hidden="true">
              <span className="gd-meter__fill" style={{ width: `${item.percent}%` }} />
            </span>
          </>
        ) : (
          <span className="gd-src__note">{waiting ? `${waiting}. A percentage shows once every answer is marked.` : "No percentage: no marks to divide"}</span>
        )}
      </dd>
    </div>
  );
}

function Marks({ result, name }: { result: ResultRecord; name: string }) {
  const sources = sourceScores(result);
  if (!sources.length) return <p className="gd-empty">Not marked yet.</p>;
  return (
    <>
      <dl className="gd-srcs">
        {sources.map((item) => (
          <SourceBlock key={item.source} item={item} name={name} />
        ))}
      </dl>
      {sources.length > 1 ? <p className="gd-caption">Answer-key and self-marked marks are shown apart and never added together.</p> : null}
    </>
  );
}

/** A topic's cell for one source: marks and the percentage within that source, or "Not marked this way". */
function TopicCell({ marks }: { marks?: ResultRecord[SourceId] }) {
  if (!marks) return <span className="gd-muted">Not marked this way</span>;
  const share = percentOf(marks);
  return (
    <>
      {marksText(marks)}
      {share === null ? null : ` (${share}%)`}
      {awaitingText(marks) ? <span className="gd-res__wait"> · {awaitingText(marks)}</span> : null}
    </>
  );
}

function ByTopic({ result, name }: { result: ResultRecord; name: string }) {
  const { shown, few } = topicMarks(result);
  const sources = sourceScores(result).map((item) => item.source);
  if (!shown.length && !few.length) return <p className="gd-empty">No topic breakdown for this result.</p>;
  return (
    <>
      {shown.length ? (
        <div className="gd-tablewrap" role="region" aria-label={`Marks by topic, ${result.title}`} tabIndex={0} data-scrolls="">
          <table className="gd-ttable">
            <caption className="sr-only">Marks by topic in this attempt, by marking source</caption>
            <thead>
              <tr>
                <th scope="col">Topic</th>
                <th scope="col">Questions</th>
                {sources.map((source) => (
                  <th scope="col" key={source}>
                    {SOURCE_LABELS[source]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((topic) => (
                <tr key={topic.name}>
                  <th scope="row">{topic.name}</th>
                  <td>{topic.questions}</td>
                  {sources.map((source) => (
                    <td key={source}>
                      <TopicCell marks={topic[source]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {few.length ? (
        <p className="gd-caption">
          {few.map((topic) => topic.name).join(", ")}: fewer than {MIN_QUESTIONS} questions {few.length === 1 ? "is" : "are"} too few to judge, so {few.length === 1 ? "its" : "their"} marks
          aren’t shown on their own. They are in the totals above.
        </p>
      ) : null}
      <p className="gd-caption">What happened in this attempt only, by topic: never the questions, {name}’s answers or which questions were right or wrong.</p>
    </>
  );
}

function AttemptMarks({ result }: { result: ResultRecord }) {
  const sources = sourceScores(result);
  if (!sources.length) return <>Not marked yet</>;
  return <>{sources.map((item) => sourceText(item)).join(" · ")}</>;
}

function Attempts({ linkId, result, results }: { linkId: string; result: ResultRecord; results: readonly ResultRecord[] }) {
  const attempts = attemptsOf(result, results);
  const comparison = compareWithPrevious(result, results);
  const word = kindWord(result);
  const later = attempts.filter((item) => item !== result && attempts.indexOf(item) > attempts.indexOf(result));
  return (
    <>
      {comparison?.kind === "compared" ? (
        <ul className="gd-cmp" aria-label={`Compared with the previous attempt, ${formatDay(comparison.previous.day)}`}>
          {comparison.changes.map((change) => (
            <li key={change.source} className="gd-cmp__row" data-direction={change.direction}>
              <ChangeIcon change={change} />
              <span>
                <b>{changeText(change)}</b> by {SOURCE_WORDS[change.source]}: {change.from.earned} of {change.from.available} marks on {formatDay(comparison.previous.day)}, {change.to.earned} of{" "}
                {change.to.available} this time.
              </span>
            </li>
          ))}
        </ul>
      ) : comparison ? (
        <p className="gd-cmp__none">
          <b>Not compared with the previous attempt ({formatDay(comparison.previous.day)}).</b> {NOT_COMPARED_TEXT[comparison.reason]}
        </p>
      ) : (
        <p className="gd-sentence">
          {attempts.length === 1 ? `This is the only attempt of this ${word} so far.` : `This is the first attempt of this ${word}: there is nothing earlier to compare it with.`}
          {later.length ? ` A later attempt is compared with the one before it on its own page.` : ""}
        </p>
      )}
      {attempts.length > 1 ? (
        <ol className="gd-attempts" aria-label={`Every attempt of this ${word}, oldest first`}>
          {attempts.map((item, index) => (
            <li key={item.id} className="gd-attempt" aria-current={item.id === result.id ? "true" : undefined}>
              <span className="gd-attempt__n">Attempt {index + 1}</span>
              <span className="gd-attempt__day">
                {item.id === result.id ? (
                  <>
                    {formatDay(item.day)} <span className="tag">This attempt</span>
                  </>
                ) : (
                  <Link href={resultHref(linkId, item.id)}>{formatDay(item.day)}</Link>
                )}
              </span>
              <span className="gd-attempt__marks">
                <AttemptMarks result={item} />
                {item.version !== result.version ? <span className="gd-attempt__ver"> · Earlier questions, not compared</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}

function ResultPage({ link, result, results }: { link: ChildLink; result: ResultRecord; results: readonly ResultRecord[] }) {
  const { view } = useParentUi();
  const word = kindWord(result);
  return (
    <div className="gd-results gd-result">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title={result.title}
        tags={<SampleTag />}
        lede={`${result.subject} ${result.code} · ${RESULT_KIND_LABELS[result.kind].one} · ${result.timed ? "Timed" : "Untimed"} · ${longDay(result.day)}`}
      >
        <p className="gd-head__links">
          <Link href={childHref(link.id, "results")}>All of {link.name}’s results</Link>
        </p>
      </PageHead>
      <DataSection id="gd-rmarks" title="Marks by marking source" skeletonRows={2}>
        {() => (
          <>
            {stillMarking(result) ? <p className="gd-sentence">Some written answers are still to be self-marked, so these marks are not final.</p> : null}
            <Marks result={result} name={link.name} />
          </>
        )}
      </DataSection>
      <DataSection id="gd-rtopics" title="By topic" failsInPreview>
        {() => <ByTopic result={result} name={link.name} />}
      </DataSection>
      <DataSection id="gd-rattempts" title={`Attempts of this ${word}`} skeletonRows={2}>
        {() => <Attempts linkId={link.id} result={result} results={results} />}
      </DataSection>
      <AboutResults name={link.name} />
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** A result address that isn't one of the child's results: calm, with the way back, and nothing about whose it is. */
function NotTheirResult({ link }: { link: ChildLink }) {
  return (
    <div className="gd-center">
      <PageHead eyebrow={`${link.name} · ${link.board} · ${link.level}`} title="This result isn’t here" lede={`It isn’t one of ${link.name}’s results. Their results are listed on Results.`}>
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={childHref(link.id, "results")}>
            {link.name}’s results
          </Link>
        </p>
      </PageHead>
    </div>
  );
}

/** With results not shared, every result address reads the same: nothing says whether it exists. */
function ResultsNotShared({ link }: { link: ChildLink }) {
  return (
    <div className="gd-results">
      <PageHead eyebrow={`${link.name} · ${link.board} · ${link.level}`} title="Results" tags={<SampleTag />} />
      <DataSection id="gd-rall" title="Mock exams and practice tests" skeletonRows={1}>
        {() => <NotShared name={link.name} what="Mock and test results" />}
      </DataSection>
      <p className="gd-head__links">
        <Link href={childHref(link.id)}>{link.name}’s overview</Link>
      </p>
    </div>
  );
}

/** S11: one result for one child. `resultId` is the result's opaque id from the address. */
export function ResultDetail({ linkId, resultId }: { linkId: string; resultId: string }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  const ready = access.status === "ready" ? access : null;
  const results = ready && !ready.hidden.has("results") ? (ready.record?.results ?? []) : [];
  const result = results.find((item) => item.id === resultId) ?? null;
  usePortalTitle(ready ? portalTitle(...(result ? [`${result.subject} ${result.code} ${result.title}`] : []), "Results", ready.link.name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <Loading label="this result" />;
  if (access.hidden.has("results")) return <ResultsNotShared link={access.link} />;
  if (!result) return <NotTheirResult link={access.link} />;
  // Keyed by child and result: nothing on the page follows to another result or child.
  return <ResultPage key={`${linkId}/${result.id}`} link={access.link} result={result} results={results} />;
}

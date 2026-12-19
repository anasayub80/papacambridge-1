"use client";

import type { ChildLink, ChildRecord, ResultRecord, ShareCategory } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { BrandMark } from "@papacambridge/ui";
import { Printer } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { DAY_STATE_LABELS, DayMark } from "./child-activity";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { childHref, portalTitle, PORTAL_NAME, reportHref, resultHref } from "./nav-config";
import {
  ACTIVITY_KINDS,
  ACTIVITY_LABELS,
  changeText,
  compareWithPrevious,
  courseText,
  isPeriodId,
  markedText,
  mixText,
  notesText,
  periodFor,
  PERIODS,
  RESULT_KIND_LABELS,
  SOURCE_WORDS,
  sourceScores,
  sourceText,
  topicsAcross,
  videosText,
  type NotComparedReason,
  type PeriodId,
  type StudyWeek,
  type TopicView,
} from "./overview-model";
import { useParentUi } from "./parent-context";
import { DataSection, FinishedNotShared, longDay, NotShared, PageHead, PracticeNote, SampleTag, SectionSkeleton, usePortalTitle, weekdayName, whenText } from "./parts";
import { coverage, periodReport, type Coverage, type DayRange, type PeriodReport, type ReportWeek } from "./report-model";
import { finishedKindShown, hiddenFinishedSources } from "./sharing";

/*
 * Reports (S13) and one period's report (S14), Phase 1D.5. A document-style summary of what the
 * student shares with this guardian, printed with the browser's own Print: no PDF, download, email,
 * schedule or sharing link. Every figure comes from report-model.ts, which only composes the
 * derivations the overview, Progress, Activity and Results use, so the report agrees with them.
 * "So far" figures (practice, topics, courses) are current totals and say so; "In this period"
 * figures (study days, finished activities, results) are the period's weeks. A category the student
 * keeps to themselves reads "Not shared" in its section, and its figures are in no total, sentence,
 * chart text or label, on screen or on paper. Periods are a prototype default (G27 is open).
 */

type Hidden = ReadonlySet<ShareCategory>;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const shortDay = (date: string) => SHORT.format(new Date(`${date}T00:00:00Z`));

/** "Monday 16 November to Sunday 13 December 2026". */
function rangeText(range: { readonly from: string; readonly to: string }): string {
  return range.from === range.to ? longDay(range.from) : `${longDay(range.from)} to ${longDay(range.to)}`;
}

function Loading({ label }: { label: string }) {
  return (
    <div className="gd-reports" aria-busy="true">
      <ChildHeadSkeleton />
      <SectionSkeleton rows={3} label={label} />
    </div>
  );
}

/** Where a period's records are missing, in one plain sentence; null when they cover it all. */
function gapsText(gaps: readonly DayRange[]): string | null {
  if (!gaps.length) return null;
  return `No records for ${gaps.map((gap) => (gap.from === gap.to ? formatDay(gap.from) : `${shortDay(gap.from)} to ${formatDay(gap.to)}`)).join(" and ")}.`;
}

function coverageLine(cover: Coverage): string {
  if (!cover.known) return "Which days have records isn’t shared with you.";
  return gapsText(cover.gaps) ?? "Records cover the whole period.";
}

/* ---------- Reports (S13) ---------- */

function NoReportYet({ name }: { name: string }) {
  return (
    <div className="state gd-nostudy">
      <p className="state__title">No report yet</p>
      <p>Nothing is recorded for {name} yet. When they study on PapaCambridge, you can print a report for a period here.</p>
    </div>
  );
}

function PeriodList({ link, record, hidden }: { link: ChildLink; record: ChildRecord; hidden: Hidden }) {
  const { view } = useParentUi();
  return (
    <ul className="gd-rows" aria-label="Report periods">
      {PERIODS.map((spec) => {
        const period = periodFor(spec.id, record.week.start);
        const cover = coverage(record, period, view.asOf, hidden);
        return (
          <li key={spec.id} className="gd-period">
            <h3 className="gd-period__name">
              <Link className="gd-period__link" href={reportHref(link.id, spec.id)}>
                {spec.label}
              </Link>
            </h3>
            <p className="gd-period__dates">{rangeText({ from: period.start, to: period.end })}</p>
            <p className="gd-period__cover" data-gaps={cover.known && cover.gaps.length ? "" : undefined}>
              {coverageLine(cover)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function AboutPrinting({ name }: { name: string }) {
  return (
    <section className="gd-sec" aria-labelledby="gd-print-title">
      <h2 id="gd-print-title" className="gd-sec__title">
        Printing a report
      </h2>
      <ul className="gd-planned">
        <li>Open a period and choose Print report: your browser’s own print window prints it.</li>
        <li>PapaCambridge doesn’t make report files, email reports or share links to them.</li>
        <li>A printed copy, or one your browser saves, shows what {name} shared when you printed it. It can’t be changed or withdrawn afterwards.</li>
      </ul>
    </section>
  );
}

function Reports({ link, record, hidden }: { link: ChildLink; record: ChildRecord | null; hidden: Hidden }) {
  const { view } = useParentUi();
  return (
    <div className="gd-reports">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="Reports"
        tags={<SampleTag />}
        lede={`A printable summary of what ${link.name} shares with you, for a period you choose. Practice on PapaCambridge, never official results.`}
      />
      <DataSection id="gd-periods" title="Choose a period" skeletonRows={4}>
        {() =>
          record ? (
            <>
              <PeriodList link={link} record={record} hidden={hidden} />
              <p className="gd-caption">
                Prototype periods: whole weeks, Monday to Sunday. How often reports are made, and how long they’re kept, isn’t decided yet. <SampleTag />
              </p>
            </>
          ) : (
            <NoReportYet name={link.name} />
          )
        }
      </DataSection>
      <AboutPrinting name={link.name} />
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** S13: the periods a guardian can print a report for (1D.1 §8). */
export function ChildReports({ linkId }: { linkId: string }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  usePortalTitle(access.status === "ready" ? portalTitle("Reports", access.link.name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <Loading label="reports" />;
  return <Reports link={access.link} record={access.record} hidden={access.hidden} />;
}

/* ---------- One period's report (S14) ---------- */

/** "So far" or "In this period": which kind of figure a section holds. */
function Scope({ period }: { period?: boolean }) {
  return <span className={period ? "tag tag--accent gd-scope" : "tag gd-scope"}>{period ? "In this period" : "So far"}</span>;
}

function SummaryRows({ report, hidden, name }: { report: PeriodReport; hidden: Hidden; name: string }) {
  const rows: { key: string; label: string; value: ReactNode; scope: "period" | "so-far" }[] = [];
  const notShared = <span className="gd-muted">Not shared by {name}</span>;
  rows.push({
    key: "days",
    label: "Study days",
    scope: "period",
    value: hidden.has("days")
      ? notShared
      : report.recordedDays
        ? `Studied on ${report.studied} of ${plural(report.recordedDays, "day", "days")} with records`
        : "No records for this period",
  });
  rows.push({
    key: "finished",
    label: "Activities finished",
    scope: "period",
    value: hidden.has("finished") ? notShared : report.weeks.some((week) => week.kind === "recorded") ? plural(report.finishedTotal, "activity", "activities") : "No records for this period",
  });
  rows.push({
    key: "results",
    label: "Mock exams and practice tests",
    scope: "period",
    value: hidden.has("results") ? notShared : report.results.length ? plural(report.results.length, "result", "results") : "None in this period",
  });
  rows.push({
    key: "topics",
    label: "Topics",
    scope: "so-far",
    value: hidden.has("practice")
      ? notShared
      : report.progress.topics
        ? `${topicsAcross(report.progress)}; ${plural(report.progress.attention, "topic", "topics")} may need practice`
        : "No topics yet",
  });
  rows.push({
    key: "marked",
    label: "Questions marked",
    scope: "so-far",
    value: hidden.has("practice") ? notShared : markedText(report.progress) || "None yet",
  });
  return (
    <div className="gd-tablewrap gd-rtable-wrap" role="region" aria-label="Summary figures" tabIndex={0} data-scrolls="">
      <table className="gd-rtable gd-rtable--sum">
        <caption className="sr-only">Summary of the report, with whether each figure is for this period or so far</caption>
        <thead>
          <tr>
            <th scope="col">Figure</th>
            <th scope="col">Value</th>
            <th scope="col">Covers</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{row.value}</td>
              <td className="gd-rtable__scope">{row.scope === "period" ? "This period" : "So far"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PracticeBySubject({ report }: { report: PeriodReport }) {
  if (!report.subjects.length) return <p className="gd-empty">No subjects yet.</p>;
  if (!report.progress.topics) return <p className="gd-empty">No practice recorded yet.</p>;
  return (
    <div className="gd-tablewrap gd-rtable-wrap" role="region" aria-label="Practice by subject, so far" tabIndex={0} data-scrolls="">
      <table className="gd-rtable">
        <caption className="sr-only">Practice by subject so far: topics by practice category and questions marked by marking source</caption>
        <thead>
          <tr>
            <th scope="col">Subject</th>
            <th scope="col">Topics by practice category</th>
            <th scope="col">Questions marked</th>
            <th scope="col">May need practice</th>
          </tr>
        </thead>
        <tbody>
          {report.subjects.map((view) => (
            <tr key={view.code}>
              <th scope="row">
                {view.name} {view.code}
              </th>
              <td>{view.topics ? mixText(view.mix) : "No topics"}</td>
              <td>{markedText(view) || "None yet"}</td>
              <td>{view.attention.length ? plural(view.attention.length, "topic", "topics") : "None"}</td>
            </tr>
          ))}
        </tbody>
        {report.subjects.length > 1 ? (
          <tfoot>
            <tr>
              <th scope="row">All subjects</th>
              <td>{mixText(report.progress.mix)}</td>
              <td>{markedText(report.progress) || "None yet"}</td>
              <td>{report.progress.attention ? plural(report.progress.attention, "topic", "topics") : "None"}</td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

const evidence = (topic: TopicView) =>
  [
    topic.answerKey ? `answer key ${topic.answerKey.earned} of ${topic.answerKey.available} marks (${plural(topic.answerKey.questions, "question", "questions")})` : null,
    topic.selfMarked ? `self-marked ${topic.selfMarked.earned} of ${topic.selfMarked.available} marks (${plural(topic.selfMarked.questions, "question", "questions")})` : null,
  ]
    .filter(Boolean)
    .join("; ");

function NeedsPractice({ report }: { report: PeriodReport }) {
  const groups = report.subjects.filter((view) => view.attention.length);
  if (!groups.length) return <p className="gd-empty">No topic with enough practice is in Needs practice.</p>;
  return (
    <ul className="gd-rlist">
      {groups.map((view) => (
        <li key={view.code}>
          <h3 className="gd-rlist__subj">
            {view.name} {view.code}
          </h3>
          <ul className="gd-rlist__items">
            {view.attention.map((topic) => (
              <li key={topic.name}>
                <b>{topic.name}</b>: {evidence(topic)}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function Completion({ report, name }: { report: PeriodReport; name: string }) {
  if (!report.subjects.length) return <p className="gd-empty">No subjects yet.</p>;
  return (
    <div className="gd-tablewrap gd-rtable-wrap" role="region" aria-label="Courses, videos and notes by subject, so far" tabIndex={0} data-scrolls="">
      <table className="gd-rtable">
        <caption className="sr-only">Courses, topic videos and topic notes so far, by subject</caption>
        <thead>
          <tr>
            <th scope="col">Subject</th>
            <th scope="col">Course</th>
            <th scope="col">Topic videos</th>
            <th scope="col">Topic notes</th>
          </tr>
        </thead>
        <tbody>
          {report.subjects.map((view) => (
            <tr key={view.code}>
              <th scope="row">
                {view.name} {view.code}
              </th>
              <td>
                {view.course ? (
                  <>
                    {courseText(view.course)}
                    {view.course.total === null ? <span className="gd-muted"> · Number of lessons not available</span> : null}
                  </>
                ) : (
                  `${name} isn’t following a course`
                )}
              </td>
              <td>{videosText(view.resources?.videosWatched ?? 0)}</td>
              <td>{notesText(view.resources?.notesCompleted ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const weekLabel = (week: ReportWeek) => `Week of ${formatDay(week.kind === "recorded" ? week.week.start : week.start)}`;
const weekShort = (week: ReportWeek) => shortDay(week.kind === "recorded" ? week.week.start : week.start);

function StudyDays({ report }: { report: PeriodReport }) {
  const recorded = report.weeks.find((week): week is { kind: "recorded"; week: StudyWeek } => week.kind === "recorded");
  const columns = recorded ? recorded.week.days.map((day) => day.date) : [];
  const sentence = report.recordedDays
    ? `Studied on ${report.studied} of ${plural(report.recordedDays, "day", "days")} with records in this period.`
    : "There are no records for this period, so nothing can be said about study days.";
  return (
    <>
      <p className="gd-sentence">{sentence}</p>
      {recorded ? (
        <div className="gd-tablewrap gd-rtable-wrap" role="region" aria-label="Study days by week" tabIndex={0} data-scrolls="">
          <table className="gd-rtable gd-rdays">
            <caption className="sr-only">Study days by week in this period, Monday to Sunday, newest week first</caption>
            <thead>
              <tr>
                <th scope="col">Week</th>
                {columns.map((date) => (
                  <th scope="col" key={date}>
                    <span aria-hidden="true">{weekdayName(date).slice(0, 3)}</span>
                    <span className="sr-only">{weekdayName(date)}</span>
                  </th>
                ))}
                <th scope="col">Days studied</th>
              </tr>
            </thead>
            <tbody>
              {report.weeks.map((item) =>
                item.kind === "recorded" ? (
                  <tr key={item.week.start}>
                    <th scope="row">{weekLabel(item)}</th>
                    {item.week.days.map((day) => (
                      <td key={day.date} data-state={day.state}>
                        <DayMark state={day.state} />
                        <span className="sr-only">{DAY_STATE_LABELS[day.state]}</span>
                      </td>
                    ))}
                    <td>{item.week.recorded === 7 ? `${item.week.studied} of 7` : `${item.week.studied} of ${item.week.recorded} with data`}</td>
                  </tr>
                ) : (
                  <tr key={item.start} data-none="">
                    <th scope="row">{weekLabel(item)}</th>
                    <td colSpan={8} className="gd-muted">
                      No records for this week
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : null}
      {recorded ? (
        <ul className="gd-legend" aria-label="Key">
          <li>
            <DayMark state="studied" />
            Studied that day
          </li>
          <li>
            <DayMark state="none" />
            No study that day
          </li>
          <li>
            <DayMark state="no-data" />
            No data for that day
          </li>
        </ul>
      ) : null}
    </>
  );
}

function FinishedChart({ report }: { report: PeriodReport }) {
  const id = useId();
  const oldestFirst = [...report.weeks].reverse();
  const most = Math.max(1, ...report.weeks.map((week) => (week.kind === "recorded" ? week.week.total : 0)));
  const summary = `Activities finished each week: ${oldestFirst
    .map((week) => `${weekLabel(week)}, ${week.kind === "recorded" ? week.week.total : "no records"}`)
    .join("; ")}.`;
  return (
    <figure className="gd-chart gd-rchart" aria-labelledby={`${id}-t`}>
      <figcaption className="gd-chart__title" id={`${id}-t`}>
        Activities finished each week
      </figcaption>
      <div className="gd-chart__plot" role="img" aria-label={summary}>
        {oldestFirst.map((week) => (
          <div key={weekLabel(week)} className="gd-chart__col" aria-hidden="true" data-none={week.kind === "no-records" || undefined}>
            <span className="gd-chart__n">{week.kind === "recorded" ? week.week.total : "–"}</span>
            <span className="gd-chart__track">
              {week.kind === "recorded" && week.week.total ? (
                <span className="gd-chart__bar" style={{ height: `${(week.week.total / most) * 100}%` }} />
              ) : week.kind === "recorded" ? (
                <span className="gd-chart__none" />
              ) : null}
            </span>
            <span className="gd-chart__x">{weekShort(week)}</span>
          </div>
        ))}
      </div>
      {report.weeks.some((week) => week.kind === "no-records") ? <p className="gd-caption">A dash: no records for that week, not a week with nothing finished.</p> : null}
    </figure>
  );
}

/** Finished activities by type and week; only the kinds whose own category is shared (owner decision, 18 Dec 2026). */
function Finished({ report, hidden, name }: { report: PeriodReport; hidden: ReadonlySet<ShareCategory>; name: string }) {
  const recorded = report.weeks.filter((week) => week.kind === "recorded");
  const kinds = ACTIVITY_KINDS.filter((kind) => finishedKindShown(kind, hidden));
  const notShared = <FinishedNotShared name={name} sources={hiddenFinishedSources(hidden)} />;
  if (!kinds.length) return notShared;
  if (!recorded.length) return <p className="gd-sentence">There are no records for this period, so nothing can be said about finished activities.</p>;
  return (
    <>
      <p className="gd-sentence">
        {report.finishedTotal ? `${plural(report.finishedTotal, "activity", "activities")} finished in this period.` : "Nothing finished in this period."}
        {recorded.length < report.weeks.length ? ` Weeks without records aren’t counted.` : ""}
      </p>
      {report.weeks.length > 1 ? <FinishedChart report={report} /> : null}
      <div className="gd-tablewrap gd-rtable-wrap" role="region" aria-label="Activities finished by type" tabIndex={0} data-scrolls="">
        <table className="gd-rtable gd-rfin">
          <caption className="sr-only">Activities finished in this period, by type and week, newest week first</caption>
          <thead>
            <tr>
              <th scope="col">Week</th>
              {kinds.map((kind) => (
                <th scope="col" key={kind}>
                  {ACTIVITY_LABELS[kind].type}
                </th>
              ))}
              <th scope="col">All</th>
            </tr>
          </thead>
          <tbody>
            {report.weeks.map((item) =>
              item.kind === "recorded" ? (
                <tr key={item.week.start}>
                  <th scope="row">{weekLabel(item)}</th>
                  {kinds.map((kind) => (
                    <td key={kind}>{item.week.finished[kind]}</td>
                  ))}
                  <td>{item.week.total}</td>
                </tr>
              ) : (
                <tr key={item.start} data-none="">
                  <th scope="row">{weekLabel(item)}</th>
                  <td colSpan={kinds.length + 1} className="gd-muted">
                    No records for this week
                  </td>
                </tr>
              ),
            )}
          </tbody>
          {report.weeks.length > 1 ? (
            <tfoot>
              <tr>
                <th scope="row">This period</th>
                {kinds.map((kind) => (
                  <td key={kind}>{report.finished[kind]}</td>
                ))}
                <td>{report.finishedTotal}</td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {notShared}
    </>
  );
}

/** Why an attempt isn't compared, in a table cell's few words. */
const NOT_COMPARED_SHORT: Readonly<Record<NotComparedReason, string>> = { version: "questions updated", marking: "marked differently", unmarked: "still being marked", total: "different totals" };

function resultChange(result: ResultRecord, all: readonly ResultRecord[]): string {
  const comparison = compareWithPrevious(result, all);
  if (!comparison) return "First attempt";
  if (comparison.kind === "not-compared") return `Not compared (${NOT_COMPARED_SHORT[comparison.reason]})`;
  return comparison.changes.map((change) => `${changeText(change)} (${SOURCE_WORDS[change.source]})`).join("; ");
}

function ResultsTable({ report, record, linkId }: { report: PeriodReport; record: ChildRecord; linkId: string }) {
  if (!report.results.length) return <p className="gd-empty">No mock exams or practice tests recorded in this period.</p>;
  return (
    <div className="gd-tablewrap gd-rtable-wrap" role="region" aria-label="Results in this period" tabIndex={0} data-scrolls="">
      <table className="gd-rtable gd-rres">
        <caption className="sr-only">Mock exam and practice test results in this period, newest first, with marks by marking source</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Assessment</th>
            <th scope="col">Type</th>
            <th scope="col">Marks by source</th>
            <th scope="col">Previous attempt</th>
          </tr>
        </thead>
        <tbody>
          {report.results.map((result) => {
            const sources = sourceScores(result);
            return (
              <tr key={result.id}>
                <td className="gd-rtable__date">{whenText(result)}</td>
                <th scope="row">
                  <Link className="gd-rtable__link" href={resultHref(linkId, result.id)}>
                    {result.subject} {result.code} · {result.title}
                  </Link>
                </th>
                <td>
                  {RESULT_KIND_LABELS[result.kind].one}, {result.timed ? "timed" : "untimed"}
                </td>
                <td>
                  {sources.length
                    ? sources.map((item) => (
                        <span key={item.source} className="gd-rtable__line">
                          {sourceText(item)}
                          {item.score.awaiting ? `, ${item.score.awaiting} still to self-mark` : ""}
                        </span>
                      ))
                    : "Not marked yet"}
                </td>
                <td>{resultChange(result, record.results)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AboutReport({ name }: { name: string }) {
  return (
    <section className="gd-sec gd-rabout" aria-labelledby="gd-rabout-title">
      <h2 id="gd-rabout-title" className="gd-sec__title">
        About this report
      </h2>
      <dl className="gd-about gd-about--open">
        <div>
          <dt>So far and In this period</dt>
          <dd>
            “So far” figures are {name}’s totals on the day the records reach, not only this period: there is no record of how they stood earlier. “In this period” figures are
            the study days, activities and results inside the period’s weeks.
          </dd>
        </div>
        <div>
          <dt>Answer key and self-marked</dt>
          <dd>
            Answer key: marked automatically against the correct answers. Self-marked: {name} marked their own answers against the mark scheme. The two are always apart, never
            added together, and a percentage only ever describes one of them in one result. Study assistant estimates are never included.
          </dd>
        </div>
        <div>
          <dt>Topic words</dt>
          <dd>
            The same words {name} sees. Needs practice: under half the marks. Developing: half to three quarters. Stronger: three quarters or more. Not enough practice yet: fewer
            than three questions marked. They describe practice, never a grade or a prediction.
          </dd>
        </div>
        <div>
          <dt>Activities</dt>
          <dd>One activity is a set of questions marked, a mock or practice test finished, a video watched or a topic note completed: a prototype rule, not decided yet.</dd>
        </div>
        <div>
          <dt>No records</dt>
          <dd>
            A day or week with no records is left out, never counted as no study. The report shows the records held for the period, including any from before you were linked; whether
            that should be so isn’t decided yet.
          </dd>
        </div>
      </dl>
    </section>
  );
}

function Report({ link, record, hidden, periodId }: { link: ChildLink; record: ChildRecord | null; hidden: Hidden; periodId: PeriodId }) {
  const { view } = useParentUi();
  const report = record ? periodReport(record, periodId, view.asOf, hidden) : null;
  const titleId = useId();
  const name = link.name;
  const period = report?.period;
  const gaps = report && report.coverage.known ? gapsText(report.coverage.gaps) : null;
  return (
    <div className="gd-reportpage">
      <div className="gd-rtools" data-print="hide">
        <p className="gd-head__links">
          <Link href={childHref(link.id, "reports")}>All of {name}’s reports</Link>
        </p>
        <nav className="gd-rperiods" aria-label="Report period">
          <ul>
            {PERIODS.map((spec) => (
              <li key={spec.id}>
                <Link className="gd-rperiods__link" href={reportHref(link.id, spec.id)} aria-current={spec.id === periodId ? "page" : undefined}>
                  {spec.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {record ? (
          <div className="gd-rtools__print">
            <button type="button" className="btn btn--primary" onClick={() => window.print()}>
              <Printer width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Print report
            </button>
            <p className="gd-caption">Prints with your browser. A printed or saved copy can’t be changed or withdrawn later.</p>
          </div>
        ) : null}
      </div>
      <article className="gd-report" aria-labelledby={titleId}>
        <header className="gd-rhead">
          <div className="gd-rhead__brand">
            <BrandMark size="sm" />
            <span className="gd-rhead__portal">{PORTAL_NAME} report</span>
          </div>
          <h1 id={titleId} className="gd-head__title gd-rhead__title" tabIndex={-1} data-page-title="">
            {name}’s report: {period ? period.label.toLowerCase() : "no records yet"}
          </h1>
          <dl className="gd-rfacts">
            <div>
              <dt>Student</dt>
              <dd>{name}</dd>
            </div>
            <div>
              <dt>Exam board</dt>
              <dd>{link.board}</dd>
            </div>
            <div>
              <dt>Qualification</dt>
              <dd>{link.level}</dd>
            </div>
            <div>
              <dt>Subjects</dt>
              <dd>{link.subjects.length ? link.subjects.map((subject) => `${subject.name} ${subject.code}`).join(", ") : "No subjects yet"}</dd>
            </div>
            {period && report ? (
              <div>
                <dt>Reporting period</dt>
                <dd>
                  {period.label}: {rangeText({ from: period.start, to: report.through })}
                </dd>
              </div>
            ) : null}
            {view.asOf ? (
              <div>
                <dt>Records up to</dt>
                <dd>{longDay(view.asOf)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Linked with you since</dt>
              <dd>{formatDay(link.linkedSince)}</dd>
            </div>
          </dl>
          <p className="gd-rhead__note">
            <SampleTag>Sample report</SampleTag> Practice on PapaCambridge: not official, predicted or exam board grades. {view.note ?? ""}
          </p>
        </header>
        {report && record ? (
          <>
            {gaps ? (
              <p className="gd-rgap" role="note">
                <b>Part of this period has no records.</b> {gaps} Those days are left out of this report, not counted as no study.
              </p>
            ) : null}
            <DataSection id="gd-rp-sum" title="Summary" skeletonRows={3}>
              {() => <SummaryRows report={report} hidden={hidden} name={name} />}
            </DataSection>
            <DataSection id="gd-rp-practice" title="Practice by subject" action={<Scope />}>
              {() => (hidden.has("practice") ? <NotShared name={name} what="Practice" /> : <PracticeBySubject report={report} />)}
            </DataSection>
            <DataSection id="gd-rp-topics" title="Topics that may need more practice" action={<Scope />} skeletonRows={2}>
              {() => (hidden.has("practice") ? <NotShared name={name} what="Practice" /> : <NeedsPractice report={report} />)}
            </DataSection>
            <DataSection id="gd-rp-done" title="Courses, videos and notes" action={<Scope />} skeletonRows={2}>
              {() => (hidden.has("completion") ? <NotShared name={name} what="Course progress" /> : <Completion report={report} name={name} />)}
            </DataSection>
            <DataSection id="gd-rp-days" title="Study days" action={<Scope period />} skeletonRows={2}>
              {() => (hidden.has("days") ? <NotShared name={name} what="Study days" /> : <StudyDays report={report} />)}
            </DataSection>
            <DataSection id="gd-rp-finished" title="Activities finished" action={<Scope period />}>
              {() => (hidden.has("finished") ? <NotShared name={name} what="What they finished" /> : <Finished report={report} hidden={hidden} name={name} />)}
            </DataSection>
            <DataSection id="gd-rp-results" title="Mock exam and practice test results" action={<Scope period />} failsInPreview>
              {() => (hidden.has("results") ? <NotShared name={name} what="Mock and test results" /> : <ResultsTable report={report} record={record} linkId={link.id} />)}
            </DataSection>
            <AboutReport name={name} />
          </>
        ) : (
          <NoReportYet name={name} />
        )}
        <footer className="gd-rfoot">
          <p>
            Prepared from what {name} shares with you{view.asOf ? `, with records up to ${formatDay(view.asOf)}` : ""}. A printed or saved copy can’t be changed or withdrawn later.
          </p>
          <p>PapaCambridge · {PORTAL_NAME} · Prototype · Practice results, not official grades.</p>
        </footer>
      </article>
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** A period address that isn't one of the report periods: calm, with the way back. */
function NotAPeriod({ link }: { link: ChildLink }) {
  return (
    <div className="gd-center">
      <PageHead eyebrow={`${link.name} · ${link.board} · ${link.level}`} title="This report isn’t available" lede="It isn’t one of the report periods. Choose a period on Reports.">
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href={childHref(link.id, "reports")}>
            {link.name}’s reports
          </Link>
        </p>
      </PageHead>
    </div>
  );
}

/** S14: one period's printable report for one child. `periodId` comes from the address ("last-4-weeks"). */
export function PeriodReportPage({ linkId, periodId }: { linkId: string; periodId: string }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  const known = isPeriodId(periodId) ? PERIODS.find((spec) => spec.id === periodId)! : null;
  usePortalTitle(access.status === "ready" ? portalTitle(...(known ? [known.label] : []), "Reports", access.link.name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <Loading label="this report" />;
  if (!known) return <NotAPeriod link={access.link} />;
  // Keyed by child and period: nothing follows to another child or period.
  return <Report key={`${linkId}/${known.id}`} link={access.link} record={access.record} hidden={access.hidden} periodId={known.id} />;
}

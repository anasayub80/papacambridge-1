"use client";

import type { ChildLink, ChildRecord, ShareCategory } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { useId } from "react";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { portalTitle } from "./nav-config";
import {
  ACTIVITY_KINDS,
  ACTIVITY_LABELS,
  activityCountText,
  activityTotals,
  COURSE_STATE_LABELS,
  courses,
  studyWeeks,
  type CourseState,
  type DayState,
  type StudyWeek,
} from "./overview-model";
import { useParentUi } from "./parent-context";
import { CourseMeter, DataSection, FinishedNotShared, NotShared, PageHead, PracticeNote, SampleTag, SectionSkeleton, usePortalTitle, weekdayName } from "./parts";
import { finishedKindShown, hiddenFinishedSources } from "./sharing";

/*
 * Activity (S12), Phase 1D.4: which days a child studied, week by week, what they finished each week
 * by type, and the courses they follow. Days and weeks only: never a time of day, a duration, a
 * session or "online" (G22), and never what they read or searched. Every figure comes from the one
 * derivation model (overview-model.ts), so this week here is the overview's week. The record is
 * already scoped to what the student shares with this guardian (G21): study days ("days"), finished
 * activities ("finished") and courses ("completion") each read "Not shared" on their own.
 */

type Hidden = ReadonlySet<ShareCategory>;

const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const shortDay = (date: string) => SHORT.format(new Date(`${date}T00:00:00Z`));

/** "This week" or "30 Nov": the visible label; screen readers get the whole date. */
const weekShort = (week: StudyWeek) => (week.current ? "This week" : shortDay(week.start));
const weekLong = (week: StudyWeek) => `${week.current ? "This week, " : ""}week of ${formatDay(week.start)}`;

export const DAY_STATE_LABELS: Readonly<Record<DayState, string>> = { studied: "Studied", none: "No study", "no-data": "No data" };

const COURSE_STATE_TAGS: Readonly<Record<CourseState, string>> = { "not-started": "", "in-progress": " tag--accent", finished: " tag--green" };

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** "3 of 7 days", or "1 of 5 days with data" when some days have none. */
function weekDaysText(week: StudyWeek): string {
  return week.recorded === 7 ? `${week.studied} of 7 days` : `${week.studied} of ${days(week.recorded)} with data`;
}

/** A day's mark (decorative: its words sit beside it). Reports (1D.5) use the same marks. */
export function DayMark({ state }: { state: DayState }) {
  return <span className="gd-dm" data-state={state} aria-hidden="true" />;
}

/** Study days as a week-by-day table: each day reads Studied, No study or No data, in words as well as marks. */
function StudyDays({ weeks }: { weeks: readonly StudyWeek[] }) {
  const current = weeks[0]!;
  const total = weeks.reduce((sum, week) => sum + week.studied, 0);
  const sentence = [
    current.studied === 0 ? "No study recorded this week." : `Studied on ${days(current.studied)} this week.`,
    weeks.length > 1 ? `${total === 0 ? "No" : total} ${total === 1 ? "day" : "days"} with study in the ${weeks.length} weeks shown.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const columns = current.days.map((day) => day.date);
  return (
    <>
      <p className="gd-sentence">{sentence}</p>
      <div className="gd-dgrid">
        <table className="gd-dtable">
          <caption className="sr-only">Study days by week, Monday to Sunday, newest week first</caption>
          <thead>
            <tr>
              <th scope="col" className="gd-dtable__corner">
                <span className="sr-only">Week</span>
              </th>
              {columns.map((date) => (
                <th scope="col" key={date}>
                  <span aria-hidden="true">{weekdayName(date).slice(0, 1)}</span>
                  <span className="sr-only">{weekdayName(date)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.start} data-current={week.current || undefined}>
                <th scope="row">
                  <span className="gd-dtable__week" aria-hidden="true">
                    {weekShort(week)}
                  </span>
                  <span className="sr-only">{weekLong(week)}: </span>
                  <span className="gd-dtable__n">{weekDaysText(week)}</span>
                </th>
                {week.days.map((day) => (
                  <td key={day.date} data-state={day.state}>
                    <DayMark state={day.state} />
                    <span className="sr-only">{DAY_STATE_LABELS[day.state]}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="gd-legend" aria-label="Key">
        {(Object.keys(DAY_STATE_LABELS) as DayState[]).map((state) => (
          <li key={state}>
            <DayMark state={state} />
            {state === "none" ? "No study that day" : state === "no-data" ? "No data for that day" : "Studied that day"}
          </li>
        ))}
      </ul>
      <p className="gd-caption">
        Days only: never the time of day, how long, or whether they’re online. <SampleTag />
      </p>
      {weeks.length > 1 ? <WeeksNote /> : null}
    </>
  );
}

/**
 * Activities finished each week: this week by type, then every week as bars with a table. Only the kinds whose
 * own category is shared are counted; the others say "not shared" (owner decision, 18 Dec 2026).
 */
function Finished({ weeks, hidden, name }: { weeks: readonly StudyWeek[]; hidden: Hidden; name: string }) {
  const id = useId();
  const kinds = ACTIVITY_KINDS.filter((kind) => finishedKindShown(kind, hidden));
  const notShared = <FinishedNotShared name={name} sources={hiddenFinishedSources(hidden)} />;
  if (!kinds.length) return notShared;
  const current = weeks[0]!;
  const totals = activityTotals(weeks);
  const all = ACTIVITY_KINDS.reduce((sum, kind) => sum + totals[kind], 0);
  const activities = (count: number) => `${count} ${count === 1 ? "activity" : "activities"}`;
  const sentence = [
    current.total === 0 ? "Nothing finished this week." : `${activities(current.total)} finished this week.`,
    weeks.length > 1 ? `${all === 0 ? "None" : activities(all)} in the ${weeks.length} weeks shown.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const oldestFirst = [...weeks].reverse();
  const most = Math.max(1, ...weeks.map((week) => week.total));
  const summary = `Activities finished each week: ${oldestFirst.map((week) => `${weekLong(week)}, ${week.total}`).join("; ")}.`;
  return (
    <>
      <p className="gd-sentence">{sentence}</p>
      <dl className="gd-types" aria-label="Finished this week, by type">
        {kinds.map((kind) => (
          <div key={kind} className="gd-types__row" data-none={current.finished[kind] === 0 || undefined}>
            <dt>{ACTIVITY_LABELS[kind].type}</dt>
            <dd>{current.finished[kind] ? activityCountText(kind, current.finished[kind]) : "None this week"}</dd>
          </div>
        ))}
      </dl>
      {weeks.length > 1 ? (
        <figure className="gd-chart" aria-labelledby={`${id}-t`}>
          <figcaption className="gd-chart__title" id={`${id}-t`}>
            Activities finished each week
          </figcaption>
          <div className="gd-chart__plot" role="img" aria-label={summary}>
            {oldestFirst.map((week) => (
              <div key={week.start} className="gd-chart__col" aria-hidden="true" data-current={week.current || undefined}>
                <span className="gd-chart__n">{week.total}</span>
                <span className="gd-chart__track">
                  {week.total ? <span className="gd-chart__bar" style={{ height: `${(week.total / most) * 100}%` }} /> : <span className="gd-chart__none" />}
                </span>
                <span className="gd-chart__x">{weekShort(week)}</span>
              </div>
            ))}
          </div>
          <details className="gd-chart__table">
            <summary>Show as a table</summary>
            <div className="gd-tablewrap" role="region" aria-label="Activities finished each week, by type" tabIndex={0} data-scrolls="">
              <table>
                <caption className="sr-only">Activities finished each week, by type, newest week first</caption>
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
                  {weeks.map((week) => (
                    <tr key={week.start}>
                      <th scope="row">{week.current ? "This week" : `Week of ${formatDay(week.start)}`}</th>
                      {kinds.map((kind) => (
                        <td key={kind}>{week.finished[kind]}</td>
                      ))}
                      <td>{week.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </figure>
      ) : null}
      {notShared}
      <p className="gd-caption">
        Counts by week, never by time of day. <SampleTag />
      </p>
      {weeks.length > 1 ? <WeeksNote /> : null}
    </>
  );
}

/** Says the earlier weeks are sample records, wherever they show. */
function WeeksNote() {
  const { view } = useParentUi();
  return view.weeksNote ? <p className="gd-caption gd-caption--note">{view.weeksNote}</p> : null;
}

function Courses({ record, name }: { record: ChildRecord | null; name: string }) {
  const rows = record ? courses(record) : [];
  if (!rows.length) return <p className="gd-empty">{name} isn’t following a course yet.</p>;
  return (
    <ul className="gd-rows">
      {rows.map((row) => (
        <li key={row.code} className="gd-course">
          <div className="gd-course__top">
            <h3 className="gd-course__name">
              {row.subject} <span className="gd-subj__code">{row.code}</span> course
            </h3>
            <span className={`tag${COURSE_STATE_TAGS[row.state]}`} data-state={row.state}>
              {COURSE_STATE_LABELS[row.state]}
            </span>
          </div>
          <p className="gd-course__meter">
            <CourseMeter course={row.course} />
          </p>
        </li>
      ))}
    </ul>
  );
}

function AboutActivity({ name }: { name: string }) {
  return (
    <details className="gd-more">
      <summary>About these figures</summary>
      <dl className="gd-about">
        <div>
          <dt>Study days</dt>
          <dd>A day counts when {name} practised or finished something on PapaCambridge that day. You never see the time of day, how long, or whether they’re online.</dd>
        </div>
        <div>
          <dt>No study and No data</dt>
          <dd>No study: the day is recorded and nothing was studied. No data: there is no record for that day, for example before their records here begin, so nothing can be said about it.</dd>
        </div>
        <div>
          <dt>Activities</dt>
          <dd>
            One activity is a set of multiple-choice or written questions marked, a mock or practice test finished, a video watched or a topic note completed. Counts show effort, not how
            well it went.
          </dd>
        </div>
        <div>
          <dt>Courses</dt>
          <dd>A lesson counts as watched once most of it has played. Where a course’s number of lessons isn’t available, only the lessons watched are shown.</dd>
        </div>
      </dl>
    </details>
  );
}

function NoStudyYet({ name }: { name: string }) {
  return (
    <div className="state gd-nostudy">
      <p className="state__title">No study recorded yet</p>
      <p>When {name} studies on PapaCambridge, you’ll see which days they studied and what they finished here, week by week.</p>
    </div>
  );
}

function Activity({ link, record, hidden }: { link: ChildLink; record: ChildRecord | null; hidden: Hidden }) {
  const { view } = useParentUi();
  const weeks = record ? studyWeeks(record, view.asOf) : [];
  return (
    <div className="gd-activity">
      <PageHead
        eyebrow={`${link.name} · ${link.board} · ${link.level}`}
        title="Activity"
        tags={<SampleTag />}
        lede={`Which days ${link.name} studied and what they finished, week by week. Never the time of day or how long.`}
      />
      <DataSection id="gd-adays" title="Study days" skeletonRows={2}>
        {() => (hidden.has("days") ? <NotShared name={link.name} what="Study days" /> : weeks.length ? <StudyDays weeks={weeks} /> : <NoStudyYet name={link.name} />)}
      </DataSection>
      <DataSection id="gd-afinished" title="Finished each week" failsInPreview>
        {() =>
          hidden.has("finished") ? (
            <NotShared name={link.name} what="What they finished" />
          ) : weeks.length ? (
            <Finished weeks={weeks} hidden={hidden} name={link.name} />
          ) : (
            <p className="gd-empty">Nothing finished yet.</p>
          )
        }
      </DataSection>
      <DataSection id="gd-acourses" title="Courses in progress" skeletonRows={1}>
        {() => (hidden.has("completion") ? <NotShared name={link.name} what="Course progress" /> : <Courses record={record} name={link.name} />)}
      </DataSection>
      {record ? <AboutActivity name={link.name} /> : null}
      <PracticeNote>{view.note ? <span className="gd-note__sample">{view.note}</span> : null}</PracticeNote>
    </div>
  );
}

/** S12: one child's study activity by day and week (1D.1 §8, G22). */
export function ChildActivity({ linkId }: { linkId: string }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  usePortalTitle(access.status === "ready" ? portalTitle("Activity", access.link.name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") {
    return (
      <div className="gd-activity" aria-busy="true">
        <ChildHeadSkeleton />
        <SectionSkeleton rows={3} label="activity" />
      </div>
    );
  }
  return <Activity link={access.link} record={access.record} hidden={access.hidden} />;
}

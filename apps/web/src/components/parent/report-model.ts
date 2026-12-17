import type { ChildRecord, ResultRecord, ShareCategory } from "@/data/parent/model";
import { addDays, compareDates, type IsoDate } from "@/lib/calendar-date";
import {
  ACTIVITY_KINDS,
  activityTotals,
  inPeriod,
  periodFor,
  progressSummary,
  resultsNewestFirst,
  studyWeeks,
  subjectView,
  type ActivityCounts,
  type Period,
  type PeriodId,
  type ProgressSummary,
  type StudyWeek,
  type SubjectView,
} from "./overview-model";

/*
 * Reports (S13 and S14, Phase 1D.5): one period's summary, put together only from the derivations
 * the overview, Progress, Activity and Results already use (overview-model.ts), on the same scoped
 * record, so a report says exactly what those pages say for the same weeks (tested). Nothing here
 * scores, averages or ranks.
 *
 * Two kinds of figures are kept apart:
 * - "So far": practice categories, questions marked by source, topics that may need practice and
 *   course, video and note completion are the record's current totals. No history of them exists,
 *   so a report never presents them as the period's, or as how things stood earlier.
 * - "In this period": study days, finished activities and results, from the weeks of the period.
 *
 * A week or day the record has nothing for is "no records", never no study or a zero, and the report
 * names the gap. Which days have records is told only through what the student shares: study days
 * give it by day, finished activities by week; with neither, it isn't shown at all.
 */

/** One week of a period: one the record holds, or one it holds nothing for. */
export type ReportWeek = { readonly kind: "recorded"; readonly week: StudyWeek } | { readonly kind: "no-records"; readonly start: IsoDate };

export interface DayRange {
  readonly from: IsoDate;
  readonly to: IsoDate;
}

export interface Coverage {
  /** False when neither study days nor finished activities are shared: the report can't say which days have records. */
  readonly known: boolean;
  /** Days of the period up to the last day the sample reaches. */
  readonly days: number;
  /** Of those, days the record holds. */
  readonly recorded: number;
  /** Runs of days with no records, oldest first. */
  readonly gaps: readonly DayRange[];
}

export interface PeriodReport {
  readonly period: Period;
  /** The last day covered: the period's Sunday, or the sample's last day if sooner. */
  readonly through: IsoDate;
  readonly coverage: Coverage;
  /** Every week of the period, newest first. */
  readonly weeks: readonly ReportWeek[];
  /** Days with study, and days with records, over the weeks the record holds. */
  readonly studied: number;
  readonly recordedDays: number;
  /** Activities finished in the weeks the record holds, by type and in all. */
  readonly finished: ActivityCounts;
  readonly finishedTotal: number;
  /** Mock and test results whose day falls in the period, newest first. */
  readonly results: readonly ResultRecord[];
  /** So far: the record's current practice totals and subjects, the same as Progress. */
  readonly progress: ProgressSummary;
  readonly subjects: readonly SubjectView[];
}

const later = (a: IsoDate, b: string | null): IsoDate => (b && compareDates(b, a) < 0 ? (b as IsoDate) : a);

/** The period's weeks, newest first, each with the record's study week or "no records". */
function reportWeeks(record: ChildRecord, period: Period, asOf: string | null): ReportWeek[] {
  const held = new Map(studyWeeks(record, asOf).map((week) => [week.start as string, week]));
  return period.weeks.map((start) => {
    const week = held.get(start);
    return week ? { kind: "recorded" as const, week } : { kind: "no-records" as const, start };
  });
}

/**
 * Which days of the period have records. A day before the record's first day (`since`, sent with
 * study days) or in a week the record doesn't hold has none. Days after `asOf` haven't happened in
 * the sample and are left out of the period, not counted as missing.
 */
export function coverage(record: ChildRecord, period: Period, asOf: string | null, hidden: ReadonlySet<ShareCategory>): Coverage {
  const known = !hidden.has("days") || !hidden.has("finished");
  const days: { date: IsoDate; recorded: boolean }[] = [];
  for (const item of [...reportWeeks(record, period, asOf)].reverse()) {
    for (let index = 0; index < 7; index += 1) {
      const date = addDays(item.kind === "recorded" ? item.week.start : item.start, index);
      if (asOf && compareDates(date, asOf) > 0) continue;
      const state = item.kind === "recorded" ? item.week.days[index]!.state : "no-data";
      days.push({ date, recorded: state !== "no-data" });
    }
  }
  if (!known) return { known, days: days.length, recorded: 0, gaps: [] };
  const gaps: { from: IsoDate; to: IsoDate }[] = [];
  for (const day of days) {
    if (day.recorded) continue;
    const last = gaps[gaps.length - 1];
    if (last && addDays(last.to, 1) === day.date) last.to = day.date;
    else gaps.push({ from: day.date, to: day.date });
  }
  return { known, days: days.length, recorded: days.filter((day) => day.recorded).length, gaps };
}

/**
 * One period's report from the scoped record. `asOf` is the sample's last day, as Activity uses it.
 * Every figure is one the pages already show: the weeks are Activity's (`studyWeeks`), the totals
 * its `activityTotals`, the results the Results page's for the same period, and the "so far"
 * figures Progress's.
 */
export function periodReport(record: ChildRecord, id: PeriodId, asOf: string | null, hidden: ReadonlySet<ShareCategory>): PeriodReport {
  const period = periodFor(id, record.week.start);
  const weeks = reportWeeks(record, period, asOf);
  const recorded = weeks.flatMap((item) => (item.kind === "recorded" ? [item.week] : []));
  const finished = activityTotals(recorded);
  return {
    period,
    through: later(period.end, asOf),
    coverage: coverage(record, period, asOf, hidden),
    weeks,
    studied: recorded.reduce((sum, week) => sum + week.studied, 0),
    recordedDays: recorded.reduce((sum, week) => sum + week.recorded, 0),
    finished,
    finishedTotal: ACTIVITY_KINDS.reduce((sum, kind) => sum + finished[kind], 0),
    results: resultsNewestFirst(record.results).filter((result) => inPeriod(result.day, period)),
    progress: progressSummary(record),
    subjects: record.subjects.map(subjectView),
  };
}

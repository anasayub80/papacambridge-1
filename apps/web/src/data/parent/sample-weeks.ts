import { isoDate as d } from "@/lib/calendar-date";
import type { EarlierWeek } from "./model";

/*
 * Synthetic earlier weeks for the Parent / Guardian Portal prototype's Activity page (Phase 1D.4).
 * Deterministic, made-up records, written out here: never generated at runtime and never read or
 * derived from a learner store. Loaded only with the sample family (`PC_FIXTURES === "1"`, through
 * components/parent/family.ts), so a default build and a prototype build without fixtures leave
 * them out (`pnpm check:fixtures-bundle`). Labelled "Sample" wherever they show.
 *
 * Each week runs Monday to Sunday, newest first, the Monday before the one above it. A week holds
 * only the days with any study and how many activities of each kind were finished: no times of day,
 * durations, sessions or titles (G22). Each week's mocks and tests are the sample results that fall in
 * it (tested): Aisha's Electricity and magnetism test on 3 December (1D.5), her first Physics Paper 2
 * mock on 26 November and first Stoichiometry test on 4 November; Leo's first Mathematics Paper 1
 * mock on 21 November.
 */

export const SAMPLE_WEEKS_NOTE = "Sample weeks: earlier study days and finished activities are made up.";

export const AISHA_EARLIER: readonly EarlierWeek[] = [
  {
    start: d("2026-11-30"),
    studied: [d("2026-11-30"), d("2026-12-02"), d("2026-12-03"), d("2026-12-05")],
    finished: { mcq: 3, questions: 2, test: 1, video: 2, note: 1 },
  },
  {
    start: d("2026-11-23"),
    studied: [d("2026-11-24"), d("2026-11-26"), d("2026-11-28")],
    finished: { mock: 1, mcq: 2, questions: 1, video: 1 },
  },
  // A week with no study: every day reads "No study", never "No data".
  { start: d("2026-11-16"), studied: [], finished: {} },
  {
    start: d("2026-11-09"),
    studied: [d("2026-11-10"), d("2026-11-12")],
    finished: { mcq: 1, video: 1, note: 1 },
  },
  {
    start: d("2026-11-02"),
    studied: [d("2026-11-04"), d("2026-11-07")],
    finished: { questions: 1, test: 1, video: 1 },
  },
];

export const LEO_EARLIER: readonly EarlierWeek[] = [
  {
    start: d("2026-11-30"),
    studied: [d("2026-12-01"), d("2026-12-04"), d("2026-12-06")],
    finished: { mcq: 2, questions: 1, video: 1 },
  },
  {
    start: d("2026-11-23"),
    studied: [d("2026-11-25"), d("2026-11-28")],
    finished: { mcq: 1, questions: 1, note: 1 },
  },
  {
    start: d("2026-11-16"),
    studied: [d("2026-11-19"), d("2026-11-21")],
    finished: { mock: 1, mcq: 1 },
  },
];

/**
 * Noor's study is recorded from Wednesday 25 November (`since` in her record), so the Monday and
 * Tuesday of that week have no data, unlike a day with no study.
 */
export const NOOR_EARLIER: readonly EarlierWeek[] = [
  {
    start: d("2026-11-30"),
    studied: [d("2026-12-02"), d("2026-12-05")],
    finished: { mcq: 1, video: 1, note: 1 },
  },
  {
    start: d("2026-11-23"),
    studied: [d("2026-11-26")],
    finished: { mcq: 1, questions: 1 },
  },
];

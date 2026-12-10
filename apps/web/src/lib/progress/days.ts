import { addDays, parseIsoDate, type IsoDate } from "@/lib/calendar-date";

/*
 * Days for progress and the study planner (Phase 1B.9). Convention: "today", a task's day and the
 * day an answer was given are the student's local calendar day on this device; everything stored is
 * a plain ISO day string ("2027-05-14") or an instant in milliseconds, and day arithmetic runs on the
 * day strings in UTC (`lib/calendar-date`), so it never shifts with daylight saving. Exam dates are
 * day strings with no time or zone: an exam "on 14 May" is on 14 May wherever the student is.
 */

const pad = (value: number) => String(value).padStart(2, "0");

/** The local calendar day of an instant. */
export function localDay(ms: number): IsoDate {
  const date = new Date(ms);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` as IsoDate;
}

/** Local midnight at the start of a day, as an instant. */
export function dayStart(day: string): number {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return new Date(year, month - 1, date).getTime();
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayOf(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** The Monday of the week holding `day` (weeks run Monday to Sunday). */
export function weekStart(day: string): IsoDate {
  return addDays(day, -weekdayOf(day));
}

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** The 7 days of the week starting on `monday`. */
export function weekDays(monday: string): IsoDate[] {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** A day string from a URL or a form, or null. */
export function dayParam(value: string | null | undefined): IsoDate | null {
  return parseIsoDate(value ?? null);
}

const WEEKDAY_FORMAT = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const SHORT_WEEKDAY_FORMAT = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "Monday 14 June" (fixed locale; no year). */
export function formatWeekday(day: string): string {
  return WEEKDAY_FORMAT.format(new Date(`${day}T00:00:00Z`));
}

/** "Mon 14 Jun". */
export function formatShortWeekday(day: string): string {
  return SHORT_WEEKDAY_FORMAT.format(new Date(`${day}T00:00:00Z`));
}

/** "45 min", "1 h", "1 h 30 min". */
export function formatMinutes(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Long form for screen readers and sentences: "1 hour 30 minutes". */
export function minutesInWords(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  const h = hours ? `${hours} hour${hours === 1 ? "" : "s"}` : "";
  const m = rest || !hours ? `${rest} minute${rest === 1 ? "" : "s"}` : "";
  return [h, m].filter(Boolean).join(" ");
}

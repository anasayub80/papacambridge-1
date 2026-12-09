/*
 * Calendar dates as ISO 8601 day strings ("2027-06-30"), validated strictly (Phase 1B.2).
 *
 * A calendar date has no time or time zone: "access until 30 June 2027" names a day, not an instant.
 * Values are always `YYYY-MM-DD` with a real month and a day that exists in that month (leap years
 * included), so "2027-06-31", "2027-02-29", "2027-6-30" and "2027-06-30T00:00" are all rejected.
 * Arithmetic counts whole calendar days in UTC, so the result never depends on the device's zone.
 */

declare const isoDateBrand: unique symbol;
/** A string checked by `parseIsoDate`. */
export type IsoDate = string & { readonly [isoDateBrand]: true };

const SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Days in a month (1–12): June has 30, February 28 or 29. */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** The date if `value` is a real calendar day in `YYYY-MM-DD` form (years 2000–2099), else null. */
export function parseIsoDate(value: unknown): IsoDate | null {
  if (typeof value !== "string") return null;
  const match = SHAPE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2099) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return value as IsoDate;
}

export function isIsoDate(value: unknown): value is IsoDate {
  return parseIsoDate(value) !== null;
}

/** Like `parseIsoDate`, but throws: for configuration that must never be wrong. */
export function isoDate(value: string): IsoDate {
  const date = parseIsoDate(value);
  if (!date) throw new Error(`Not a valid calendar date: ${JSON.stringify(value)}`);
  return date;
}

const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** The calendar day `days` later (or earlier). */
export function addDays(date: string, days: number): IsoDate {
  return new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10) as IsoDate;
}

/** -1, 0 or 1. ISO day strings also sort correctly as plain strings. */
export function compareDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SHORT_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "30 June 2027": fixed locale and zone, so the server and the browser always agree. */
export function formatDay(date: string): string {
  return DAY_FORMAT.format(new Date(toUtc(date)));
}

/** "30 Jun 2027", for tight spaces (the sidebar). */
export function formatShortDay(date: string): string {
  return SHORT_FORMAT.format(new Date(toUtc(date)));
}

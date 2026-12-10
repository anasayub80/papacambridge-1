import type { BoardSlug } from "./boards";
import { PRO_BENEFIT_IDS, type ProBenefitId } from "./pro-benefit-ids";
import { compareDates, daysBetween, formatDay, parseIsoDate, type IsoDate } from "@/lib/calendar-date";

/*
 * PapaCambridge Pro session packages (Phase 1B.2). EVERYTHING HERE IS A SYNTHETIC SAMPLE.
 *
 * Confirmed (owner, 9 Dec 2026, PRODUCT §2): Pro is an exam-session pass. A student pays once and
 * has access until the calendar date configured for the package they chose. The purchase date
 * never sets or extends that date (a June pass bought in December, January or May ends on the same
 * June day), nothing is added in months, nothing renews and nothing is charged again.
 *
 * Not decided: which packages exist, their dates, prices and currency, board coverage, overlap,
 * upgrade pricing, early repurchase, stacking and refunds. The fixtures below only make the
 * interface reviewable; Phase 1C adds the admin screens that configure real packages, and the
 * server enforces access in Phase 5 (BLUEPRINT). Nothing in the app reads these to allow or block.
 */

/* ---------- Fixed prototype clock ---------- */

/** The prototype's "today". Screens and tests never read the device clock, so every screenshot
 *  shows the same days. Real access is decided on the server clock (BLUEPRINT §3). */
export const SAMPLE_TODAY: IsoDate = "2026-12-08" as IsoDate;

/**
 * When access ends. The displayed final day is included: "Access until 30 June 2027" means the
 * whole of 30 June. The prototype counts whole calendar days in UTC; the production cut-off time
 * zone (whose midnight ends that day) is configurable and needs owner approval.
 */
export const ACCESS_CUTOFF = {
  finalDayIncluded: true,
  prototypeTimeZone: "UTC",
  /** Not decided: e.g. the board's or the student's time zone. `null` until approved. */
  productionTimeZone: null as string | null,
} as const;

/** Proposed, not decided: how many days of access are left when the "ends soon" notice appears. */
export const EXPIRY_NOTICE_DAYS = 7;

/* ---------- Package configuration ---------- */

export type PackageStatus = "published" | "withdrawn";

/** What a package configuration holds. Dates are ISO calendar days; `sales` is inclusive. */
export interface PackageConfig {
  /** Stable id, never reused: carts, orders and passes refer to it. */
  readonly id: string;
  /** "June 2027 session". */
  readonly name: string;
  /** "June 2027": cart artwork and other tight spaces. */
  readonly shortName: string;
  /** The exam session it is for: the board-neutral label and year. */
  readonly session: { readonly label: string; readonly year: number };
  /** First and last day it can be bought. */
  readonly sales: { readonly from: string; readonly until: string };
  /** The last day of access (included). The same for every purchase of this package. */
  readonly accessUntil: string;
  /** A configured price, when one is approved. Every fixture is `null`: no price is decided. */
  readonly price: { readonly amountMinor: number; readonly currency: string } | null;
  /** The Pro benefits it includes (the four core benefits, PRO_BENEFITS). */
  readonly features: readonly ProBenefitId[];
  /** Boards (and optionally qualifications) it covers; `null` while coverage is not decided. */
  readonly coverage: { readonly boards: readonly BoardSlug[]; readonly qualifications?: readonly string[] } | null;
  /** Published packages follow their sales window; a withdrawn one is never sold. */
  readonly status: PackageStatus;
}

/** A validated package: its dates are checked calendar days. */
export interface ProSessionPackage extends PackageConfig {
  readonly sales: { readonly from: IsoDate; readonly until: IsoDate };
  readonly accessUntil: IsoDate;
}

const ID_PATTERN = /^pro-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Every problem with a package configuration, in words; empty when it is valid. */
export function validatePackage(config: PackageConfig): string[] {
  const errors: string[] = [];
  const at = (field: string) => `${config.id || "(no id)"}: ${field}`;
  if (!ID_PATTERN.test(config.id) || config.id.length > 40) errors.push(at("id must look like pro-2027-06"));
  if (!config.name.trim()) errors.push(at("name is empty"));
  if (!config.shortName.trim()) errors.push(at("short name is empty"));
  if (!config.session.label.trim()) errors.push(at("session label is empty"));
  if (!Number.isInteger(config.session.year) || config.session.year < 2000 || config.session.year > 2099) {
    errors.push(at("session year is not a year"));
  }
  const from = parseIsoDate(config.sales.from);
  const until = parseIsoDate(config.sales.until);
  const access = parseIsoDate(config.accessUntil);
  if (!from) errors.push(at(`sales start ${JSON.stringify(config.sales.from)} is not a calendar date`));
  if (!until) errors.push(at(`sales end ${JSON.stringify(config.sales.until)} is not a calendar date`));
  if (!access) errors.push(at(`access end ${JSON.stringify(config.accessUntil)} is not a calendar date`));
  if (from && until && compareDates(from, until) > 0) errors.push(at("sales end before they start"));
  if (until && access && compareDates(until, access) > 0) errors.push(at("sales continue after access has ended"));
  if (config.price) {
    if (!Number.isInteger(config.price.amountMinor) || config.price.amountMinor < 0) errors.push(at("price is not a whole amount"));
    if (!/^[A-Z]{3}$/.test(config.price.currency)) errors.push(at("currency is not an ISO 4217 code"));
  }
  if (config.features.length === 0) errors.push(at("includes no Pro benefit"));
  for (const feature of config.features) {
    if (!PRO_BENEFIT_IDS.includes(feature)) errors.push(at(`unknown Pro benefit ${JSON.stringify(feature)}`));
  }
  if (config.coverage && config.coverage.boards.length === 0) errors.push(at("coverage lists no board"));
  if (config.status !== "published" && config.status !== "withdrawn") errors.push(at("unknown status"));
  return errors;
}

/** Validates a list of packages and fails closed: one bad or duplicate package stops everything. */
export function definePackages(configs: readonly PackageConfig[]): readonly ProSessionPackage[] {
  const errors = configs.flatMap(validatePackage);
  const ids = configs.map((config) => config.id);
  for (const id of new Set(ids)) if (ids.filter((other) => other === id).length > 1) errors.push(`${id}: duplicate id`);
  if (errors.length) throw new Error(`Invalid Pro session packages:\n${errors.join("\n")}`);
  return configs as readonly ProSessionPackage[];
}

const ALL_BENEFITS: readonly ProBenefitId[] = PRO_BENEFIT_IDS;

/**
 * Sample packages (illustrative dates, not an offer): two that ended their sales, two on sale and
 * one not on sale yet, relative to SAMPLE_TODAY. Board-neutral session names; no prices.
 */
export const PRO_PACKAGES: readonly ProSessionPackage[] = definePackages([
  {
    id: "pro-2026-06",
    name: "June 2026 session",
    shortName: "June 2026",
    session: { label: "May/June", year: 2026 },
    sales: { from: "2025-12-01", until: "2026-06-15" },
    accessUntil: "2026-06-30",
    price: null,
    features: ALL_BENEFITS,
    coverage: null,
    status: "published",
  },
  {
    id: "pro-2026-11",
    name: "November 2026 session",
    shortName: "November 2026",
    session: { label: "October/November", year: 2026 },
    sales: { from: "2026-05-01", until: "2026-11-15" },
    accessUntil: "2026-12-14",
    price: null,
    features: ALL_BENEFITS,
    coverage: null,
    status: "published",
  },
  {
    id: "pro-2027-06",
    name: "June 2027 session",
    shortName: "June 2027",
    session: { label: "May/June", year: 2027 },
    sales: { from: "2026-09-01", until: "2027-06-15" },
    accessUntil: "2027-06-30",
    price: null,
    features: ALL_BENEFITS,
    coverage: null,
    status: "published",
  },
  {
    id: "pro-2027-11",
    name: "November 2027 session",
    shortName: "November 2027",
    session: { label: "October/November", year: 2027 },
    sales: { from: "2026-12-01", until: "2027-11-15" },
    accessUntil: "2027-12-31",
    price: null,
    features: ALL_BENEFITS,
    coverage: null,
    status: "published",
  },
  {
    id: "pro-2028-06",
    name: "June 2028 session",
    shortName: "June 2028",
    session: { label: "May/June", year: 2028 },
    sales: { from: "2027-07-01", until: "2028-06-15" },
    accessUntil: "2028-06-30",
    price: null,
    features: ALL_BENEFITS,
    coverage: null,
    status: "published",
  },
]);

export function getPackage(id: unknown): ProSessionPackage | null {
  return typeof id === "string" ? (PRO_PACKAGES.find((pkg) => pkg.id === id) ?? null) : null;
}

export function isPackageId(value: unknown): value is string {
  return getPackage(value) !== null;
}

/* ---------- Availability and purchase ---------- */

export type PackageAvailability = "upcoming" | "on-sale" | "sales-ended" | "access-ended" | "withdrawn";

export const AVAILABILITY_LABELS: Readonly<Record<PackageAvailability, string>> = {
  upcoming: "Not on sale yet",
  "on-sale": "On sale",
  "sales-ended": "No longer on sale",
  "access-ended": "No longer on sale",
  withdrawn: "Not available",
};

/** Where a package stands on a given day. An ended package can never be on sale. */
export function packageAvailability(pkg: ProSessionPackage, today: string = SAMPLE_TODAY): PackageAvailability {
  if (pkg.status === "withdrawn") return "withdrawn";
  if (compareDates(today, pkg.accessUntil) > 0) return "access-ended";
  if (compareDates(today, pkg.sales.from) < 0) return "upcoming";
  if (compareDates(today, pkg.sales.until) > 0) return "sales-ended";
  return "on-sale";
}

export function isOnSale(pkg: ProSessionPackage, today: string = SAMPLE_TODAY): boolean {
  return packageAvailability(pkg, today) === "on-sale";
}

/** Why a package can't be bought on a day, in words (null when it can). */
export function unavailableReason(pkg: ProSessionPackage, today: string = SAMPLE_TODAY): string | null {
  switch (packageAvailability(pkg, today)) {
    case "on-sale":
      return null;
    case "upcoming":
      return `On sale from ${formatDay(pkg.sales.from)}.`;
    case "sales-ended":
      return `Sales ended on ${formatDay(pkg.sales.until)}.`;
    case "access-ended":
      return `Its access ended on ${formatDay(pkg.accessUntil)}.`;
    case "withdrawn":
      return "This package is not offered.";
  }
}

/** Packages that can be bought on a day, soonest access end first. */
export function purchasablePackages(today: string = SAMPLE_TODAY): readonly ProSessionPackage[] {
  return PRO_PACKAGES.filter((pkg) => isOnSale(pkg, today)).sort((a, b) => compareDates(a.accessUntil, b.accessUntil));
}

/** The first package on sale: selected by default, never promoted over another. */
export function defaultPackage(today: string = SAMPLE_TODAY): ProSessionPackage | null {
  return purchasablePackages(today)[0] ?? null;
}

/**
 * The access a purchase on `purchaseDate` would give: from that day to the package's configured
 * last day, whatever the purchase day. Null when the package can't be bought that day (not on
 * sale yet, sales over, access already ended, withdrawn) or the date isn't a calendar day.
 */
export function accessForPurchase(
  pkg: ProSessionPackage,
  purchaseDate: string,
): { readonly start: IsoDate; readonly lastDay: IsoDate } | null {
  const day = parseIsoDate(purchaseDate);
  if (!day || !isOnSale(pkg, day)) return null;
  return { start: day, lastDay: pkg.accessUntil };
}

/* ---------- A student's pass (sample) ---------- */

export type AccessStateId = "free" | "active" | "expiring" | "expired";

/** A bought pass: which package and the day it was bought. Its end always comes from the package. */
export interface SessionPass {
  readonly packageId: string;
  readonly purchasedOn: IsoDate;
}

/** Deterministic sample passes for the four access states, relative to SAMPLE_TODAY. */
export const SAMPLE_PASSES: Readonly<Record<AccessStateId, SessionPass | null>> = {
  free: null,
  active: { packageId: "pro-2027-06", purchasedOn: "2026-11-20" as IsoDate },
  expiring: { packageId: "pro-2026-11", purchasedOn: "2026-10-01" as IsoDate },
  expired: { packageId: "pro-2026-06", purchasedOn: "2026-02-10" as IsoDate },
};

/**
 * Earlier sample passes for each state (1B.10E), newest first: what "Previous passes" lists. They
 * never overlap the current pass (overlaps are not decided), and a Free student has none.
 */
export const SAMPLE_PASS_HISTORY: Readonly<Record<AccessStateId, readonly SessionPass[]>> = {
  free: [],
  active: [SAMPLE_PASSES.expired!],
  expiring: [SAMPLE_PASSES.expired!],
  expired: [],
};

/** Every sample pass a state has: the current one (if any), then earlier ones. */
export function samplePassesFor(state: AccessStateId): readonly SessionPass[] {
  const current = SAMPLE_PASSES[state];
  return current ? [current, ...SAMPLE_PASS_HISTORY[state]] : SAMPLE_PASS_HISTORY[state];
}

export const ACCESS_STATE_LABELS: Readonly<Record<AccessStateId, string>> = {
  free: "Free",
  active: "Active Pro",
  expiring: "Ending soon",
  expired: "Expired",
};

export interface AccessInfo {
  readonly state: AccessStateId;
  readonly pkg: ProSessionPackage | null;
  /** The day access started (the purchase day). */
  readonly start: IsoDate | null;
  /** The last day of access, included (the package's configured date). */
  readonly lastDay: IsoDate | null;
  /** Days of access left, today and the last day included; 0 once it has ended. */
  readonly daysLeft: number;
  /** Days since the last day of access (0 while it runs). */
  readonly daysSinceEnd: number;
  /** Share of the pass already used, 0–1. */
  readonly elapsed: number;
  /** Days of access the pass gives in all. */
  readonly total: number;
}

const FREE: AccessInfo = { state: "free", pkg: null, start: null, lastDay: null, daysLeft: 0, daysSinceEnd: 0, elapsed: 0, total: 0 };

/**
 * What a pass looks like on a given day. Display only: it grants and blocks nothing. A pass whose
 * package is unknown reads as Free (fail closed). On the last day the pass is still active ("1 day
 * left"); the next day it has ended.
 */
export function describeAccess(pass: SessionPass | null, today: string = SAMPLE_TODAY): AccessInfo {
  const pkg = pass ? getPackage(pass.packageId) : null;
  if (!pass || !pkg) return FREE;
  const lastDay = pkg.accessUntil;
  const total = Math.max(1, daysBetween(pass.purchasedOn, lastDay) + 1);
  const daysLeft = Math.max(0, daysBetween(today, lastDay) + 1);
  const elapsed = Math.min(1, Math.max(0, daysBetween(pass.purchasedOn, today) / total));
  const state: AccessStateId = daysLeft === 0 ? "expired" : daysLeft <= EXPIRY_NOTICE_DAYS ? "expiring" : "active";
  return { state, pkg, start: pass.purchasedOn, lastDay, daysLeft, daysSinceEnd: Math.max(0, daysBetween(lastDay, today)), elapsed, total };
}

/** Pro features show as included only while a pass runs (expiring included). */
export function hasProAccess(state: AccessStateId): boolean {
  return state === "active" || state === "expiring";
}

/* ---------- Words ---------- */

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "205 days left" / "Last day of access" (the final day is included). */
export function daysLeftText(daysLeft: number): string {
  return daysLeft === 1 ? "Last day of access" : `${plural(daysLeft, "day")} left`;
}

/** "Access until 30 June 2027". */
export function accessUntilText(pkg: Pick<ProSessionPackage, "accessUntil">): string {
  return `Access until ${formatDay(pkg.accessUntil)}`;
}

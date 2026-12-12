import { formatDay, isoDate, type IsoDate } from "@/lib/calendar-date";

/*
 * Plans (owner, 12 Dec 2026): Basic, Pro and Premium with the owner's final prices and inclusions,
 * every plan covering all 7 subjects with full access until 30 June 2027. The pricing page renders
 * every card, tab and table row from this file, so names, prices, the access date, the payment line,
 * descriptions and feature lists change here and nowhere else.
 *
 * UI only. Nothing here sells, grants, checks or blocks anything: the learner portal's access rules
 * stay in `learner-access.ts` and the current Pro pass in `pro-sessions.ts`. Plans are one-time passes
 * (owner, 12 Dec 2026): the page never shows a billing period, renewal or subscription. Descriptions and highlight text
 * are drafts until the owner sends final copy.
 */

export const PRICING_PATH = "/pricing";

/**
 * What the site calls the access a student buys (owner, 12 Dec 2026: "Student Plans" replace "Pro" in the
 * header, and "an active Pro plan" becomes "an active Student Plan"). "Pro" now means the Pro plan only.
 */
export const STUDENT_PLAN = "Student Plan";
export const STUDENT_PLANS = "Student Plans";

/** ISO 4217: prices are in US dollars (owner, 12 Dec 2026). */
export const PRICING_CURRENCY = "USD";

/** The last day of access for every plan, that day included (owner, 12 Dec 2026). */
export const PRICING_ACCESS_UNTIL: IsoDate = isoDate("2027-06-30");

/** What every plan covers, shown on each card and in the comparison. */
export const PRICING_COVERAGE = "All 7 subjects included";

/**
 * Every plan is a one-time pass (owner, 12 Dec 2026): one payment, access until the day above, and
 * no automatic renewal. Shown under each price.
 */
export const PRICING_PAYMENT = "One-time payment · no automatic renewal";

/** The same rule said once in full, under the comparison table. */
export const PRICING_PAYMENT_NOTE = `Every plan is a one-time payment. Access lasts until ${formatDay(PRICING_ACCESS_UNTIL)} and does not renew automatically.`;

export type PricingTierId = "basic" | "pro" | "premium";

/** Tiers are cumulative in this order: each one includes everything in the tiers before it. */
export const TIER_ORDER: readonly PricingTierId[] = ["basic", "pro", "premium"];

export type PricingFeatureId =
  | "subjects"
  | "access"
  | "notes"
  | "flash-reveal"
  | "crash-course"
  | "mark-my-answer"
  | "evaluate"
  | "assistant-more"
  | "topical-papers"
  | "topical-videos"
  | "yearly-papers"
  | "mock-papers";

export type PricingGroupId = "coverage" | "study" | "assistant" | "topical" | "yearly";

export interface PricingFeature {
  readonly id: PricingFeatureId;
  readonly label: string;
  /** A short qualifier shown after the label, e.g. "latest session available". */
  readonly qualifier?: string;
  readonly group: PricingGroupId;
  /** The first tier that includes it; later tiers include it too. */
  readonly from: PricingTierId;
}

export interface PricingGroup {
  readonly id: PricingGroupId;
  readonly title: string;
}

/** Feature groups, in the order cards and the comparison table list them. */
export const PRICING_GROUPS: readonly PricingGroup[] = [
  { id: "coverage", title: "Subjects and access" },
  { id: "study", title: "Study tools" },
  { id: "assistant", title: "Assistant" },
  { id: "topical", title: "Topical past papers" },
  { id: "yearly", title: "Yearly past papers and mocks" },
];

/**
 * Every feature on the page, as the owner listed them. The access row uses the shared date: if plans
 * ever end on different days, drop that row and let each card's own access line say it.
 */
export const PRICING_FEATURES: readonly PricingFeature[] = [
  { id: "subjects", label: PRICING_COVERAGE, group: "coverage", from: "basic" },
  { id: "access", label: `Full access until ${formatDay(PRICING_ACCESS_UNTIL)}`, group: "coverage", from: "basic" },
  { id: "notes", label: "Notes", group: "study", from: "basic" },
  { id: "flash-reveal", label: "Flash Reveal", group: "study", from: "basic" },
  { id: "crash-course", label: "Crash Course", group: "study", from: "basic" },
  { id: "mark-my-answer", label: "Mark My Answer", group: "assistant", from: "basic" },
  { id: "evaluate", label: "Evaluate", group: "assistant", from: "basic" },
  { id: "assistant-more", label: "Other related assistant features", group: "assistant", from: "basic" },
  { id: "topical-papers", label: "Topical past papers", qualifier: "solved and unsolved", group: "topical", from: "pro" },
  { id: "topical-videos", label: "Topical solved past-paper videos", group: "topical", from: "pro" },
  {
    id: "yearly-papers",
    label: "Yearly solved past papers and videos",
    qualifier: "latest session available",
    group: "yearly",
    from: "premium",
  },
  { id: "mock-papers", label: "Mock papers and practice papers", group: "yearly", from: "premium" },
];

export interface PricingPrice {
  /** Null while a price is not set: the card then says "Price not set". */
  readonly amount: number | null;
  /** ISO 4217 code, e.g. "USD". */
  readonly currency: string | null;
}

export interface PricingTier {
  readonly id: PricingTierId;
  readonly name: string;
  /** The line above the name: what sets this tier apart. */
  readonly eyebrow: string;
  readonly description: string;
  readonly price: PricingPrice;
  /** The last day of access, that day included. Null: "Access period not decided". */
  readonly accessUntil: IsoDate | null;
  /** Highlighted with the accent border, as the reference does for one plan. */
  readonly featured?: boolean;
  /** A short pill beside the name. None is set: "Most popular" and the like would be claims. */
  readonly badge?: string;
  /** Where the card's button goes. Null while nothing is on sale: the button is disabled. */
  readonly ctaHref: string | null;
}

export const PRICING_TIERS: readonly PricingTier[] = [
  {
    id: "basic",
    name: "Basic",
    eyebrow: "The study essentials",
    description: "Notes, Flash Reveal, the assistant and crash courses for every subject.",
    price: { amount: 199, currency: PRICING_CURRENCY },
    accessUntil: PRICING_ACCESS_UNTIL,
    ctaHref: null,
  },
  {
    id: "pro",
    name: "Pro",
    eyebrow: "Adds topical past papers",
    description: "Everything in Basic, plus topical past papers with their solved videos.",
    price: { amount: 259, currency: PRICING_CURRENCY },
    accessUntil: PRICING_ACCESS_UNTIL,
    featured: true,
    ctaHref: null,
  },
  {
    id: "premium",
    name: "Premium",
    eyebrow: "Adds yearly papers and mocks",
    description: "Everything in Pro, plus yearly solved past papers and videos, and mock papers.",
    price: { amount: 299, currency: PRICING_CURRENCY },
    accessUntil: PRICING_ACCESS_UNTIL,
    ctaHref: null,
  },
];

export type PricingHighlightId =
  | "notes"
  | "flash-reveal"
  | "assistant"
  | "crash-course"
  | "topical-papers"
  | "topical-videos"
  | "yearly-papers"
  | "mock-papers";

/** One block in "What each plan adds": a short title and a draft description. */
export interface PricingHighlight {
  readonly id: PricingHighlightId;
  readonly tier: PricingTierId;
  readonly title: string;
  readonly body: string;
  /** A short line on the block's tile. */
  readonly tile: string;
}

export const PRICING_HIGHLIGHTS: readonly PricingHighlight[] = [
  { id: "notes", tier: "basic", title: "Notes", body: "Revision notes to read topic by topic.", tile: "Topic by topic" },
  {
    id: "flash-reveal",
    tier: "basic",
    title: "Flash Reveal",
    body: "Show a question's answer the moment you want to see it.",
    tile: "Answer on demand",
  },
  {
    id: "assistant",
    tier: "basic",
    title: "Assistant",
    body: "Mark My Answer, Evaluate and related study help. What each one does is not decided yet.",
    tile: "Mark My Answer · Evaluate",
  },
  { id: "crash-course", tier: "basic", title: "Crash Course", body: "Short courses that cover a subject quickly.", tile: "Before the exam" },
  {
    id: "topical-papers",
    tier: "pro",
    title: "Topical past papers",
    body: "Past-paper questions sorted by topic, solved and unsolved.",
    tile: "Solved and unsolved",
  },
  {
    id: "topical-videos",
    tier: "pro",
    title: "Topical solved videos",
    body: "Videos that solve topical past-paper questions step by step.",
    tile: "Step by step",
  },
  {
    id: "yearly-papers",
    tier: "premium",
    title: "Yearly solved past papers and videos",
    body: "Whole past papers by year, solved, with videos. The latest session is included.",
    tile: "Latest session",
  },
  {
    id: "mock-papers",
    tier: "premium",
    title: "Mock papers and practice papers",
    body: "Full papers to sit as practice before the real exam.",
    tile: "Exam practice",
  },
];

export function highlightsFor(tier: PricingTierId): PricingHighlight[] {
  return PRICING_HIGHLIGHTS.filter((highlight) => highlight.tier === tier);
}

/* ---------- Derived (the page reads these, never the raw order) ---------- */

export function tierRank(id: PricingTierId): number {
  return TIER_ORDER.indexOf(id);
}

export function includes(tier: PricingTierId, feature: PricingFeature): boolean {
  return tierRank(feature.from) <= tierRank(tier);
}

export function tierById(id: PricingTierId): PricingTier {
  const tier = PRICING_TIERS.find((entry) => entry.id === id);
  if (!tier) throw new Error(`Unknown pricing tier: ${id}`);
  return tier;
}

/** The features a tier adds on top of the tier before it (Basic: all of its own). */
export function featuresAddedBy(tier: PricingTierId): PricingFeature[] {
  return PRICING_FEATURES.filter((feature) => feature.from === tier);
}

/** Groups with their features, keeping only features that pass `keep`; empty groups are dropped. */
export function groupedFeatures(keep: (feature: PricingFeature) => boolean): { group: PricingGroup; features: PricingFeature[] }[] {
  return PRICING_GROUPS.map((group) => ({
    group,
    features: PRICING_FEATURES.filter((feature) => feature.group === group.id && keep(feature)),
  })).filter((entry) => entry.features.length > 0);
}

export function featureById(id: PricingFeatureId): PricingFeature {
  const feature = PRICING_FEATURES.find((entry) => entry.id === id);
  if (!feature) throw new Error(`Unknown pricing feature: ${id}`);
  return feature;
}

/** The plans that include a feature, lowest first (plans are cumulative). */
export function tiersIncluding(id: PricingFeatureId): PricingTier[] {
  const feature = featureById(id);
  return PRICING_TIERS.filter((tier) => includes(tier.id, feature));
}

/**
 * Which plans include a feature, in words: "Premium plan", "Pro and Premium plans", or "Every Student
 * Plan". Used wherever a feature needs a particular plan, so no label implies that every plan has it.
 */
export function plansLabel(id: PricingFeatureId): string {
  const tiers = tiersIncluding(id);
  if (tiers.length === PRICING_TIERS.length) return `Every ${STUDENT_PLAN}`;
  const names = tiers.map((tier) => tier.name);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)} plans` : `${names[0] ?? ""} plan`;
}

/** The same as a sentence: "Included in the Premium plan" or "Included in every Student Plan". */
export function includedInText(id: PricingFeatureId): string {
  const every = tiersIncluding(id).length === PRICING_TIERS.length;
  return every ? `Included in every ${STUDENT_PLAN}` : `Included in the ${plansLabel(id)}`;
}

/** A plan's card on the plans page (`#plan-basic`), or the page itself. */
export function planHref(id?: PricingTierId | null): string {
  return id ? `${PRICING_PATH}#plan-${id}` : PRICING_PATH;
}

/** The comparison table on the plans page. */
export const PLANS_COMPARE_HREF = `${PRICING_PATH}#compare`;

/** "$199", or "£12.50" with pence; whole amounts drop the decimals. */
export function priceLabel(price: PricingPrice): string {
  if (price.amount === null || price.currency === null) return "Price not set";
  const digits = Number.isInteger(price.amount) ? 0 : 2;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: price.currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(price.amount);
}

/** The tier's last day as "30 June 2027", or null when not set. */
export function accessDay(tier: PricingTier): string | null {
  return tier.accessUntil ? formatDay(tier.accessUntil) : null;
}

export function accessLabel(tier: PricingTier): string {
  const day = accessDay(tier);
  return day ? `Full access until ${day}` : "Access period not decided";
}

/** The one currency every priced tier uses, for "Prices in USD"; null when unset or mixed. */
export function pricingCurrency(tiers: readonly PricingTier[] = PRICING_TIERS): string | null {
  const codes = new Set(tiers.map((tier) => tier.price.currency));
  const [only] = codes;
  return codes.size === 1 && only ? only : null;
}

/** The last day every tier shares, as "30 June 2027"; null when they differ or one is unset. */
export function sharedAccessDay(tiers: readonly PricingTier[] = PRICING_TIERS): string | null {
  const days = new Set(tiers.map((tier) => tier.accessUntil));
  const [only] = days;
  return days.size === 1 && only ? formatDay(only) : null;
}

/** What the page lists as open, so drafts are never read as decided. */
export const PRICING_OPEN_QUESTIONS: readonly string[] = [
  "Which 7 subjects every plan covers",
  "What the assistant's Mark My Answer, Evaluate and other features do, their limits, and how they keep students safe",
  "How the three plans relate to today's Pro pass and to the free MCQ solver, which has Flash Reveal",
  `What happens when access ends on ${formatDay(PRICING_ACCESS_UNTIL)}`,
  "Taxes, other currencies and checkout",
  "The final plan descriptions",
];

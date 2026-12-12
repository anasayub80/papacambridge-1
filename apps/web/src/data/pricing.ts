import { formatDay, isoDate, type IsoDate } from "@/lib/calendar-date";

/*
 * Plans (owner, 12 Dec 2026): Basic, Pro and Premium with the owner's final prices and inclusions,
 * every plan covering all 7 subjects with full access until 30 June 2027. The pricing page renders
 * every card, tab, slide, table row and answer from this file, so names, prices, the access date, the
 * payment line, descriptions and feature lists change here and nowhere else.
 *
 * UI only. Nothing here sells, grants, checks or blocks anything: the learner portal's access rules
 * stay in `learner-access.ts` and the current Pro pass in `pro-sessions.ts`. Plans are one-time passes
 * (owner, 12 Dec 2026): the page never shows a billing period or renewal, and mentions a subscription
 * only to say a plan is not one. Plan descriptions are the owner's (12 Dec 2026 brief); feature text is
 * a draft until the owner sends final copy.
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

export type PricingGroupId = "coverage" | "study" | "assistant" | "topical" | "yearly" | "mocks";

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

/** Feature groups, in the order cards and the comparison table list them (owner's groups, 12 Dec 2026). */
export const PRICING_GROUPS: readonly PricingGroup[] = [
  { id: "coverage", title: "Subjects and access" },
  { id: "study", title: "Revision and learning tools" },
  { id: "assistant", title: "Study Assistant" },
  { id: "topical", title: "Topical past papers" },
  { id: "yearly", title: "Yearly solved past papers" },
  { id: "mocks", title: "Mock and practice papers" },
];

/**
 * Every feature on the page, as the owner listed them. The access row uses the shared date: if plans
 * ever end on different days, drop that row and let each card's own access line say it.
 */
export const PRICING_FEATURES: readonly PricingFeature[] = [
  { id: "subjects", label: PRICING_COVERAGE, group: "coverage", from: "basic" },
  { id: "access", label: `Full access until ${formatDay(PRICING_ACCESS_UNTIL)}`, group: "coverage", from: "basic" },
  { id: "notes", label: "Revision notes", group: "study", from: "basic" },
  { id: "flash-reveal", label: "Flash Reveal", group: "study", from: "basic" },
  { id: "crash-course", label: "Crash courses", group: "study", from: "basic" },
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
  { id: "mock-papers", label: "Mock papers and practice papers", group: "mocks", from: "premium" },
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
    description: "Notes, Flash Reveal, study assistance and crash courses.",
    price: { amount: 199, currency: PRICING_CURRENCY },
    accessUntil: PRICING_ACCESS_UNTIL,
    ctaHref: null,
  },
  {
    id: "pro",
    name: "Pro",
    eyebrow: "Adds topical past papers",
    description: "Everything in Basic, plus topical past-paper preparation.",
    price: { amount: 259, currency: PRICING_CURRENCY },
    accessUntil: PRICING_ACCESS_UNTIL,
    featured: true,
    ctaHref: null,
  },
  {
    id: "premium",
    name: "Premium",
    eyebrow: "Adds yearly papers and mocks",
    description: "Everything in Pro, plus yearly solved papers and examination practice.",
    price: { amount: 299, currency: PRICING_CURRENCY },
    accessUntil: PRICING_ACCESS_UNTIL,
    ctaHref: null,
  },
];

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

/** The lowest set price across the plans, as "$199"; null while no plan has a price. */
export function startingPrice(tiers: readonly PricingTier[] = PRICING_TIERS): string | null {
  const priced = tiers.filter((tier) => tier.price.amount !== null && tier.price.currency !== null);
  if (priced.length === 0 || pricingCurrency(priced) === null) return null;
  const lowest = priced.reduce((low, tier) => ((tier.price.amount ?? 0) < (low.price.amount ?? 0) ? tier : low));
  return priceLabel(lowest.price);
}

/** "Basic, Pro and Premium", or any list of names joined the same way. */
export function listNames(parts: readonly string[]): string {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? "");
}

/**
 * Student-facing availability, said once under the plan cards (owner, 12 Dec 2026 brief: don't hide
 * that plans can't be bought yet, and don't show a working-looking checkout).
 */
export const PRICING_AVAILABILITY = `${STUDENT_PLANS} can’t be bought online yet.`;

/* ---------- Page content: feature showcase, plan benefits and questions ---------- */

/**
 * One slide in the feature showcase. `feature` names the plan feature it describes, so the slide's
 * "Included in …" line comes from the plans above and never disagrees with the cards or the table.
 */
export interface PricingShowcaseItem {
  readonly id: string;
  readonly feature: PricingFeatureId;
  readonly title: string;
  readonly body: string;
}

/** One showcase tab: a short label, a headline whose first word is accented, an action and slides. */
export interface PricingShowcaseTab {
  readonly id: string;
  readonly label: string;
  readonly lead: string;
  readonly rest: string;
  readonly cta: { readonly label: string; readonly href: string };
  readonly items: readonly PricingShowcaseItem[];
}

/** The owner's ten features (12 Dec 2026 brief), grouped by what a student does with them. */
export const PRICING_SHOWCASE: readonly PricingShowcaseTab[] = [
  {
    id: "revise",
    label: "Revise",
    lead: "Revise",
    rest: "every topic",
    cta: { label: "See the Basic plan", href: "#plan-basic" },
    items: [
      { id: "notes", feature: "notes", title: "Revision notes", body: "Revision notes for each subject in your plan, to read topic by topic." },
      { id: "flash-reveal", feature: "flash-reveal", title: "Flash Reveal", body: "Show a question’s answer the moment you want to see it." },
      { id: "crash-course", feature: "crash-course", title: "Crash courses", body: "Short courses that cover a subject quickly." },
    ],
  },
  {
    id: "assistant",
    label: "Assistant",
    lead: "Study",
    rest: "with the assistant",
    cta: { label: "Compare every plan", href: "#compare" },
    items: [
      {
        id: "assistant",
        feature: "assistant-more",
        title: "Study Assistant",
        body: "Mark My Answer, Evaluate and other related assistant features. How each one works will be set out before it is available.",
      },
      { id: "mark-my-answer", feature: "mark-my-answer", title: "Mark My Answer", body: "A study-assistant feature for your own written answers." },
      { id: "evaluate", feature: "evaluate", title: "Evaluate", body: "A study-assistant feature that comes with Mark My Answer." },
    ],
  },
  {
    id: "topical",
    label: "Topical",
    lead: "Practise",
    rest: "topic by topic",
    cta: { label: "See the Pro plan", href: "#plan-pro" },
    items: [
      { id: "topical-papers", feature: "topical-papers", title: "Topical past papers", body: "Past-paper questions sorted by topic, solved and unsolved." },
      { id: "topical-videos", feature: "topical-videos", title: "Topical solved videos", body: "Videos that solve topical past-paper questions step by step." },
    ],
  },
  {
    id: "exam",
    label: "Exam practice",
    lead: "Prepare",
    rest: "for exam day",
    cta: { label: "See the Premium plan", href: "#plan-premium" },
    items: [
      {
        id: "yearly-papers",
        feature: "yearly-papers",
        title: "Yearly solved past papers",
        body: "Whole past papers by year, solved, with videos. The latest available session is included.",
      },
      { id: "mock-papers", feature: "mock-papers", title: "Mock and practice papers", body: "Full papers to sit as practice before the real exam." },
    ],
  },
];

/** A benefit's picture: a large figure, an icon with a caption, or a short list of rows. */
export type PricingBenefitTile =
  | { readonly kind: "figure"; readonly value: string; readonly caption: string }
  | { readonly kind: "icon"; readonly caption: string }
  | { readonly kind: "rows"; readonly rows: readonly { readonly label: string; readonly value?: string }[] };

export interface PricingBenefit {
  /** Also picks the icon. */
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly href: string;
  readonly tile: PricingBenefitTile;
}

export interface PricingBenefitSet {
  readonly id: "every" | PricingTierId;
  readonly label: string;
  readonly benefits: readonly PricingBenefit[];
}

const ACCESS_DAY_TEXT = formatDay(PRICING_ACCESS_UNTIL);
/** "30 June 2027" as "30" and "June 2027", for the large figure. */
const [ACCESS_DATE_NUMBER = "", ...ACCESS_DATE_REST] = ACCESS_DAY_TEXT.split(" ");

/** What every plan shares, then what Pro and Premium add (the reference's "Every plan / Pro / Ultra" tabs). */
export const PRICING_BENEFITS: readonly PricingBenefitSet[] = [
  {
    id: "every",
    label: "Every plan",
    benefits: [
      {
        id: "subjects",
        title: "All 7 subjects",
        body: `${listNames(PRICING_TIERS.map((tier) => tier.name))} each include the same 7 subjects.`,
        href: "#compare",
        tile: { kind: "figure", value: "7", caption: "subjects in every plan" },
      },
      {
        id: "access",
        title: `Access until ${ACCESS_DAY_TEXT}`,
        body: `Full access until ${ACCESS_DAY_TEXT}, that day included, whichever plan you choose.`,
        href: "#compare",
        tile: { kind: "figure", value: ACCESS_DATE_NUMBER, caption: `${ACCESS_DATE_REST.join(" ")}, that day included` },
      },
      {
        id: "payment",
        title: "One-time payment",
        body: `Pay once for access until ${ACCESS_DAY_TEXT}. There is no automatic renewal.`,
        href: "#faq",
        tile: { kind: "rows", rows: PRICING_TIERS.map((tier) => ({ label: tier.name, value: priceLabel(tier.price) })) },
      },
    ],
  },
  {
    id: "pro",
    label: "Pro",
    benefits: [
      {
        id: "topical-papers",
        title: "Topical past papers",
        body: "Past-paper questions sorted by topic, solved and unsolved.",
        href: "#plan-pro",
        tile: { kind: "icon", caption: "Solved and unsolved" },
      },
      {
        id: "topical-videos",
        title: "Topical solved videos",
        body: "Videos that solve topical past-paper questions step by step.",
        href: "#plan-pro",
        tile: { kind: "icon", caption: "Step by step" },
      },
      {
        id: "everything-basic",
        title: "Everything in Basic",
        body: "Revision notes, Flash Reveal, the study assistant and crash courses come with Pro too.",
        href: "#plan-basic",
        tile: { kind: "rows", rows: groupedFeatures((feature) => feature.from === "basic").map(({ group }) => ({ label: group.title })) },
      },
    ],
  },
  {
    id: "premium",
    label: "Premium",
    benefits: [
      {
        id: "yearly-papers",
        title: "Yearly solved past papers",
        body: "Whole past papers by year, solved, with videos. The latest available session is included.",
        href: "#plan-premium",
        tile: { kind: "icon", caption: "Latest session available" },
      },
      {
        id: "mock-papers",
        title: "Mock and practice papers",
        body: "Full papers to sit as practice before the real exam.",
        href: "#plan-premium",
        tile: { kind: "icon", caption: "Exam practice" },
      },
      {
        id: "everything-pro",
        title: "Everything in Pro",
        body: "Topical past papers and their solved videos, plus everything in Basic, come with Premium too.",
        href: "#plan-pro",
        tile: {
          kind: "rows",
          rows: [{ label: "Everything in Basic" }, ...groupedFeatures((feature) => feature.from === "pro").map(({ group }) => ({ label: group.title }))],
        },
      },
    ],
  },
];

/** A question and its answer on the pricing page (shape of the shared accordion's items). */
export interface PricingFaq {
  readonly id: string;
  readonly q: string;
  readonly a: string;
  readonly link?: { readonly href: string; readonly label: string };
}

/**
 * Pricing questions, answered only with the owner's decisions (12 Dec 2026): no refunds, upgrades,
 * payment methods, later sessions or the list of subjects, which are not decided.
 */
export const PRICING_FAQS: readonly PricingFaq[] = [
  {
    id: "student-plan",
    q: `What is a ${STUDENT_PLAN}?`,
    a: `A ${STUDENT_PLAN} gives you PapaCambridge study resources in all 7 subjects until ${ACCESS_DAY_TEXT}, for one payment. There are three: ${listNames(
      PRICING_TIERS.map((tier) => `${tier.name} (${priceLabel(tier.price)})`),
    )}.`,
  },
  {
    id: "subjects",
    q: "Which subjects are included?",
    a: `Every ${STUDENT_PLAN} includes the same 7 subjects. The list of subjects will be published on this page once it is confirmed.`,
  },
  {
    id: "differences",
    q: `What is the difference between ${listNames(PRICING_TIERS.map((tier) => tier.name))}?`,
    a: `${PRICING_TIERS.map((tier) => `${tier.name}: ${tier.description}`).join(" ")} Each plan includes everything in the plan before it.`,
    link: { href: "#compare", label: "Compare every plan" },
  },
  {
    id: "access",
    q: "How long does my access last?",
    a: `Every plan gives full access until ${ACCESS_DAY_TEXT}, that day included.`,
  },
  {
    id: "subscription",
    q: "Is this a subscription?",
    a: `No. Each ${STUDENT_PLAN} is a single one-time payment for access until ${ACCESS_DAY_TEXT}.`,
  },
  {
    id: "renewal",
    q: "Will my plan renew automatically?",
    a: `No. A ${STUDENT_PLAN} does not renew. Your access ends on ${ACCESS_DAY_TEXT}.`,
  },
  {
    id: "study-packs",
    q: "Can I purchase individual study packs separately?",
    a: `Study packs have their own store and are chosen one at a time, each with its own options. A pack’s Basic, Pro or Premium version belongs to that pack and is not a ${STUDENT_PLAN}.`,
    link: { href: "/products", label: "Browse study packs" },
  },
  {
    id: "buy",
    q: `Can I buy a ${STUDENT_PLAN} today?`,
    a: `Not yet. ${PRICING_AVAILABILITY} The prices, what each plan includes and the access date on this page are final.`,
  },
];

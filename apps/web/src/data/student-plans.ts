import type { BoardSlug } from "./boards";
import { getCourseCategory } from "./course-model";
import { getQualifications } from "./curriculum";
import { PLAN_FIXTURE_CREDIT_PACKS } from "./plan-fixtures";
import { listNames, priceLabel, PRICING_CURRENCY, type PricingPrice } from "./pricing";
import type { ProductType } from "./products";
import { currentSolvedLineId } from "./solved-past-papers";

/*
 * Student Plans: four level-based plans, chosen in the order board → level → plan → Predicted Papers
 * → purchase summary (owner brief, 14 Dec 2026). This file is the one place for plan names, prices,
 * descriptions, AI usage, what each plan includes, the AI add-ons, levels, predicted-paper variants
 * and the price calculation; the plans page, its summary and any future cart line read these and
 * never hold an amount or a benefit themselves.
 *
 * Plans, prices and benefits come from the owner's updated plan matrix (brief, 15 Dec 2026). Every
 * plan is a one-time payment with no automatic renewal (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026,
 * restoring "one-time" after that day's "per session"), for one subject at one exam board and level
 * (owner, 16 Dec 2026), until 30 June 2027 (the approved date; the matrix's "30 June 2022" is not used). The owner's final update (15 Dec 2026)
 * replaced those prices (Go $59, Plus $109, Pro $169, Ultra $219; then Go $79, Plus $129, Pro $199 and
 * Ultra $249, owner 16 Dec 2026; now Go $19, Plus $99, Pro $149 and Ultra $199, owner 17 Dec 2026).
 * Predicted Papers are add-ons only (owner brief "Merge Secondary Edits, Update Student Plans", 18 Dec 2026,
 * confirming 17 Dec 2026): no plan includes any, as a variant, a package or a free entitlement, and the model
 * has no way to include one (`PredictedOffer`). They are the one add-on in step 3 (owner, 17 Dec 2026: "just
 * have the predicted papers of selected subjects and that too same pricing as predicted papers product"), for
 * each chosen subject at the shop's own prices, and no other product is added to a plan. Yearly Solved Past
 * Papers and the yearly video course are Ultra's only; Practice/Mock Papers, first among Pro's own benefits
 * (18 Dec 2026), and AI Instructor 24/7 Calling start at Pro (owner, 17 Dec 2026). Plus covers 3 years of
 * topicals (Topical Past Papers, Topical Solved Past Papers and the topical video course) and Pro and Ultra 5
 * (`TOPICAL_YEARS`). AI usage rises a level a plan: Plus's Enhanced AI Usage, Pro's Higher AI Usage Limits,
 * Ultra's Near-Unlimited AI Usage, each card listing only its own (`supersedes`).
 * The AI credit pack prices are not set. No AI usage quota is set: the matrix says only "higher" and
 * "near-unlimited" (Ultra).
 *
 * UI only: nothing here sells, grants or checks access.
 */

export type StudentPlanId = "go" | "plus" | "pro" | "ultra";

/**
 * How a plan offers Predicted Papers: not at all, or as paid add-ons, each variant at its own shop price.
 * Every plan offers them as add-ons (owner, 17 Dec 2026). No plan includes a Predicted Papers variant or
 * package: the earlier included variant (one per subject, at a package per plan: Basic on Go and Plus, Pro on
 * Pro, Premium on Ultra, 15 to 17 Dec 2026) is removed from the model, not just switched off (owner brief, 18 Dec 2026).
 */
export type PredictedOffer = "none" | "add-on";

/** A Lucide icon the plan cards draw beside a benefit (`components/pricing/plan-cards.tsx` maps them). */
export type PlanIcon =
  | "list-checks"
  | "check-check"
  | "copy"
  | "eye"
  | "compass"
  | "gauge"
  | "calculator"
  | "file-text"
  | "book-open"
  | "zap"
  | "list-tree"
  | "pen-line"
  | "circle-play"
  | "clipboard-list"
  | "file-check"
  | "coins"
  | "file-clock"
  | "trending-up"
  | "message-square"
  | "chart-column"
  | "phone-call"
  | "mic"
  | "audio-lines"
  | "calendar-days"
  | "layers"
  | "monitor-play"
  | "bot-message-square"
  | "sparkles"
  | "files"
  | "keyboard"
  | "highlighter"
  | "users"
  | "brain-circuit"
  | "shield-check";

/**
 * The colour family of a benefit's icon (owner brief, 15 Dec 2026, after Gemini's mixed-colour feature
 * icons; brought back the same day in place of the product covers' colours): papers and study tools
 * blue, video cyan, AI violet, marking, grades and progress teal, Predicted Papers and access amber.
 * Each tone is a theme token (`--plan-ic-*`), set for both themes. The colour follows the icon, so
 * cards, the comparison table and step 2 always agree, and the text beside it always names the benefit
 * (colour never carries the meaning alone).
 */
export type PlanIconTone = "paper" | "media" | "ai" | "check" | "addon";

export const PLAN_ICON_TONE: Readonly<Record<PlanIcon, PlanIconTone>> = {
  "file-text": "paper",
  "list-tree": "paper",
  "pen-line": "paper",
  "clipboard-list": "paper",
  "book-open": "paper",
  copy: "paper",
  eye: "paper",
  compass: "paper",
  keyboard: "paper",
  highlighter: "paper",
  "circle-play": "media",
  "monitor-play": "media",
  zap: "media",
  "bot-message-square": "ai",
  "message-square": "ai",
  "chart-column": "ai",
  "phone-call": "ai",
  mic: "ai",
  "audio-lines": "ai",
  sparkles: "ai",
  "trending-up": "ai",
  "brain-circuit": "ai",
  "list-checks": "check",
  "check-check": "check",
  "file-check": "check",
  gauge: "check",
  calculator: "check",
  users: "check",
  "shield-check": "check",
  files: "addon",
  "file-clock": "addon",
  coins: "addon",
  "calendar-days": "addon",
  layers: "addon",
};

/**
 * A benefit's icon: one of the plans page's own (`PlanIcon`, coloured by kind), or, for a benefit that is
 * a shop category, that category (owner, 15 Dec 2026: "all icons in our pricing page which are product
 * categories have those product color icon"). A category is drawn as the shop draws it: its glyph from
 * `PACK_ICONS` and its cover colour (`--cover-mark-*` in the theme), never a copy of either here.
 */
export type BenefitIconId = PlanIcon | ProductType;

export interface PlanFeature {
  readonly name: string;
  readonly detail: string;
  readonly icon: BenefitIconId;
  /** The footnote (`PLAN_NOTES`) the benefit refers to. */
  readonly note?: number;
  /**
   * A lower plan's benefit this one replaces on the cards: the same benefit at a higher level, so a card
   * never lists both (Pro's Higher AI Usage Limits over Plus's Enhanced AI Usage, and Ultra's Near-Unlimited AI Usage over both). The plan still
   * has it: the comparison table, which compares one benefit per row, ticks both.
   */
  readonly supersedes?: string;
}

export interface StudentPlanTier {
  readonly id: StudentPlanId;
  /** The plan's name, on its card and everywhere else ("Plus"; the owner asked for the name only, 14 Dec 2026). */
  readonly name: string;
  /** A short tag beside the name (Pro's "Popular" and Ultra's "A* Pass", on the owner's requests, 15 Dec 2026). */
  readonly tag?: string;
  /** An icon before the tag's words; otherwise every tag looks like Popular (Ultra's crown, owner 15 Dec 2026). */
  readonly tagIcon?: "crown";
  readonly summary: string;
  readonly price: PricingPrice;
  /** Beside the price ("USD · one-time"). */
  readonly priceUnit: string;
  /**
   * How the plan is paid: a one-time payment, with no automatic renewal, Go included (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026:
   * "Restore One-Time Payment Wording", replacing that day's "per session").
   */
  readonly billing: "one-time";
  /** Drawn neutral (dark price, outlined button) as the entry plan, whatever it costs (Go). */
  readonly neutral?: boolean;
  /** How the plan offers Predicted Papers: as add-ons on every plan, never included (owner, 17 and 18 Dec 2026). */
  readonly predicted: PredictedOffer;
  readonly cta: string;
  /** Above the card's benefits, naming the plan below it (owner, 16 Dec 2026; "Free" is the free access, not a plan). */
  readonly listHeading: string;
  /**
   * The benefits the plan adds to the plan below it, most valuable first, in the owner's order. A card
   * lists these in full under its heading, then every benefit of the plans below (`planBenefits`).
   */
  readonly features: readonly PlanFeature[];
  /** Every benefit the plan includes, its own and those of the plans below it, each once. */
  readonly includes: readonly string[];
}

/* Benefits that appear on more than one card, written once (owner's matrix, 15 Dec 2026). */
// "Revision Notes" is the plans' name for the notes product, Revision Notes (owner, 14 Dec 2026; the product's own name since 18 Dec 2026).
const REVISION_NOTES: PlanFeature = { name: "Revision Notes", detail: "Revise topic by topic with notes that follow your syllabus", icon: "notes-and-books" };
const MARK_MY_ANSWERS: PlanFeature = { name: "Mark My Answers", detail: "Full papers and individual answers marked automatically, with feedback", icon: "check-check" };
const STUDY_ASSISTANT: PlanFeature = { name: "Study Assistant", detail: "Ask questions about your syllabus and get written answers", icon: "bot-message-square" };
const GUARDIAN_DASHBOARD: PlanFeature = { name: "Parent / Guardian Dashboard", detail: "Buy and manage your child’s plan and track their study progress", icon: "users" };
// Owner, 16 Dec 2026. A plan benefit only: no advertising system is built or changed here.
const AD_FREE: PlanFeature = { name: "Ad-Free Study Experience", detail: "Study without advertising interruptions and enjoy a seamless learning experience", icon: "shield-check" };

/**
 * The compiled product as a plan benefit: in the plans, Compiled Past Papers is named Bulk Downloading
 * (owner, 18 Dec 2026; was "Bulk Download Past Papers", 16 Dec 2026), and it includes every year the
 * product is sold for. The product, its URLs, catalogue category and menu links keep its official name,
 * `COMPILED_PAST_PAPERS_TITLE` ("Compiled Past Papers").
 */
export const BULK_DOWNLOAD_BENEFIT = "Bulk Downloading";

/*
 * The plans' three video course benefits are the three course categories, by their names (owner
 * brief, 17 Dec 2026: Full Syllabus Video Course, Yearly Video Solutions and Topical Video Solutions
 * renamed to match). Read from the course model, so a category's name changes in one place. Names
 * only: which plan includes each one, and every price and access rule, are unchanged.
 */
export const FULL_SYLLABUS_BENEFIT = getCourseCategory("full-syllabus").title;
export const YEARLY_VIDEO_BENEFIT = getCourseCategory("yearly-solved-past-papers").title;
export const TOPICAL_VIDEO_BENEFIT = getCourseCategory("topical-solved-past-papers").title;

const GO_FEATURES: readonly PlanFeature[] = [
  REVISION_NOTES,
  // Directly under Revision Notes, wherever Go's benefits are listed (owner brief, 18 Dec 2026).
  AD_FREE,
  // The compiled product (the matrix called it Yearly Past Papers), named in the plans as Bulk Downloading, every available year (owner, 18 Dec 2026).
  { name: BULK_DOWNLOAD_BENEFIT, detail: "Every available year of question papers and mark schemes, by session and paper", icon: "compiled-past-papers" },
  { name: "Write Papers Online", detail: "Write your answers directly in your browser", icon: "keyboard" },
  { name: "Full Featured Annotation", detail: "Annotate papers as you work through them", icon: "highlighter" },
  { name: "MCQ Solver", detail: "Solve multiple-choice papers and see why each answer is right", icon: "list-checks" },
  MARK_MY_ANSWERS,
  STUDY_ASSISTANT,
  // Was "Evaluate" (owner, 16 Dec 2026).
  { name: "Track Your Progress", detail: "See your strengths, gaps and what to revise next", icon: "chart-column" },
  GUARDIAN_DASHBOARD,
];

/**
 * Years of topicals each plan covers (owner, 17 Dec 2026): Topical Past Papers, Topical Solved Past
 * Papers and Topical Video Solutions, 3 years on Plus and 5 on Pro and Ultra. The benefit names are the
 * same on both plans; the cards, the comparison table and the included products read the years here.
 */
export const TOPICAL_YEARS: Readonly<Record<StudentPlanId, number | null>> = { go: null, plus: 3, pro: 5, ultra: 5 };

/**
 * Years of Ultra's Yearly Solved Past Papers and its yearly video course (owner, 18 Dec 2026: "Ultra plan
 * have these things in 5 yrs not 3"; was 3). The card, the FAQ and the included product read it here.
 */
export const YEARLY_SOLVED_YEARS = 5;

/** The benefits whose years differ by plan (`TOPICAL_YEARS`). */
export const TOPICAL_BENEFITS: readonly string[] = ["Topical Past Papers", "Topical Solved Past Papers", TOPICAL_VIDEO_BENEFIT];

const topicals = (years: number): readonly PlanFeature[] => [
  { name: "Topical Past Papers", detail: `${years} years of questions and mark schemes, grouped by syllabus topic`, icon: "topical-papers" },
  { name: "Topical Solved Past Papers", detail: `${years} years of written solutions, grouped by syllabus topic`, icon: "topical-solved-papers" },
  { name: TOPICAL_VIDEO_BENEFIT, detail: `${years} years of video walkthroughs, grouped by syllabus topic`, icon: "circle-play" },
];

// Each later plan's own benefits only: what it has of the plans below is added by `planBenefits`, each once.
// Pro lists its 5-year topicals, which replace Plus's 3-year ones by name on its card (owner, 17 Dec 2026).
const PLUS_FEATURES: readonly PlanFeature[] = [
  { name: FULL_SYLLABUS_BENEFIT, detail: "Watch video lessons that cover the full syllabus", icon: "monitor-play" },
  ...topicals(TOPICAL_YEARS.plus!),
  // Owner, 17 Dec 2026: Plus has Enhanced AI Usage; Practice/Mock Papers, AI Instructor 24/7 Calling and Higher AI Usage Limits start at Pro.
  { name: "Enhanced AI Usage", detail: "Use AI marking and study tools more often than on Go", icon: "trending-up", note: 1 },
];

// Practice/Mock Papers first: Pro's one additional product, the rest of its difference from Plus being the years (owner brief, 18 Dec 2026).
const PRO_FEATURES: readonly PlanFeature[] = [
  { name: "Practice/Mock Papers", detail: "Practice using full-length Practice/Mock Papers with structured questions and mark schemes", icon: "practice-papers" },
  ...topicals(TOPICAL_YEARS.pro!),
  { name: "AI Instructor 24/7 Calling", detail: "Call an AI instructor at any hour for a guided lesson", icon: "phone-call", note: 3 },
  {
    name: "Higher AI Usage Limits",
    detail: "Use AI marking and study tools more often than on Plus",
    icon: "trending-up",
    note: 1,
    supersedes: "Enhanced AI Usage",
  },
];

const ULTRA_FEATURES: readonly PlanFeature[] = [
  { name: "Yearly Solved Past Papers", detail: `${YEARLY_SOLVED_YEARS} years of full past papers with written solutions`, icon: "yearly-solved-papers" },
  { name: YEARLY_VIDEO_BENEFIT, detail: `${YEARLY_SOLVED_YEARS} years of video walkthroughs for full past papers`, icon: "circle-play" },
  { name: "Ultra AI Reasoning", detail: "Top-tier AI models work through complex questions step by step", icon: "brain-circuit", note: 3 },
  {
    name: "Near-Unlimited AI Usage",
    detail: "Use AI study and marking tools freely, even during intensive revision",
    icon: "sparkles",
    note: 1,
    supersedes: "Higher AI Usage Limits",
  },
];

/** A plan's benefits by name, with those of the plans below it, each once (lowest plan's order first). */
const upTo = (...lists: readonly (readonly PlanFeature[])[]) => [...new Set(lists.flat().map((feature) => feature.name))];

const usd = (amount: number): PricingPrice => ({ amount, currency: PRICING_CURRENCY });

/** The plans in order, lowest first. */
export const STUDENT_PLAN_TIERS: readonly StudentPlanTier[] = [
  {
    id: "go",
    name: "Go",
    // Compiled Past Papers by its plans name, Bulk Downloading (owner, 18 Dec 2026).
    summary: "Access revision notes, Bulk Downloading of past papers and essential AI study tools in an ad-free learning experience.",
    price: usd(19),
    priceUnit: "USD · one-time",
    billing: "one-time",
    neutral: true,
    predicted: "add-on",
    cta: "Get started",
    listHeading: "Everything in Free, and:",
    features: GO_FEATURES,
    includes: upTo(GO_FEATURES),
  },
  {
    id: "plus",
    name: "Plus",
    summary: "Master your syllabus with full video courses and 3 years of topical past papers, solutions and video walkthroughs, with enhanced AI usage.",
    price: usd(99),
    priceUnit: "USD · one-time",
    billing: "one-time",
    predicted: "add-on",
    cta: "Get started",
    listHeading: "Everything in Go, and:",
    features: PLUS_FEATURES,
    includes: upTo(GO_FEATURES, PLUS_FEATURES),
  },
  {
    id: "pro",
    name: "Pro",
    tag: "Popular",
    summary: "Everything in Plus with 5 years of topical past papers, solutions and video walkthroughs, plus mock papers, a 24/7 AI instructor and higher AI usage limits.",
    price: usd(149),
    priceUnit: "USD · one-time",
    billing: "one-time",
    predicted: "add-on",
    cta: "Get started",
    listHeading: "Everything in Plus, and:",
    features: PRO_FEATURES,
    includes: upTo(GO_FEATURES, PLUS_FEATURES, PRO_FEATURES),
  },
  {
    id: "ultra",
    name: "Ultra",
    tag: "A* Pass",
    tagIcon: "crown",
    summary: "Unlock our most complete exam preparation experience with yearly solved past papers, yearly video solutions and advanced AI reasoning.",
    price: usd(199),
    priceUnit: "USD · one-time",
    billing: "one-time",
    predicted: "add-on",
    cta: "Get started",
    listHeading: "Everything in Pro, and:",
    features: ULTRA_FEATURES,
    includes: upTo(GO_FEATURES, PLUS_FEATURES, PRO_FEATURES, ULTRA_FEATURES),
  },
];

export const STUDENT_PLAN_IDS: readonly StudentPlanId[] = STUDENT_PLAN_TIERS.map((tier) => tier.id);

export interface PlanBenefits {
  /** What the plan adds to the plan below it, in full: its most valuable benefits, first. */
  readonly own: readonly PlanFeature[];
  /** Every benefit of the plans below, the nearest plan's first, each once; empty for Go. */
  readonly also: readonly PlanFeature[];
}

/**
 * A plan's complete benefits as its card lists them (owner, 15 Dec 2026: "every plan must explicitly
 * display its complete list of included features"): its own, then the plans below it from the nearest
 * down, built from the plans' data, never a list of its own. Each benefit appears once, by name (the
 * benefits' identifier everywhere, the comparison table's included), and one a higher benefit
 * replaces (`supersedes`) is left out; Parent / Guardian Dashboard, Go's last, closes every card.
 */
export function planBenefits(tier: StudentPlanTier): PlanBenefits {
  const index = STUDENT_PLAN_TIERS.indexOf(tier);
  const below = STUDENT_PLAN_TIERS.slice(0, index).reverse().flatMap((lower) => lower.features);
  const listed = [...tier.features, ...below];
  const replaced = new Set(listed.flatMap((feature) => (feature.supersedes ? [feature.supersedes] : [])));
  const seen = new Set<string>();
  const keep = (feature: PlanFeature) => {
    if (replaced.has(feature.name) || seen.has(feature.name)) return false;
    seen.add(feature.name);
    return true;
  };
  const own = tier.features.filter(keep);
  return { own, also: below.filter(keep) };
}

export function isStudentPlanId(value: unknown): value is StudentPlanId {
  return typeof value === "string" && (STUDENT_PLAN_IDS as readonly string[]).includes(value);
}

export function studentPlan(id: StudentPlanId): StudentPlanTier {
  return STUDENT_PLAN_TIERS.find((tier) => tier.id === id)!;
}

/** Whether a plan costs anything (every plan since the owner's matrix of 15 Dec 2026, Go $19 too). */
export function isPaidPlan(tier: StudentPlanTier): boolean {
  return (tier.price.amount ?? 0) > 0;
}

/** When every plan's access ends (owner's pricing reference, 14 Dec 2026; kept on 15 and 16 Dec 2026). */
export const PLAN_ACCESS_UNTIL = "30 June 2027";

/**
 * The exam series each board's plans run through: the board's own series ending by `PLAN_ACCESS_UNTIL`
 * (its May June, May, Summer or April May series, as `EXAM_BOARDS[].seriesPattern` names them). Shown under each
 * plan's price as "Full access through your May June 2027 CAIE exams" (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026; no slash, owner, 18 Dec 2026); a board
 * without one shows no line, never an unconfirmed date.
 */
export const PLAN_EXAM_SERIES: Readonly<Partial<Record<BoardSlug, string>>> = {
  caie: "May June 2027",
  edexcel: "May June 2027",
  aqa: "May June 2027",
  ocr: "May June 2027",
  ib: "May 2027",
  wjec: "Summer 2027",
  ccea: "Summer 2027",
  sqa: "April May 2027",
};

/** "Full access through your May June 2027 CAIE exams", for the board chosen; null for a board with no series set. */
export function planAccessLine(board: { readonly slug: BoardSlug; readonly code: string }): string | null {
  const series = PLAN_EXAM_SERIES[board.slug];
  return series ? `Full access through your ${series} ${board.code} exams` : null;
}

/** A calendar month: its year and its number, 1 (January) to 12 (December). */
export interface CalendarMonth {
  readonly year: number;
  readonly month: number;
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/**
 * The month an exam series ends, read from its name in `PLAN_EXAM_SERIES`, the one place the series are written: its
 * last month and its year ("May June 2027" → June 2027, "April May 2027" → May 2027). Null when the name gives no month
 * ("Summer 2027") or no year, so no end month is ever guessed.
 */
export function seriesEndMonth(series: string | null | undefined): CalendarMonth | null {
  const words = series?.trim().split(/[\s/]+/) ?? [];
  const year = words.at(-1);
  const month = MONTH_NAMES.indexOf(words.at(-2) as (typeof MONTH_NAMES)[number]) + 1;
  if (!year || !/^\d{4}$/.test(year) || month < 1) return null;
  return { year: Number(year), month };
}

/** The calendar months from `now`'s month to `end`, both counted (December 2026 to June 2027: 7); 0 or less once `end` has passed. */
export function monthsUntil(end: CalendarMonth, now: Date): number {
  return end.year * 12 + (end.month - 1) - (now.getFullYear() * 12 + now.getMonth()) + 1;
}

export interface PlanMonthlyEquivalent {
  /** The plan's price over the months left, to the cent: $99 over 7 months is $14.14. */
  readonly amount: PricingPrice;
  /** The calendar months it is spread over, this month and the series' end month included. */
  readonly months: number;
}

/**
 * A plan's one-time price as a monthly figure, for display only (owner brief "Student Plans — Dynamic Monthly Price
 * Breakdown", 19 Dec 2026): the price ÷ the calendar months from `now` to the end month of the board's exam series
 * (`seriesEndMonth`), both counted, rounded to the cent. Null, so nothing is shown, in the series' last month (the
 * whole price as "a month" would mislead), after it, for a series with no end month, and for a plan with no price.
 * Nothing is charged monthly: the price, `planQuote` and checkout never read this. `now` is the visitor's own date,
 * passed in so the figure follows the calendar and can be tested at any date.
 */
export function planMonthlyEquivalent(price: PricingPrice, series: string | null | undefined, now: Date): PlanMonthlyEquivalent | null {
  const end = seriesEndMonth(series);
  if (!end || Number.isNaN(now.getTime()) || price.amount === null || price.currency === null || price.amount <= 0) return null;
  const months = monthsUntil(end, now);
  if (months < 2) return null;
  const cents = Math.round(Math.round(price.amount * 100) / months);
  return { amount: { amount: cents / 100, currency: price.currency }, months };
}

/** How every plan is paid, in words: one-time, with no automatic renewal (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026). */
export const PLAN_PAYMENT_TERMS = `One-time payment, access until ${PLAN_ACCESS_UNTIL}, no automatic renewal`;

/* ---------- Add-ons (step 2 of the plans journey, never one of the four plans) ---------- */

export type AiAddonId = "ai-pro-pass" | "ai-credits" | "predicted-variants";

export interface AiAddon {
  readonly id: AiAddonId;
  /**
   * The plans the add-on is offered with (step 2 of the plans page shows only these). Empty: not
   * offered in the plans journey at all.
   */
  readonly plans: readonly StudentPlanId[];
  readonly eyebrow: string;
  readonly title: string;
  readonly summary: string;
  /** Null where no amount is set: credit packs are priced at checkout, variants one by one. */
  readonly price: PricingPrice | null;
  /** Shown in place of an amount when `price` is null ("Pay as you go"). */
  readonly priceText: string | null;
  readonly priceUnit: string;
  readonly priceNote: string;
  readonly cta: string;
  readonly listHeading: string;
  readonly features: readonly PlanFeature[];
}

export const AI_ADDONS: readonly AiAddon[] = [
  {
    id: "ai-pro-pass",
    // Not an add-on in the plans journey (owner, 15 Dec 2026: step 2 offers paper variants only), so
    // no plan offers it here and no quote can charge it, and the page no longer mentions it. Kept as
    // data (its $19 and features) in case the owner sells it elsewhere.
    plans: [],
    eyebrow: "Session-wise",
    title: "AI Pro pass",
    summary: "Unlock all PapaCambridge AI features for one exam session.",
    price: usd(19),
    priceText: null,
    priceUnit: "USD · per session",
    priceNote: "Add it to Go or Plus",
    cta: "Add to my plan",
    listHeading: "Unlocks:",
    // As the pass was described (14 Dec 2026); not shown anywhere while no plan offers it.
    features: [
      { name: "Study Assistant", detail: "Ask anything about your syllabus and get a written answer", icon: "bot-message-square" },
      { name: "Track Your Progress", detail: "See your strengths, gaps and what to revise next", icon: "chart-column" },
      { name: "AI Instructor 24/7 Calling", detail: "Call an AI instructor at any hour for a guided lesson", icon: "phone-call", note: 3 },
      { name: "AI Voice Calling", detail: "Ask quick questions by voice, hands-free", icon: "mic" },
      { name: "AI Speak", detail: "Talk a topic through out loud and hear it explained back", icon: "audio-lines" },
    ],
  },
  {
    id: "ai-credits",
    // Not an add-on in the plans journey either (owner, 15 Dec 2026: paper variants only).
    plans: [],
    eyebrow: "Top up any time",
    title: "AI credits",
    summary: "Reached your limit? Get more PapaCambridge AI with credits, without changing your plan.",
    price: null,
    priceText: "Pay as you go",
    priceUnit: "Credits",
    priceNote: "Credit prices are shown at checkout",
    cta: "Get credits",
    listHeading: "Works with:",
    features: [
      { name: "Every Student Plan", detail: "Go, Plus, Pro and Ultra, and the AI Pro pass", icon: "layers" },
      { name: "Every AI tool", detail: "Used only after you reach your plan’s AI usage limit", icon: "trending-up", note: 1 },
    ],
  },
  {
    id: "predicted-variants",
    // Step 3's one add-on with every plan (owner, 17 Dec 2026), each variant at the Predicted Papers product's own price.
    plans: ["go", "plus", "pro", "ultra"],
    eyebrow: "Add-on",
    title: "Predicted Papers",
    summary: "Exam-style practice for the upcoming session, for this subject.",
    price: null,
    priceText: "Shop price",
    priceUnit: "",
    priceNote: "Each variant at the same price as the Predicted Papers product",
    cta: "Choose a variant",
    listHeading: "With your plan:",
    features: [{ name: "Shop price", detail: "Each variant at the same price as buying it on its own", icon: "predicted-papers" }],
  },
];

export function aiAddon(id: AiAddonId): AiAddon {
  return AI_ADDONS.find((addon) => addon.id === id)!;
}

/**
 * How the plans offer Predicted Papers, in a sentence built from the plans' own data, for pages outside
 * the plans page (the home page's plans band, predicted-paper product pages), so they never disagree.
 */
export function predictedPapersInPlans(): string {
  const named = (offer: PredictedOffer) => STUDENT_PLAN_TIERS.filter((tier) => tier.predicted === offer).map((tier) => tier.name);
  const addOn = named("add-on");
  // No plan includes Predicted Papers (owner, 17 and 18 Dec 2026): they are an add-on or bought on their own.
  if (addOn.length === STUDENT_PLAN_TIERS.length) return "Predicted Papers are an add-on with every plan, each variant priced on its own.";
  if (!addOn.length) return "Student Plans don’t include Predicted Papers. Each variant is bought on its own.";
  return `Student Plans don’t include Predicted Papers. With ${listNames(addOn)}, they are an add-on, each variant priced on its own.`;
}

/** The add-ons offered with a plan, in their order. */
export function addonsFor(tier: StudentPlanTier): readonly AiAddon[] {
  return AI_ADDONS.filter((addon) => addon.plans.includes(tier.id));
}

/** An add-on's benefits the plan doesn't already include (never shown twice). */
export function addonUnlocks(tier: StudentPlanTier, addon: AiAddon): readonly PlanFeature[] {
  return addon.features.filter((feature) => !tier.includes.includes(feature.name));
}

/* ---------- AI credit packs ---------- */

export interface CreditPack {
  readonly id: string;
  readonly label: string;
  /** The pack's price. Null: not confirmed (then it is "confirmed at checkout" and there is no total). */
  readonly price: PricingPrice;
  /** Synthetic test data (PC_FIXTURES=1 only): the note the page shows beside it. */
  readonly sample?: string;
}

/**
 * The AI credit packs on sale. No pack sizes or prices are approved ("shown at checkout" in the
 * pricing reference), so a normal build offers none; the fixture environment loads labelled synthetic
 * packs with sample US-dollar prices.
 */
export function creditPacks(): readonly CreditPack[] {
  if (process.env.PC_FIXTURES === "1") return PLAN_FIXTURE_CREDIT_PACKS;
  return [];
}

/* ---------- Footnotes (numbered as the benefits refer to them) ---------- */

export interface PlanNote {
  readonly n: number;
  readonly label: string;
  readonly text: string;
}

export const PLAN_NOTES: readonly PlanNote[] = [
  {
    n: 1,
    label: "AI usage limits",
    // No AI Pro pass or AI credits here: neither is sold on the plans page (owner, 15 Dec 2026). No
    // multiples or quotas either: the owner's matrix of 15 Dec 2026 states none.
    text: "Every plan has a limit on how much you can use PapaCambridge AI. Plus has a higher limit than Go, Pro a higher one than Plus, and Ultra’s is the highest: near-unlimited, not unlimited.",
  },
  {
    n: 2,
    label: "Access period",
    // The confirmed date (Batch 4B, owner decision D4), for every plan, each a one-time payment (owner, 16 Dec 2026).
    text: `Every plan is a one-time payment and gives access until ${PLAN_ACCESS_UNTIL}, shown on the plan before you pay.`,
  },
  {
    n: 3,
    label: "PapaCambridge AI",
    text: "Study Assistant, Mark My Answers, AI Instructor 24/7 Calling and Ultra AI Reasoning give AI-generated help and estimated marks. Check answers against your syllabus and mark schemes.",
  },
];

/* ---------- Levels ---------- */

export interface PlanLevel {
  /** URL value (`?level=`). */
  readonly id: string;
  readonly name: string;
  /** The curriculum qualification whose subjects the level covers. */
  readonly qualification: string;
  /**
   * The shop's "Level" option values this plan level may buy (AS Level: "as"), when its qualification
   * sells several levels; left out, every value. A plan never prices another level's options.
   */
  readonly levelValues?: readonly string[];
}

/**
 * CAIE's plan levels, in the owner's words and order (owner brief, 14 Dec 2026). AS Level, A Level and
 * Both AS & A Level all draw on the curriculum's "AS & A Level" subjects.
 */
const CAIE_LEVELS: readonly PlanLevel[] = [
  { id: "o-level", name: "O Level", qualification: "o-level" },
  { id: "igcse", name: "IGCSE", qualification: "igcse" },
  { id: "as-level", name: "AS Level", qualification: "as-a-level", levelValues: ["as"] },
  { id: "a-level", name: "A Level", qualification: "as-a-level", levelValues: ["a"] },
  { id: "as-and-a-level", name: "Both AS & A Level", qualification: "as-a-level" },
];

/** The levels a board's plans are sold for: CAIE's five, else the board's own qualifications (none invented). */
export function planLevels(board: BoardSlug): readonly PlanLevel[] {
  if (board === "caie") return CAIE_LEVELS;
  return getQualifications(board).map((qualification) => ({ id: qualification.slug, name: qualification.name, qualification: qualification.slug }));
}

export function planLevel(board: BoardSlug, id: string | null | undefined): PlanLevel | null {
  return planLevels(board).find((level) => level.id === id) ?? null;
}

/* ---------- The shared price calculation ---------- */

/**
 * The selection without one paid line of its quote, by the line's id (`added-{variant}` or
 * `product-{line}`, as `planQuote` names them): how the live summary's Remove and step 3's own Remove
 * change the same selection. What the plan includes is never removed this way.
 */
export function selectionWithout(selection: AddonSelection, lineId: string): AddonSelection {
  // Paid lines only: what the plan includes follows from the subject, its zone and answers, never removed from the summary.
  if (lineId.startsWith("added-")) {
    const id = lineId.slice("added-".length);
    return { ...selection, added: selection.added.filter((entry) => entry !== id) };
  }
  if (lineId.startsWith("product-")) {
    const id = lineId.slice("product-".length);
    return { ...selection, products: (selection.products ?? []).filter((entry) => entry !== id) };
  }
  return selection;
}

/**
 * A subject's answers to the essential questions of the Subjects step (lib/plan-included.ts), by question
 * id ("tier" → ["extended"], "variants" → ["v1", "v2"]): only what its mapping can't decide, and its variants.
 */
export type PlanAnswers = Readonly<Record<string, readonly string[]>>;

/**
 * The student's add-ons, each a shop variation by its cart line id (`lineIdFor`). `includes` are what the
 * plan includes for the subject: its included products' variations. Never chosen by the student (owner brief
 * "Simplify Student Plan Checkout", 17 Dec 2026): they follow from the subject, its plan and the answers
 * (`PlanAddonOffer.included`), so a quote fills them in and a link never carries them. `added` are paid
 * Predicted Papers variants, each at its own price.
 */
export interface AddonSelection {
  /**
   * Always null in a quote: no plan includes a Predicted Papers variant (owner, 17 and 18 Dec 2026). Kept so
   * older links and stored demo orders still read; a value given is ignored, never charged or kept.
   */
  readonly included: string | null;
  readonly added: readonly string[];
  /**
   * The one subject the plan covers, by its curriculum slug (owner brief "Subject-Based Student Plans",
   * 16 Dec 2026): a plan never covers every subject of its level. Chosen by the student, never assumed.
   */
  readonly subject?: string | null;
  /**
   * The plan's own included products for its subject: one shop variation per included product and paper
   * sat (the plan's years and package), never charged. Filled in by the quote.
   */
  readonly includes?: readonly string[];
  /** The subject's answers to its essential questions (`answers=`). */
  readonly answers?: PlanAnswers;
  /** Other shop products added to the plan: each one variation of one product, at its own price. */
  readonly products?: readonly string[];
  /** The AI Pro pass (Go and Plus only). */
  readonly pass?: boolean;
  /** The chosen AI credit pack's id. */
  readonly credits?: string | null;
  /**
   * This subject's own Student Plan, when the student chose one for it on the plans page's Subjects step
   * (owner brief "Simplify the Subject Selection Page", 17 Dec 2026: each subject its own Go, Plus, Pro or
   * Ultra). Null or absent: the purchase's plan, the one chosen in step 1 (`planOf`).
   */
  readonly plan?: StudentPlanId | null;
}

/** The plan a subject is bought on: its own, else the purchase's (step 1's). */
export function planOf(selection: Pick<AddonSelection, "plan">, purchase: StudentPlanTier): StudentPlanTier {
  return selection.plan ? studentPlan(selection.plan) : purchase;
}

export const NO_ADDONS: AddonSelection = { included: null, added: [], subject: null, includes: [], products: [], pass: false, credits: null };

/* ---------- Shop products as add-ons (owner brief, 16 Dec 2026) ---------- */

/**
 * The shop categories step 2 offers beside Predicted Papers, in the shop's order. Predicted Papers keep
 * their own picker in step 3, every variant at its own price (none is included). Courses aren't offered here yet: they
 * have their own pages and sample price, and which courses a plan's video benefits cover isn't decided.
 */
export const PLAN_PRODUCT_CATEGORIES: readonly ProductType[] = [
  "compiled-past-papers",
  "topical-papers",
  "topical-solved-papers",
  "yearly-solved-papers",
  "practice-papers",
  "notes-and-books",
];

/**
 * One shop variation as plan coverage reads it (16 Dec 2026): its product, category and option values by
 * attribute ("years": ["y3"], "package": ["pkg-basic"]). Built from the shop's own
 * configuration (`variationFacts` in lib/plan-addon-view.ts), so the rules below never guess an option.
 */
export interface VariationFacts {
  readonly product: string;
  readonly category: ProductType;
  readonly values: Readonly<Partial<Record<string, readonly string[]>>>;
}

/**
 * What a plan benefit includes of a shop category, option by option (owner brief, 16 Dec 2026: coverage
 * is decided per product variation, never for a whole category). `where` names, per option attribute,
 * the values the plan includes; an attribute left out means every value. Every benefit in `benefits`
 * is needed. Bulk Downloading (Compiled Past Papers) covers every available year (owner, 18 Dec 2026: `allYears`);
 * topicals and Yearly Solved Past Papers cover the plan's years (`TOPICAL_YEARS`, `YEARLY_SOLVED_YEARS`);
 * "written solutions" is read as the shop's Basic package (PRODUCT, open decisions).
 */
export interface PlanCoverageRule {
  readonly benefits: readonly string[];
  /** The plans the rule is for; left out, every plan with its benefits (the topicals' years differ by plan, `TOPICAL_YEARS`). */
  readonly plans?: readonly StudentPlanId[];
  readonly category: ProductType;
  readonly where?: Readonly<Partial<Record<"years" | "package", readonly string[]>>>;
  /**
   * Every year the shop sells the product for (owner, 18 Dec 2026: Bulk Downloading includes all available
   * years): for each paper and variant, the option with the most years ("Latest 10 years" where sold).
   */
  readonly allYears?: true;
  /** What it includes, in words, for the picker's note: "the latest 3 years, Basic package". */
  readonly summary?: string;
  /**
   * The shop product the plan includes one of, by its step 2 name ("Compiled Past Papers"): an included
   * product the student sets up for the plan's subject (`planSlots`).
   */
  readonly title: string;
}

export const PLAN_COVERAGE: readonly PlanCoverageRule[] = [
  // Bulk Downloading: every available year on every plan (owner, 18 Dec 2026; was the latest 3 years).
  {
    benefits: [BULK_DOWNLOAD_BENEFIT],
    category: "compiled-past-papers",
    allYears: true,
    summary: "every year Compiled Past Papers are sold for",
    title: BULK_DOWNLOAD_BENEFIT,
  },
  // Topicals: 3 years on Plus, 5 on Pro and Ultra (owner, 17 Dec 2026; `TOPICAL_YEARS`).
  ...([["plus"], ["pro", "ultra"]] as const).flatMap((plans): PlanCoverageRule[] => {
    const years = TOPICAL_YEARS[plans[0]]!;
    return [
      {
        benefits: ["Topical Past Papers"],
        plans,
        category: "topical-papers",
        where: { years: [`y${years}`] },
        summary: `the latest ${years} years of Topical Past Papers`,
        title: "Topical Past Papers",
      },
      {
        benefits: ["Topical Solved Past Papers"],
        plans,
        category: "topical-solved-papers",
        where: { years: [`y${years}`], package: ["pkg-basic"] },
        summary: `the latest ${years} years of Topical Solved Past Papers, Basic package`,
        title: "Topical Solved Past Papers",
      },
    ];
  }),
  {
    benefits: ["Yearly Solved Past Papers"],
    category: "yearly-solved-papers",
    // Ultra's years (`YEARLY_SOLVED_YEARS`): 5 since 18 Dec 2026 (owner), was 3.
    where: { years: [`y${YEARLY_SOLVED_YEARS}`], package: ["pkg-basic"] },
    summary: `the latest ${YEARLY_SOLVED_YEARS} years of Yearly Solved Past Papers, Basic package`,
    title: "Yearly Solved Past Papers",
  },
  { benefits: ["Practice/Mock Papers"], category: "practice-papers", title: "Practice/Mock Papers" },
  // The benefit and the product have one name, Revision Notes (owner briefs, 14 and 18 Dec 2026).
  { benefits: ["Revision Notes"], category: "notes-and-books", title: "Revision Notes" },
];

/** The rules a plan has every benefit of. */
export function planCoverageRules(tier: StudentPlanTier): readonly PlanCoverageRule[] {
  return PLAN_COVERAGE.filter((rule) => (!rule.plans || rule.plans.includes(tier.id)) && rule.benefits.every((name) => tier.includes.includes(name)));
}

/**
 * One product a plan includes for its subject: each product its benefits include, with the options the
 * plan allows, never Predicted Papers (owner, 17 and 18 Dec 2026). Set up without the student (owner brief
 * "Simplify Student Plan Checkout", 17 Dec 2026: lib/plan-included.ts). `id` is the add-ons step's category
 * id, the shop's product type ("compiled-past-papers", "topical-solved-papers"…).
 */
export interface PlanSlot {
  readonly id: string;
  readonly title: string;
  readonly rule: PlanCoverageRule;
}

/** Everything a plan includes for a subject, in the shop's order. */
export function planSlots(tier: StudentPlanTier): readonly PlanSlot[] {
  return planCoverageRules(tier).map((rule) => ({ id: rule.category, title: rule.title, rule }));
}

/** Whether a rule's plan gives this exact variation: its category, and every option it fixes (years, package). */
export function ruleAllows(rule: PlanCoverageRule, facts: VariationFacts): boolean {
  if (rule.category !== facts.category) return false;
  return (Object.entries(rule.where ?? {}) as [string, readonly string[]][]).every(([attribute, allowed]) => {
    const values = facts.values[attribute] ?? [];
    return values.length > 0 && values.every((value) => allowed.includes(value));
  });
}

/** A shop category the plan includes whole, whatever its options (a rule with no `where`, and not only the subject's papers in every year). */
export function planIncludesCategory(tier: StudentPlanTier, category: ProductType): boolean {
  return planCoverageRules(tier).some((rule) => rule.category === category && !rule.where && !rule.allYears);
}

const PACKAGE_RANK: Readonly<Record<string, number>> = { "pkg-basic": 1, "pkg-pro": 2, "pkg-premium": 3 };
const yearsOf = (id: string) => Number(/^y(\d+)$/.exec(id)?.[1] ?? Number.NaN);

/** Whether a value holds everything a rule value gives: more years or a fuller package. */
function contains(attribute: string, value: string, wanted: string): boolean {
  if (value === wanted) return true;
  if (attribute === "years") return yearsOf(value) >= yearsOf(wanted);
  if (attribute === "package") return (PACKAGE_RANK[value] ?? 0) >= (PACKAGE_RANK[wanted] ?? Number.POSITIVE_INFINITY);
  return false;
}

/**
 * What a plan includes for its subject, which decides how a paid add-on stands to it: the plan's subject,
 * the included products' and variant's options, and whether they are known yet (`ready`: the subject's
 * variants and essential answers are given).
 */
export interface PlanSetup {
  readonly subject: string | null;
  readonly included: readonly VariationFacts[];
  readonly ready: boolean;
}

export const NO_SETUP: PlanSetup = { subject: null, included: [], ready: false };

/**
 * How a plan stands to one shop variation (owner brief "Simplify Student Plan Checkout", 17 Dec 2026: the
 * plan's included products follow from its subject and answers, never set up by the student):
 * - "included": an included product or variant already gives it, so it is never charged again;
 * - "coverage": the plan subject's included product with more (other papers or variants, 5 or 10 years);
 * - "upgrade": a fuller package than the plan includes;
 * - "pending": the subject, its variants or an essential answer isn't given yet and the plan includes products
 *   of this kind, so whether the plan gives it can't be told: never an add-on until then (owner brief "Fix
 *   Incorrect Charges for Included Student Plan Products", 16 Dec 2026);
 * - "extra": anything else, another subject's products among them.
 * Coverage and upgrades are sold at full price: no upgrade price is set (open decision).
 */
export type PlanCoverKind = "included" | "coverage" | "upgrade" | "pending" | "extra";

export function planCoverKind(tier: StudentPlanTier, line: { readonly subjectId: string; readonly facts: VariationFacts }, setup: PlanSetup = NO_SETUP): PlanCoverKind {
  const { facts } = line;
  if (setup.included.some((included) => coveredByIncluded(included, facts))) return "included";
  const ownKind = planCoverageRules(tier).some((rule) => rule.category === facts.category);
  // Without a subject, a product the plan includes can't be judged yet, never a paid add-on.
  if (!setup.subject) return ownKind ? "pending" : "extra";
  if (line.subjectId !== setup.subject) return "extra";
  // The subject's own product of a kind the plan includes, before its zone and answers say what is included.
  if (!setup.ready && ownKind) return "pending";
  // An upgrade outranks more coverage when several rules overlap.
  let upgrade = false;
  let overlaps = false;
  for (const rule of planCoverageRules(tier)) {
    if (rule.category !== facts.category) continue;
    if (ruleAllows(rule, facts)) {
      overlaps = true;
      continue;
    }
    const where = Object.entries(rule.where ?? {}) as [string, readonly string[]][];
    const values = (attribute: string) => facts.values[attribute] ?? [];
    if (where.every(([attribute, allowed]) => values(attribute).some((value) => allowed.some((wanted) => contains(attribute, value, wanted))))) {
      overlaps = true;
      upgrade ||= values("package").some((value) => !(rule.where?.package ?? [value]).includes(value));
    }
  }
  return upgrade ? "upgrade" : overlaps ? "coverage" : "extra";
}

/**
 * True when a variation gives nothing beyond an included one: the same product and options at the same or a
 * lower package, or fewer years. It is never charged (the included product would be paid twice).
 */
export function coveredByIncluded(included: VariationFacts, candidate: VariationFacts): boolean {
  if (included.product !== candidate.product) return false;
  const attributes = new Set([...Object.keys(included.values), ...Object.keys(candidate.values)]);
  for (const attribute of attributes) {
    const a = (included.values[attribute] ?? []).join("+");
    const b = (candidate.values[attribute] ?? []).join("+");
    // A fuller package, or more years, holds the candidate's (a plan's 5 years of topicals hold the latest 3).
    if (attribute === "package" || attribute === "years") {
      if (!contains(attribute, a, b)) return false;
    } else if (a !== b) return false;
  }
  return true;
}

/** A shop product added to a plan: one variation of one product, priced as the shop prices it. */
export interface PlanProductAddon {
  /** The cart line id (`lineIdFor`), also its id in the URL. */
  readonly id: string;
  readonly product: string;
  readonly category: ProductType;
  readonly board: BoardSlug;
  /** The curriculum qualification (`PlanLevel.qualification`). */
  readonly qualification: string;
  /** "Mathematics 0580 Topical Past Papers". */
  readonly label: string;
  /** "Mathematics 0580". */
  readonly subject: string;
  /** Its subject's curriculum slug ("mathematics-0580"): what a plan's subject is matched by. */
  readonly subjectId: string;
  /** The chosen options: "Latest 3 years · Paper 1 · Variant 1". */
  readonly detail: string;
  /** The same options one by one, with the shop attribute each belongs to. */
  readonly parts?: readonly { readonly attribute: string; readonly text: string }[];
  readonly price: PricingPrice;
  readonly sample?: string;
  /** Its options as plan coverage reads them. */
  readonly facts: VariationFacts;
  /** A bundle value is chosen ("All variants", "Both AS & A Level"). */
  readonly bundle: boolean;
}

/** The products that can be priced with a plan at a board and level: the student's own, never another board's. */
export function productsForLevel(products: readonly PlanProductAddon[], board: BoardSlug, level: PlanLevel): PlanProductAddon[] {
  return products.filter((product) => product.board === board && product.qualification === level.qualification);
}

/**
 * An approved add-on discount: "percent" takes `value` per cent off each eligible add-on, "amount" takes
 * `value` US dollars off their sum. None is approved, so `ADDON_DISCOUNTS` is empty and no total
 * shows a saving; the calculation applies one the moment it is.
 */
export interface AddonDiscount {
  readonly id: string;
  readonly label: string;
  readonly kind: "percent" | "amount";
  readonly value: number;
}

export const ADDON_DISCOUNTS: readonly AddonDiscount[] = [];

/**
 * Categories no add-on discount ever reaches, by their stable id (owner, 16 Dec 2026): Predicted Papers
 * are always charged at their full individual prices, whatever their level, and no percentage, amount
 * or bundle discount lowers them, directly or by being counted in a discounted sum.
 */
export const NO_DISCOUNT_CATEGORIES: readonly ProductType[] = ["predicted-papers"];

/** Whether an add-on discount may lower this line: a charged shop product outside `NO_DISCOUNT_CATEGORIES`. */
export function discountEligible(line: QuoteLine): boolean {
  return line.kind === "product" && !line.included && line.price !== null && line.category !== undefined && !NO_DISCOUNT_CATEGORIES.includes(line.category);
}

/**
 * What a plan's add-ons can be priced from: the shop lines the selection names, resolved for the board
 * and level (Predicted Papers and other products alike; unknown ids are simply absent), the level's
 * subjects, and what the plan includes for the chosen subject (lib/plan-included.ts).
 */
export interface PlanAddonOffer {
  readonly lines?: readonly PlanProductAddon[];
  /** The subjects a plan can cover at the board and level, by slug; a subject outside them is dropped. */
  readonly subjects?: readonly string[];
  /** Those subjects' names by slug ("Mathematics 0580"), so an order can name a subject with nothing chosen yet. */
  readonly subjectLabels?: Readonly<Record<string, string>>;
  /**
   * What the plan includes for the chosen subject, worked out from its answers (its variants among them): every
   * included product's variations (line ids, each in `lines`), never a Predicted Papers variant.
   */
  readonly included?: readonly string[];
  /** True while the subject's variants or an essential answer are missing, so what it includes isn't known yet. */
  readonly detailsMissing?: boolean;
  /**
   * How many paper variants the plan covers for the subject (owner, 17 Dec 2026): each adds the plan's
   * price again. Worked out from the subject's answers as the included products are; left out, one.
   */
  readonly variants?: number;
  /** AI credit packs (not sold with a plan since 15 Dec 2026; kept for the calculation). */
  readonly packs?: readonly CreditPack[];
}

/** A line the quote left out, named in the summary rather than dropped without a word. */
export interface LeftOutLine {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
}

interface CleanSelection {
  readonly selection: AddonSelection;
  /** Products the student added that an included product already gives (after a change of plan or variants, say). */
  readonly alreadyIncluded: readonly LeftOutLine[];
}

const ANSWER_ID = /^[a-z0-9-]{1,24}$/;
const ANSWER_VALUE = /^[a-z0-9-]{1,40}$/;

/** Answers with short ids and values only, at most 12 of each. */
function cleanAnswers(answers: PlanAnswers | undefined): PlanAnswers {
  const out: Record<string, readonly string[]> = {};
  for (const [id, values] of Object.entries(answers ?? {}).slice(0, 12)) {
    const kept = [...new Set(values)].filter((value) => ANSWER_VALUE.test(value)).slice(0, 12);
    if (ANSWER_ID.test(id) && kept.length) out[id] = kept;
  }
  return out;
}

const SUBJECT_ID = /^[a-z0-9-]{1,80}$/;

function cleanSelection(tier: StudentPlanTier, selection: AddonSelection, offer: PlanAddonOffer): CleanSelection {
  const packs = offer.packs ?? [];
  const pass = Boolean(selection.pass) && aiAddon("ai-pro-pass").plans.includes(tier.id);
  const credits =
    selection.credits && aiAddon("ai-credits").plans.includes(tier.id) && packs.some((pack) => pack.id === selection.credits) ? selection.credits : null;
  const byId = new Map((offer.lines ?? []).map((line) => [line.id, line]));
  const named = (line: PlanProductAddon): LeftOutLine => ({ id: line.id, label: line.label, detail: line.detail });
  const wanted = selection.subject ?? null;
  const subject = wanted && SUBJECT_ID.test(wanted) && (!offer.subjects || offer.subjects.includes(wanted)) ? wanted : null;
  const alreadyIncluded: LeftOutLine[] = [];
  const answers = cleanAnswers(selection.answers);

  // What the plan includes: worked out for the subject (`offer.included`), never chosen, and only lines that
  // fit the plan: the subject's own products its rules give, never Predicted Papers (owner, 17 and 18 Dec 2026).
  const own = (id: string) => {
    const line = byId.get(id);
    return line && subject && line.subjectId === subject ? line : undefined;
  };
  const slots = planSlots(tier);
  const fromOffer = subject ? (offer.included ?? []).flatMap((id) => own(id) ?? []) : [];
  const includes = [...new Set(fromOffer.filter((line) => line.category !== "predicted-papers" && slots.some((slot) => ruleAllows(slot.rule, line.facts))).map((line) => line.id))];
  const givenBy = includes.map((id) => byId.get(id)!.facts);

  // No other product is added to a plan (owner, 17 Dec 2026: Predicted Papers are step 3's one add-on); an
  // earlier link's product is left out, and one an included product already gives is named.
  const products: string[] = [];
  for (const id of new Set(selection.products ?? [])) {
    const line = byId.get(id);
    if (line && line.category !== "predicted-papers" && givenBy.some((facts) => coveredByIncluded(facts, line.facts))) alreadyIncluded.push(named(line));
  }

  // The subject's own plan and answers ride along unchanged, so a link built from the quote keeps them.
  const kept = { ...(selection.plan ? { plan: selection.plan } : {}), ...(Object.keys(answers).length ? { answers } : {}) };
  // `included` stays null: no plan includes a Predicted Papers variant, so an older link's is ignored, never charged or kept.
  if (tier.predicted === "none") return { selection: { included: null, added: [], subject, includes, pass, credits, products, ...kept }, alreadyIncluded };
  // Every Predicted Papers variant chosen is a paid add-on at its own price.
  const added = [...new Set(selection.added)].filter((id) => byId.get(id)?.category === "predicted-papers");
  return { selection: { included: null, added, subject, includes, pass, credits, products, ...kept }, alreadyIncluded };
}

/**
 * A valid selection for a plan: unknown and repeated lines dropped; a subject the level offers; the
 * included products those the offer works out for the subject (`PlanAddonOffer.included`), with options the
 * plan allows (`ruleAllows`); paid Predicted Papers variants each at their own price, never included
 * (`included` is always null); nothing on a plan without Predicted Papers.
 */
export function normalizeSelection(tier: StudentPlanTier, selection: AddonSelection, offer: PlanAddonOffer = {}): AddonSelection {
  return cleanSelection(tier, selection, offer).selection;
}

/** What the plan includes for its subject, from a quote, for `planCoverKind`. */
export function planSetup(quote: Pick<PlanQuote, "selection" | "problems">, lines: readonly PlanProductAddon[]): PlanSetup {
  const byId = new Map(lines.map((line) => [line.id, line]));
  const { selection } = quote;
  const chosen = (selection.includes ?? []).flatMap((id) => byId.get(id) ?? []);
  return { subject: selection.subject ?? null, included: chosen.map((line) => line.facts), ready: setupComplete(quote) };
}

export interface QuoteLine {
  readonly id: string;
  /** No quote has an "included-variant" line: no plan includes Predicted Papers (owner, 17 and 18 Dec 2026). */
  readonly kind: "plan" | "included-product" | "variant" | "product" | "discount" | "pass" | "credits";
  readonly label: string;
  /** A shop product's chosen options. */
  readonly detail?: string;
  /** The shop category, by its stable id: Predicted Papers lines are "predicted-papers" (never discounted). */
  readonly category?: ProductType;
  /** Null: the price is not confirmed. */
  readonly price: PricingPrice | null;
  /** An included variant or product: shown as "Included", never charged. */
  readonly included?: boolean;
  /** A synthetic sample's note (fixture environment only). */
  readonly sample?: string;
  /** A shop product's options one by one, with the attribute each belongs to (to show included products together). */
  readonly parts?: readonly { readonly attribute: string; readonly text: string }[];
}

/**
 * A quote's included lines with one row per included product (owner brief "Simplify Student Plan Checkout",
 * 17 Dec 2026: an included product holds one shop variation per paper sat): rows of the same product are
 * joined, each option listed once ("Latest 3 years · Paper 2, Paper 4 · Variant 1"). For showing only: the
 * quote and the order keep every variation.
 */
export function mergeIncludedLines(lines: readonly QuoteLine[]): QuoteLine[] {
  const out: QuoteLine[] = [];
  const merged = new Map<string, { index: number; parts: Map<string, string[]> }>();
  for (const line of lines) {
    const key = line.kind === "included-product" && line.parts ? `${line.label}|${line.sample ?? ""}` : null;
    const seen = key ? merged.get(key) : undefined;
    if (!key || !line.parts) {
      out.push(line);
      continue;
    }
    if (!seen) {
      merged.set(key, { index: out.length, parts: new Map(line.parts.map((part) => [part.attribute, [part.text]])) });
      out.push(line);
      continue;
    }
    for (const part of line.parts) {
      const texts = seen.parts.get(part.attribute) ?? [];
      if (!texts.includes(part.text)) texts.push(part.text);
      seen.parts.set(part.attribute, texts);
    }
    const parts = [...seen.parts].map(([attribute, texts]) => ({ attribute, text: texts.join(", ") }));
    out[seen.index] = { ...out[seen.index]!, parts, detail: parts.map((part) => part.text).join(" · ") };
  }
  return out;
}

/**
 * Why a quote has no total ("…-missing", "mixed-currency"), or what must still be chosen before checkout
 * ("subject-required"; "details-required": the variants or an essential answer of the Subjects step). Only the
 * first three hide the total: a plan still being chosen shows what it costs so far.
 */
export type QuoteProblem = "plan-price-missing" | "addon-price-missing" | "mixed-currency" | "subject-required" | "details-required" | "other-subject";

const SETUP_PROBLEMS: readonly QuoteProblem[] = ["subject-required", "details-required"];

export interface PlanQuote {
  readonly tier: StudentPlanTier;
  readonly selection: AddonSelection;
  readonly lines: readonly QuoteLine[];
  /** Every paid Predicted Papers variant chosen (none is ever included). */
  readonly variantCount: number;
  /**
   * The paper variants the plan covers for its subject ("Variant 1, Variant 2"), at least 1: each adds the
   * plan's price again (owner, 17 Dec 2026: "every variant adds same cost"). `PlanAddonOffer.variants`.
   */
  readonly planVariants: number;
  /** The plan's price for its subject: `tier.price` times `planVariants`. */
  readonly planPrice: PricingPrice;
  /** The add-on cost on its own before any discount, when every chosen add-on has a price in one currency. */
  readonly addonTotal: PricingPrice | null;
  /** What approved add-on discounts take off (shown as a saving), or null when none applies. */
  readonly savings: PricingPrice | null;
  /** One total in one currency, or null with the reason in `problems` (never a misleading figure). */
  readonly total: PricingPrice | null;
  readonly problems: readonly QuoteProblem[];
  /**
   * Products in the selection that an included product already gives, so they are left out and never
   * charged (after a change of plan or variants, say): named in the live summary rather than dropped without a word.
   */
  readonly alreadyIncluded: readonly LeftOutLine[];
  /**
   * Paid add-ons chosen before the subject's details are known (its subject, variants or an essential answer):
   * kept, shown and removable, but not charged or counted in any total until they are, when each is judged
   * again (`addonsOpen`), so one the plan turns out to include is never charged. Never in `lines`, so no
   * order can carry one. Once they are known, add-ons are added and removed in any order (owner, 17 Dec 2026).
   */
  readonly held: readonly QuoteLine[];
}

/** True once the plan's subject and its details (variants, essential answers) are given. Checkout waits for this. */
export function setupComplete(quote: Pick<PlanQuote, "problems">): boolean {
  return !quote.problems.some((problem) => SETUP_PROBLEMS.includes(problem));
}

/**
 * True once add-ons can be added and charged: the subject and its details are known, so what the plan
 * includes is known (owner brief "Simplify Student Plan Checkout", 17 Dec 2026). Nothing the plan includes
 * is ever charged: an add-on is offered only where the plan doesn't give it (`planCoverKind`), and each
 * quote judges every add-on again (`cleanSelection`: one an included product now gives is left out, and named).
 */
export function addonsOpen(quote: Pick<PlanQuote, "problems">): boolean {
  return setupComplete(quote);
}

/** True when nothing is left to choose: the subject and its details given, and one total. */
export function quoteReady(quote: PlanQuote): boolean {
  return !quote.problems.length && quote.total !== null;
}

/* ---------- Several subjects in one purchase (owner brief "Multi-Subject Student Plans", 16 Dec 2026) ---------- */

/**
 * At most this many subjects in one purchase: a bound on what one link and one checkout carry (each subject's
 * set-ups and add-ons ride in the URL), not a commercial rule. No multi-subject price is set: each costs the plan's price.
 */
export const PLAN_MAX_SUBJECTS = 10;

/**
 * One plan bought for several subjects: one Student Plan per subject, each with its own set-up, variants
 * and Predicted Papers add-ons, priced by its own `planQuote`; then added up once, here, into one
 * order with one total. No discount comes from buying several (none is approved).
 */
export interface PurchaseQuote {
  /** The purchase's plan, chosen in step 1: each subject's unless it has its own (`PlanQuote.tier`). */
  readonly tier: StudentPlanTier;
  /** One quote per subject, in the order the subjects were added, each at its own plan. */
  readonly subjects: readonly PlanQuote[];
  /** The plans alone: each subject's plan price, added up. */
  readonly planTotal: PricingPrice | null;
  /** True when any subject has a charged add-on. */
  readonly hasAddons: boolean;
  /** The charged add-ons of every subject before discounts, or null when one has no price. */
  readonly addonTotal: PricingPrice | null;
  readonly savings: PricingPrice | null;
  /** One total in one currency, or null with the reason in `problems`. */
  readonly total: PricingPrice | null;
  /** Every subject's problems, once each, and "other-subject" for a misplaced line. */
  readonly problems: readonly QuoteProblem[];
  /**
   * Paid lines listed under one subject but for another subject of the same purchase, which has its own plan
   * (only an edited link can do this): never priced into an order, as that subject's plan may already include it.
   */
  readonly misplaced: readonly { readonly index: number; readonly lineId: string }[];
}

/** The shop line id of a paid quote line (`added-{id}`, `product-{id}`), else null. */
function paidLineShopId(line: QuoteLine): string | null {
  if (line.kind === "variant" && line.id.startsWith("added-")) return line.id.slice("added-".length);
  if (line.kind === "product" && line.id.startsWith("product-")) return line.id.slice("product-".length);
  return null;
}

/**
 * Adds up every subject's own quote into one purchase (owner brief "Multi-Subject Student Plans", 16 Dec
 * 2026). Nothing is priced again here: each figure is a subject's `planQuote`. `subjectOf` names the subject
 * a shop line is for, so a paid line for another subject of this purchase is caught (`misplaced`).
 */
export function purchaseQuote(tier: StudentPlanTier, quotes: readonly PlanQuote[], subjectOf: (shopLineId: string) => string | null = () => null): PurchaseQuote {
  const subjects = new Set(quotes.flatMap((quote) => (quote.selection.subject ? [quote.selection.subject] : [])));
  const misplaced = quotes.flatMap((quote, index) =>
    quote.lines.flatMap((line) => {
      const id = paidLineShopId(line);
      const subject = id ? subjectOf(id) : null;
      return subject && subject !== quote.selection.subject && subjects.has(subject) ? [{ index, lineId: line.id }] : [];
    }),
  );
  const order: readonly QuoteProblem[] = ["plan-price-missing", "addon-price-missing", "mixed-currency", "subject-required", "details-required", "other-subject"];
  const raised = new Set<QuoteProblem>(quotes.flatMap((quote) => quote.problems));
  if (misplaced.length) raised.add("other-subject");
  const problems = order.filter((problem) => raised.has(problem));
  const charged = (quote: PlanQuote) => quote.lines.some((line) => line.kind !== "plan" && line.kind !== "discount" && !line.included);
  const hasAddons = quotes.some(charged);
  // Each subject at its own plan's price (they may differ: owner brief, 17 Dec 2026).
  const plans = sum(quotes.map((quote) => quote.planPrice));
  const addons = sum(quotes.filter(charged).map((quote) => quote.addonTotal));
  const saved = quotes.flatMap((quote) => (quote.savings ? [quote.savings] : []));
  const savings = saved.length ? sum(saved).total : null;
  const totals = sum(quotes.map((quote) => quote.total));
  return {
    tier,
    subjects: quotes,
    planTotal: quotes.some((quote) => quote.tier.price.amount === null) ? null : plans.total,
    hasAddons,
    addonTotal: hasAddons ? addons.total : null,
    savings,
    total: quotes.length && quotes.every((quote) => quote.total) ? totals.total : null,
    problems,
    misplaced,
  };
}

/** True when the whole purchase can go to checkout: every subject and its details given, one total, nothing misplaced. */
export function purchaseReady(purchase: PurchaseQuote): boolean {
  return purchase.subjects.length > 0 && !purchase.problems.length && purchase.total !== null;
}

/** True when any subject's quote has a synthetic sample price (fixture environment only). */
export function purchaseHasSamplePrices(purchase: PurchaseQuote): boolean {
  return purchase.subjects.some(quoteHasSamplePrices);
}

function sum(prices: readonly (PricingPrice | null)[]): { total: PricingPrice | null; problem: QuoteProblem | null } {
  if (prices.some((price) => !price || price.amount === null || price.currency === null)) return { total: null, problem: "addon-price-missing" };
  const currencies = new Set(prices.map((price) => price!.currency));
  if (currencies.size > 1) return { total: null, problem: "mixed-currency" };
  const [currency = PRICING_CURRENCY] = currencies;
  // Whole cents, so 0.1 + 0.2 never shows as 0.30000000000000004.
  const cents = prices.reduce((all, price) => all + Math.round((price!.amount ?? 0) * 100), 0);
  return { total: { amount: cents / 100, currency }, problem: null };
}

/** The plan line's detail: the variants its study resources are for, and "2 × $149" where each adds the plan's price. */
function planDetail(selection: AddonSelection, planVariants: number, tier: StudentPlanTier): { detail?: string } {
  const ids = selection.answers?.variants ?? [];
  const names = ids.map((id) => (/^v\d+$/.test(id) ? `Variant ${id.slice(1)}` : id));
  const each = planVariants > 1 ? `${planVariants} × ${priceLabel(tier.price)}` : null;
  const detail = [names.length ? `Study resources for ${names.join(", ")}` : null, each].filter(Boolean).join(" · ");
  return detail ? { detail } : {};
}

/** How a Predicted Papers line's name starts ("Predicted Papers: Mathematics 0580"); the live summary leaves it out under its own heading. */
export const PREDICTED_LINE_PREFIX = "Predicted Papers: ";

/**
 * The one price calculation for the plan card, the configurator, the purchase summary and the cart:
 * the plan's price plus only what is charged, never its included products (owner
 * briefs, 15 and 16 Dec 2026). What the plan includes comes from the offer, worked out from the subject,
 * its answers (owner brief "Simplify Student Plan Checkout", 17 Dec 2026). A plan still being
 * chosen (no subject, missing variants or answer) keeps its total, so the summary shows the amount so far;
 * `problems` says what checkout needs. Until then no paid add-on is charged: each waits in `held` (owner
 * brief "Fix Incorrect Charges for Included Student Plan Products", 16 Dec 2026), so a product the plan
 * turns out to include can never raise the total. After it, add-ons are charged in any order.
 */
export function planQuote(tier: StudentPlanTier, selection: AddonSelection, offer: PlanAddonOffer = {}, discounts: readonly AddonDiscount[] = ADDON_DISCOUNTS): PlanQuote {
  const { selection: clean, alreadyIncluded } = cleanSelection(tier, selection, offer);
  const packs = offer.packs ?? [];
  const byId = new Map((offer.lines ?? []).map((line) => [line.id, line]));
  const priceOrNull = (price: PricingPrice | null) => (price && price.amount !== null ? price : null);
  const planVariants = Math.max(1, Math.floor(offer.variants ?? 1));
  const planPrice: PricingPrice = tier.price.amount === null ? tier.price : { ...tier.price, amount: Math.round(tier.price.amount * planVariants * 100) / 100 };
  const lines: QuoteLine[] = [
    // "Study resources for Variant 1, Variant 2 · 2 × $149": each variant at the plan's price (owner, 17 Dec 2026), for
    // the plan's own study resources, never Predicted Papers (owner, 18 Dec 2026), as the steps' summary says.
    { id: tier.id, kind: "plan", label: `${tier.name} plan`, price: priceOrNull(planPrice), ...planDetail(clean, planVariants, tier) },
  ];

  const problems: QuoteProblem[] = [];
  if (offer.subjects && offer.subjects.length > 0 && !clean.subject) problems.push("subject-required");
  else if (offer.detailsMissing) problems.push("details-required");
  // A paid add-on chosen before the subject's details waits, uncharged (`held`); after them, each is charged at once (`addonsOpen`).
  const held: QuoteLine[] = [];
  const variantLines = addonsOpen({ problems }) ? lines : held;
  const productLines = variantLines;

  for (const id of clean.includes ?? []) {
    const product = byId.get(id)!;
    lines.push({
      id: `includes-${product.id}`,
      kind: "included-product",
      label: product.label,
      detail: product.detail,
      category: product.category,
      price: null,
      included: true,
      sample: product.sample,
      ...(product.parts ? { parts: product.parts } : {}),
    });
  }
  for (const id of clean.added) {
    const variant = byId.get(id)!;
    variantLines.push({
      id: `added-${variant.id}`,
      kind: "variant",
      label: `${PREDICTED_LINE_PREFIX}${variant.subject}`,
      detail: variant.detail,
      category: "predicted-papers",
      price: priceOrNull(variant.price),
      sample: variant.sample,
    });
  }
  for (const id of clean.products ?? []) {
    const product = byId.get(id)!;
    productLines.push({
      id: `product-${product.id}`,
      kind: "product",
      label: product.label,
      detail: product.detail,
      category: product.category,
      price: priceOrNull(product.price),
      sample: product.sample,
      ...(product.parts ? { parts: product.parts } : {}),
    });
  }
  if (clean.pass) {
    const pass = aiAddon("ai-pro-pass");
    lines.push({ id: pass.id, kind: "pass", label: pass.title, price: priceOrNull(pass.price) });
  }
  if (clean.credits) {
    const pack = packs.find((entry) => entry.id === clean.credits)!;
    lines.push({ id: `credits-${pack.id}`, kind: "credits", label: `AI credits: ${pack.label}`, price: priceOrNull(pack.price), sample: pack.sample });
  }

  const paid = lines.filter((line) => line.kind !== "plan" && !line.included);
  const addons = sum(paid.map((line) => line.price));
  if (paid.length && addons.problem) problems.push(addons.problem);
  if (tier.price.amount === null) problems.push("plan-price-missing");
  const addonTotal = paid.length ? addons.total : { amount: 0, currency: tier.price.currency ?? PRICING_CURRENCY };
  // Discounts reach eligible shop products only (`discountEligible`), never Predicted Papers.
  const saving = !addons.problem ? discountCents(paid.filter(discountEligible), discounts) : [];
  for (const { discount, cents } of saving) {
    lines.push({ id: `discount-${discount.id}`, kind: "discount", label: discount.label, price: { amount: -cents / 100, currency: addonTotal?.currency ?? PRICING_CURRENCY } });
  }
  const savedCents = saving.reduce((all, entry) => all + entry.cents, 0);
  const savings = savedCents > 0 ? { amount: savedCents / 100, currency: addonTotal?.currency ?? PRICING_CURRENCY } : null;
  let total: PricingPrice | null = null;
  // A plan still being set up keeps its total so far; only a missing price or a second currency hides it.
  if (problems.every((problem) => SETUP_PROBLEMS.includes(problem))) {
    const all = sum([planPrice, ...paid.map((line) => line.price), ...(savings ? [{ amount: -savings.amount, currency: savings.currency }] : [])]);
    if (all.problem) problems.push(all.problem);
    else total = all.total;
  }
  return {
    tier,
    selection: clean,
    lines,
    variantCount: clean.added.length,
    planVariants,
    planPrice,
    addonTotal,
    savings,
    total,
    problems,
    alreadyIncluded,
    held,
  };
}

/** Each approved discount's saving in whole cents on the eligible lines, never more than they cost together. */
function discountCents(eligible: readonly QuoteLine[], discounts: readonly AddonDiscount[]): { discount: AddonDiscount; cents: number }[] {
  let left = eligible.reduce((all, line) => all + Math.round((line.price?.amount ?? 0) * 100), 0);
  const out: { discount: AddonDiscount; cents: number }[] = [];
  for (const discount of discounts) {
    if (left <= 0 || !(discount.value > 0)) continue;
    const wanted =
      discount.kind === "percent"
        ? eligible.reduce((all, line) => all + Math.round((Math.round((line.price?.amount ?? 0) * 100) * Math.min(discount.value, 100)) / 100), 0)
        : Math.round(discount.value * 100);
    const cents = Math.min(wanted, left);
    if (cents > 0) out.push({ discount, cents });
    left -= cents;
  }
  return out;
}

/**
 * True when the quote charges an add-on whose price is a synthetic sample (fixture environment
 * only): its total is then a demo total and says so (Batch 5). The plan prices are confirmed.
 */
export function quoteHasSamplePrices(quote: PlanQuote): boolean {
  return quote.lines.some((line) => line.kind !== "plan" && !line.included && Boolean(line.sample));
}

/**
 * Shop products in the URL (`products=`): cart line ids only, each once, at most 30. A product slug
 * runs to 77 characters and a variation id to 90 (`{board}-{level}-{subject}-{type}-…`, 16 Dec 2026);
 * the old 60-character limit dropped most variations without a word. A line of Solved Past Papers from
 * before the split (18 Dec 2026) is read as the product it became.
 */
const PRODUCT_ID = /^[a-z0-9-]{1,120}(~[a-z0-9-]{1,160})?$/;

export function productsFromParam(value: string | null | undefined): readonly string[] {
  if (!value) return [];
  return [...new Set(value.split(",").map((part) => currentSolvedLineId(part.trim())))].filter((part) => PRODUCT_ID.test(part)).slice(0, 30);
}

export function productsToParam(ids: readonly string[] | undefined): string | null {
  return ids && ids.length ? ids.join(",") : null;
}

/** The plan's subject in the URL (`subject=`): a curriculum slug, or null. */
export function subjectFromParam(value: string | null | undefined): string | null {
  return value && SUBJECT_ID.test(value) ? value : null;
}

/** Why a quote has no total, or what checkout still needs, in words for the summary. */
export function quoteProblemText(problem: QuoteProblem, tier: StudentPlanTier): string {
  switch (problem) {
    case "plan-price-missing":
      return `The ${tier.name} price is not set yet, so there is no total.`;
    case "addon-price-missing":
      return "An add-on price will be confirmed at checkout, so there is no total yet.";
    case "mixed-currency":
      return "An add-on price isn’t in US dollars, so it is not added into one total.";
    case "subject-required":
      return `Choose the subject your ${tier.name} plan covers.`;
    case "details-required":
      return "Choose the variants and answer the questions for this subject on the Subjects step.";
    case "other-subject":
      return "A product for one of your subjects is listed under another subject. Remove it, then add it in its own subject’s tab.";
  }
}

/* ---------- URL state (`?level=…&plan=…&variants=…`) ---------- */

/**
 * `variants=slug~v1,slug~v2`: the paid Predicted Papers variants (cart line ids). No plan includes one
 * (owner, 17 and 18 Dec 2026), so an earlier link's `+`-marked included variant is ignored.
 */
export function selectionToParam(selection: AddonSelection): string | null {
  return selection.added.length ? selection.added.join(",") : null;
}

export function selectionFromParam(value: string | null | undefined): AddonSelection {
  if (!value) return NO_ADDONS;
  const parts = value.split(",").map((part) => part.trim()).filter(Boolean).slice(0, 20);
  return { included: null, added: parts.filter((part) => !part.startsWith("+") && PRODUCT_ID.test(part)) };
}

/** A subject's answers in the URL (`answers=tier:extended,papers:p1.p2`): short ids and values only. */
export function answersFromParam(value: string | null | undefined): PlanAnswers {
  if (!value) return {};
  const out: Record<string, readonly string[]> = {};
  for (const part of value.split(",").slice(0, 12)) {
    const [id = "", list = ""] = part.split(":");
    const values = list.split(".").filter((entry) => ANSWER_VALUE.test(entry));
    if (ANSWER_ID.test(id) && values.length) out[id] = [...new Set(values)].slice(0, 12);
  }
  return out;
}

export function answersToParam(answers: PlanAnswers | undefined): string | null {
  const parts = Object.entries(cleanAnswers(answers)).map(([id, values]) => `${id}:${values.join(".")}`);
  return parts.length ? parts.join(",") : null;
}

/*
 * Several subjects in the URL (owner brief "Multi-Subject Student Plans", 16 Dec 2026): the first subject keeps
 * the keys a single-subject link always had (`subject`, `variants`, `products`), so an earlier link opens the
 * same subjects and add-ons; the second uses `subject2`, `variants2`, …, up to `PLAN_MAX_SUBJECTS`.
 * `tier`, `tier2`, … name a subject's own plan where it differs from the purchase's `plan` (17 Dec 2026);
 * `answers`, `answers2`, … its answers to the essential questions, its variants among them (owner brief
 * "Simplify Student Plan Checkout", 17 Dec 2026). The included products are never in a link: an earlier
 * link's `includes` is ignored, and so is an earlier link's `zone` (no zone since 17 Dec 2026, owner).
 */
const SUBJECT_PARAM_KEYS = ["subject", "variants", "answers", "products", "tier"] as const;
export type SubjectParamKey = (typeof SUBJECT_PARAM_KEYS)[number];

/** The URL key of one subject's part of the choice: `subject`, `subject2`, `subject3`, … */
export function subjectParamKey(key: SubjectParamKey, index: number): string {
  return index ? `${key}${index + 1}` : key;
}

/** One subject's choice from the URL: its subject, paid variants and products, own plan and answers. */
function subjectSelectionFromParams(params: { get(name: string): string | null }, index: number): AddonSelection {
  const plan = params.get(subjectParamKey("tier", index));
  const answers = answersFromParam(params.get(subjectParamKey("answers", index)));
  return {
    ...selectionFromParam(params.get(subjectParamKey("variants", index))),
    subject: subjectFromParam(params.get(subjectParamKey("subject", index))),
    products: productsFromParam(params.get(subjectParamKey("products", index))),
    plan: isStudentPlanId(plan) ? plan : null,
    ...(Object.keys(answers).length ? { answers } : {}),
  };
}

export interface SubjectSelections {
  /** Each subject's choice, in order; the first may have no subject yet (it is being chosen). */
  readonly selections: readonly AddonSelection[];
  /** True when the URL held a subject's part that was left out: one with no subject, a subject twice, or past the limit. */
  readonly ignored: boolean;
}

/** Every subject's choice in the URL. A later subject without a subject, or one already chosen, is left out and said so. */
export function subjectSelectionsFromParams(params: { get(name: string): string | null }): SubjectSelections {
  const present = (index: number) => SUBJECT_PARAM_KEYS.some((key) => params.get(subjectParamKey(key, index)) !== null);
  const first = subjectSelectionFromParams(params, 0);
  const selections: AddonSelection[] = [];
  const seen = new Set<string>();
  let ignored = present(PLAN_MAX_SUBJECTS);
  if (first.subject) seen.add(first.subject);
  for (let index = 1; index < PLAN_MAX_SUBJECTS; index++) {
    if (!present(index)) continue;
    const entry = subjectSelectionFromParams(params, index);
    if (!entry.subject || seen.has(entry.subject)) {
      ignored = true;
      continue;
    }
    seen.add(entry.subject);
    selections.push(entry);
  }
  // More subjects with the first not chosen: only an edited link does this; the first is left out.
  if (selections.length && !first.subject) return { selections, ignored: true };
  return { selections: [first, ...selections], ignored };
}

/**
 * Every subject's URL keys for a list of choices; keys of subjects no longer there are cleared, and so is an
 * earlier link's `includes` and `zone` (no zone since 17 Dec 2026).
 */
export function subjectSelectionsToParams(selections: readonly AddonSelection[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let index = 0; index <= PLAN_MAX_SUBJECTS; index++) {
    const entry = selections[index];
    out[subjectParamKey("subject", index)] = entry?.subject ?? null;
    out[subjectParamKey("variants", index)] = entry ? selectionToParam(entry) : null;
    out[subjectParamKey("answers", index)] = entry ? answersToParam(entry.answers) : null;
    out[subjectParamKey("products", index)] = entry ? productsToParam(entry.products) : null;
    out[subjectParamKey("tier", index)] = entry?.plan ?? null;
    out[index ? `includes${index + 1}` : "includes"] = null;
  }
  out.zone = null;
  return out;
}

/* ---------- Questions (the owner's pricing reference, 14 Dec 2026) ---------- */

export interface PlanFaq {
  readonly id: string;
  readonly q: string;
  readonly a: string;
  readonly link?: { readonly href: string; readonly label: string };
}

export const PLAN_FAQS: readonly PlanFaq[] = [
  {
    id: "included",
    q: "What is included in PapaCambridge Student Plans?",
    // Go's order as its card lists it: the ad-free experience straight after Revision Notes; Pro leads with
    // Practice/Mock Papers (owner brief, 18 Dec 2026).
    a: `Every plan includes Revision Notes, an ad-free study experience, ${BULK_DOWNLOAD_BENEFIT}, Write Papers Online, Full Featured Annotation, the MCQ Solver, Mark My Answers, the Study Assistant, progress tracking and the Parent / Guardian Dashboard. Plus adds ${FULL_SYLLABUS_BENEFIT}, ${TOPICAL_YEARS.plus} years of Topical Past Papers, Topical Solved Past Papers and ${TOPICAL_VIDEO_BENEFIT}, and enhanced AI usage. Pro has everything in Plus and adds Practice/Mock Papers, ${TOPICAL_YEARS.pro} years of topicals instead of ${TOPICAL_YEARS.plus}, AI Instructor 24/7 Calling and higher AI usage limits. Ultra adds ${YEARLY_SOLVED_YEARS} years of Yearly Solved Past Papers and ${YEARLY_VIDEO_BENEFIT}, Ultra AI Reasoning and near-unlimited AI usage. No plan includes Predicted Papers.`,
  },
  {
    id: "subscription",
    q: "Is this a subscription?",
    // Per exam session for every plan, Go included (owner, 16 Dec 2026).
    a: `No. Each Student Plan is a one-time payment, for one subject at one exam board and level, with access until ${PLAN_ACCESS_UNTIL}. Plans do not renew automatically, so you are never charged again unless you choose a new plan.`,
  },
  {
    id: "level",
    q: "Does a plan cover all my subjects?",
    // Plans are subject-based (owner brief "Subject-Based Student Plans", 16 Dec 2026).
    a: `No. Each plan covers one subject at the exam board and level you choose, for example Cambridge IGCSE Mathematics. You choose the subject in step 2 with your paper variants, and the products the plan includes are set up for it automatically, for all its papers: every available year of past papers through ${BULK_DOWNLOAD_BENEFIT}, and ${TOPICAL_YEARS.plus} years of topicals on Plus or ${TOPICAL_YEARS.pro} on Pro and Ultra. Each further variant you choose adds the plan’s price again, with the same products set up in that variant. Predicted Papers for your subjects can be added in step 3 at their own prices. You can change your exam board from the board button in the header, and your level from the Plans menu.`,
  },
  {
    id: "predicted",
    q: "Do plans include Predicted Papers?",
    a: "No, they aren’t included in any plan. You can add them for each of your subjects in step 3 (Add-ons), at the same price as buying them on their own.",
  },
  {
    id: "ai-usage",
    q: "What do enhanced and near-unlimited AI usage mean?",
    // The AI credits sentence and the "What is the AI Pro pass?" question were removed (owner, 15 Dec 2026);
    // the 2x, 5x and 10x multiples went with the matrix of 15 Dec 2026, which sets no quotas.
    a: "Every plan has a limit on how much you can use PapaCambridge AI. Plus and Pro let you use AI marking and study tools more often than Go, and Ultra’s near-unlimited usage is the highest, though not unlimited. The exact limits are not set yet.",
  },
  {
    id: "separately",
    q: "Can I buy a single resource without a plan?",
    a: "Yes. Products such as Yearly Solved Past Papers, Topical Solved Past Papers and Predicted Papers can be bought one at a time, with or without a plan.",
    link: { href: "/products", label: "Browse products" },
  },
  {
    id: "free",
    q: "Are past papers still free?",
    a: "Yes. Past papers, the paper reader and MCQ practice stay free, with no Student Plan needed.",
  },
  {
    id: "buy",
    q: "Can I buy a Student Plan today?",
    a: "Not yet. Student Plans and add-ons can’t be bought online yet.",
  },
];

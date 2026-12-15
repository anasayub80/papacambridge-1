import type { BoardSlug } from "./boards";
import { getQualifications } from "./curriculum";
import { PLAN_FIXTURE_CREDIT_PACKS, PLAN_FIXTURE_VARIANTS } from "./plan-fixtures";
import { PRICING_CURRENCY, type PricingPrice } from "./pricing";

/*
 * Student Plans: four level-based plans, chosen in the order board → level → plan → Predicted Papers
 * → purchase summary (owner brief, 14 Dec 2026). This file is the one place for plan names, prices,
 * descriptions, AI usage, what each plan includes, the AI add-ons, levels, predicted-paper variants
 * and the price calculation; the plans page, its summary and any future cart line read these and
 * never hold an amount or a benefit themselves.
 *
 * Plans, prices and benefits come from the owner's pricing reference (`papacambridge-pricing.html`,
 * pricing redesign brief, 14 Dec 2026): Go free, Plus $99, Pro $149 and Ultra $199, one-time
 * payments with no automatic renewal, for one exam board and one level, until 30 June 2027. Go has no
 * Predicted Papers, Plus offers them as an add-on, and Pro and Ultra include one chosen variant. The
 * variant names and add-on prices, and the AI credit pack prices, are not set.
 *
 * UI only: nothing here sells, grants or checks access.
 */

export type StudentPlanId = "go" | "plus" | "pro" | "ultra";

/** How a plan offers Predicted Papers: not at all, as a paid add-on per variant, or one chosen variant included. */
export type PredictedOffer = "none" | "add-on" | "includes-one";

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
  | "files";

/**
 * The colour family of a benefit's icon (owner brief, 15 Dec 2026, after Gemini's mixed-colour
 * feature icons): papers and study tools blue, video cyan, AI violet, marking and grades teal,
 * Predicted Papers and access amber. Each tone is a theme token (`--plan-ic-*`), set for both themes.
 * The colour follows the icon, so cards, groups, the comparison table and step 2 always agree, and the
 * text beside it always names the benefit (colour never carries the meaning alone).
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
  "list-checks": "check",
  "check-check": "check",
  "file-check": "check",
  gauge: "check",
  calculator: "check",
  files: "addon",
  "file-clock": "addon",
  coins: "addon",
  "calendar-days": "addon",
  layers: "addon",
};

export interface PlanFeature {
  readonly name: string;
  readonly detail: string;
  readonly icon: PlanIcon;
  /** The footnote (`PLAN_NOTES`) the benefit refers to. */
  readonly note?: number;
}

export interface StudentPlanTier {
  readonly id: StudentPlanId;
  /** The plan's name, on its card and everywhere else ("Plus"; the owner asked for the name only, 14 Dec 2026). */
  readonly name: string;
  readonly eyebrow: string;
  /** A short tag beside the label (Pro's "Popular", on the owner's request, 15 Dec 2026). */
  readonly tag?: string;
  readonly summary: string;
  readonly price: PricingPrice;
  /** Beside the price ("USD · one-time"). */
  readonly priceUnit: string;
  /** AI usage measured against Go's (Go = 1). */
  readonly aiMultiple: 1 | 2 | 5 | 10;
  /** Under the price ("Get 2x higher AI usage than Go"); footnote 1. */
  readonly aiLine: string;
  readonly predicted: PredictedOffer;
  readonly cta: string;
  /** Above the benefits ("What’s included:", "Everything in Go and:"). */
  readonly listHeading: string;
  /** What the plan adds to the plan below it (Go: everything it includes). */
  readonly features: readonly PlanFeature[];
  /** Every benefit the plan includes, its own and those of the plans below it. */
  readonly includes: readonly string[];
  /** Whether its card also sums up, in groups, what it inherits from the plans below (Ultra only; owner, 15 Dec 2026). */
  readonly summarizesInherited?: boolean;
}

const ACCESS_UNTIL: PlanFeature = {
  name: "Until 30 June 2027",
  detail: "For one exam board and level, with no automatic renewal",
  icon: "calendar-days",
  note: 3,
};

const GO_FEATURES: readonly PlanFeature[] = [
  { name: "MCQ Solver", detail: "Solve multiple-choice papers and see why each answer is right", icon: "list-checks" },
  { name: "Mark My Answer", detail: "Compare your answer with the mark scheme, point by point", icon: "check-check" },
  { name: "Flash Cards", detail: "Quick-fire cards for key terms and definitions in every topic", icon: "copy" },
  { name: "Flash Reveal", detail: "Show the answer on any card when you are ready to check", icon: "eye" },
  { name: "Exam Guide", detail: "How each paper is set out and what examiners look for", icon: "compass" },
  { name: "Grade Thresholds", detail: "The marks needed for each grade in past sessions", icon: "gauge" },
  { name: "Grading Calculator", detail: "Turn your practice score into the grade it would earn", icon: "calculator" },
  { name: "Yearly Past Papers", detail: "Question papers and mark schemes by year, session and paper", icon: "file-text" },
  { name: "Standard AI usage", detail: "The base AI limit across your practice tools", icon: "sparkles", note: 1 },
  { name: "Free with a PapaCambridge account", detail: "No payment needed", icon: "calendar-days" },
];

const PLUS_FEATURES: readonly PlanFeature[] = [
  // "Revision Notes" is the plans' name for Premium Notes, the one notes product (owner, 14 Dec 2026).
  { name: "Revision Notes", detail: "Concise topic-by-topic notes that follow your syllabus", icon: "book-open" },
  { name: "Crash Courses", detail: "Short video courses that recap the syllabus before the exam", icon: "monitor-play" },
  { name: "Topical Past Papers", detail: "Past questions from every session, grouped by syllabus topic", icon: "list-tree" },
  { name: "Topical Solved Papers", detail: "Worked solutions to every topical question", icon: "pen-line" },
  { name: "Topical Video Solutions", detail: "Watch topical questions solved step by step", icon: "circle-play" },
  { name: "Predicted Papers as an add-on", detail: "Exam-style papers for the upcoming session, bought per variant", icon: "files", note: 2 },
  { name: "2x AI usage", detail: "Double Go’s AI limits across your practice tools", icon: "sparkles", note: 1 },
  ACCESS_UNTIL,
];

const PRO_FEATURES: readonly PlanFeature[] = [
  { name: "Practice & Mock Papers", detail: "Full-length mock papers with structured answer guides", icon: "clipboard-list" },
  { name: "Answer Paper Checking", detail: "Get a full written answer paper checked against the mark scheme", icon: "file-check" },
  { name: "1 Predicted Paper variant included", detail: "Choose your variant; buy more separately", icon: "file-clock", note: 2 },
  { name: "Study Assistant", detail: "Ask anything about your syllabus and get a written answer", icon: "bot-message-square" },
  { name: "Evaluate", detail: "See your strengths and gaps by topic, and what to revise next", icon: "chart-column" },
  { name: "AI Instructor 24/7 Calling", detail: "Call an AI instructor at any hour for a guided lesson", icon: "phone-call", note: 4 },
  { name: "AI Voice Calling", detail: "Ask quick questions by voice, hands-free", icon: "mic" },
  { name: "AI Speak", detail: "Talk a topic through out loud and hear it explained back", icon: "audio-lines" },
  { name: "5x AI usage", detail: "Five times Go’s AI limits across every AI tool", icon: "sparkles", note: 1 },
  ACCESS_UNTIL,
];

const ULTRA_FEATURES: readonly PlanFeature[] = [
  { name: "Yearly Solved Past Papers", detail: "Every year’s papers solved step by step to the mark scheme", icon: "pen-line" },
  { name: "Yearly Video Solutions", detail: "Complete past papers worked through on video", icon: "circle-play" },
  { name: "10x AI usage", detail: "Ten times Go’s AI limits, double Pro’s", icon: "sparkles", note: 1 },
  ACCESS_UNTIL,
];

/** Benefit names that only describe the plan's terms, not something it includes. */
const TERMS = new Set([ACCESS_UNTIL.name, "Free with a PapaCambridge account"]);
/** What a plan includes, by name: no terms, no AI usage (`aiMultiple`) and no Predicted Papers (`predicted`). */
const own = (features: readonly PlanFeature[]) =>
  features.map((feature) => feature.name).filter((name) => !TERMS.has(name) && !/AI usage$/.test(name) && !/Predicted Paper/.test(name));

const usd = (amount: number): PricingPrice => ({ amount, currency: PRICING_CURRENCY });

/** The plans in order, lowest first. */
export const STUDENT_PLAN_TIERS: readonly StudentPlanTier[] = [
  {
    id: "go",
    name: "Go",
    eyebrow: "Free forever",
    summary: "Get everyday practice tools for every subject, free with a PapaCambridge account.",
    price: usd(0),
    priceUnit: "USD with a free account",
    aiMultiple: 1,
    aiLine: "Standard AI usage",
    predicted: "none",
    cta: "Get started",
    listHeading: "What’s included:",
    features: GO_FEATURES,
    includes: own(GO_FEATURES),
  },
  {
    id: "plus",
    name: "Plus",
    eyebrow: "Limited AI usage",
    summary: "Get more access to notes, crash courses and topical practice to revise topic by topic.",
    price: usd(99),
    priceUnit: "USD · one-time",
    aiMultiple: 2,
    aiLine: "Get 2x higher AI usage than Go",
    predicted: "add-on",
    cta: "Get started",
    listHeading: "Everything in Go and:",
    features: PLUS_FEATURES,
    includes: [...own(GO_FEATURES), ...own(PLUS_FEATURES)],
  },
  {
    id: "pro",
    name: "Pro",
    eyebrow: "High AI usage",
    tag: "Popular",
    summary: "Get higher access to AI marking, mock papers and your own 24/7 AI instructor.",
    price: usd(149),
    priceUnit: "USD · one-time",
    aiMultiple: 5,
    aiLine: "Get 5x higher AI usage than Go",
    predicted: "includes-one",
    cta: "Get started",
    listHeading: "Everything in Plus and:",
    features: PRO_FEATURES,
    includes: [...own(GO_FEATURES), ...own(PLUS_FEATURES), ...own(PRO_FEATURES)],
  },
  {
    id: "ultra",
    name: "Ultra",
    eyebrow: "Highest AI usage",
    summary: "Unlock the highest level of access to every paper, every solution and every AI tool.",
    price: usd(199),
    priceUnit: "USD · one-time",
    aiMultiple: 10,
    aiLine: "Get 10x higher AI usage than Go",
    predicted: "includes-one",
    cta: "Get started",
    listHeading: "Everything in Pro and:",
    features: ULTRA_FEATURES,
    includes: [...own(GO_FEATURES), ...own(PLUS_FEATURES), ...own(PRO_FEATURES), ...own(ULTRA_FEATURES)],
    summarizesInherited: true,
  },
];

/*
 * What a plan inherits, summed up in groups (owner brief, 15 Dec 2026: Ultra's card shows its own
 * benefits, then the lower plans' in a compact summary that expands to the full list). The groups only
 * sort benefits that already exist; every inherited benefit is in exactly one (a test checks).
 */
export interface BenefitGroup {
  readonly title: string;
  readonly icon: PlanIcon;
  readonly features: readonly PlanFeature[];
}

const BENEFIT_GROUPS: readonly { readonly title: string; readonly icon: PlanIcon; readonly names: readonly string[] }[] = [
  { title: "Past and solved papers", icon: "file-text", names: ["Yearly Past Papers", "Topical Past Papers", "Topical Solved Papers"] },
  { title: "Practice and mock papers", icon: "clipboard-list", names: ["Practice & Mock Papers", "Answer Paper Checking", "1 Predicted Paper variant included", "Predicted Papers as an add-on"] },
  { title: "AI learning and marking", icon: "bot-message-square", names: ["Mark My Answer", "Study Assistant", "Evaluate", "AI Instructor 24/7 Calling", "AI Voice Calling", "AI Speak"] },
  { title: "Video solutions and courses", icon: "circle-play", names: ["Topical Video Solutions", "Crash Courses"] },
  { title: "Study resources", icon: "book-open", names: ["Revision Notes", "MCQ Solver", "Flash Cards", "Flash Reveal", "Exam Guide", "Grade Thresholds", "Grading Calculator"] },
];

/** The plans below this one, nearest first ("Pro, Plus & Go" for Ultra). */
export function plansBelow(tier: StudentPlanTier): readonly StudentPlanTier[] {
  return STUDENT_PLAN_TIERS.slice(0, STUDENT_PLAN_TIERS.indexOf(tier)).reverse();
}

/** "Everything in Pro, Plus & Go". */
export function inheritedHeading(tier: StudentPlanTier): string {
  const names = plansBelow(tier).map((below) => below.name);
  return `Everything in ${names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}` : names[0] ?? ""}`;
}

/**
 * The lower plans' benefits this plan keeps, in their groups: never the terms, AI usage rows (the plan
 * states its own) or a Predicted Papers line that does not match this plan's offer.
 */
export function inheritedGroups(tier: StudentPlanTier): readonly BenefitGroup[] {
  const predicted = tier.predicted === "includes-one" ? "1 Predicted Paper variant included" : tier.predicted === "add-on" ? "Predicted Papers as an add-on" : null;
  const seen = new Set<string>();
  const kept = [...plansBelow(tier)].reverse().flatMap((below) => below.features).filter((feature) => {
    if (seen.has(feature.name) || TERMS.has(feature.name) || /AI usage$/.test(feature.name)) return false;
    if (/Predicted Paper/.test(feature.name) && feature.name !== predicted) return false;
    seen.add(feature.name);
    return true;
  });
  return BENEFIT_GROUPS.map((group) => ({
    title: group.title,
    icon: group.icon,
    features: group.names.flatMap((name) => kept.filter((feature) => feature.name === name)),
  })).filter((group) => group.features.length > 0);
}

/** Inherited benefits no group holds (none expected; a test keeps it that way). */
export function ungroupedInherited(tier: StudentPlanTier): readonly string[] {
  const grouped = new Set(BENEFIT_GROUPS.flatMap((group) => group.names));
  return plansBelow(tier)
    .flatMap((below) => below.features)
    .map((feature) => feature.name)
    .filter((name) => !TERMS.has(name) && !/AI usage$/.test(name) && !grouped.has(name));
}

export const STUDENT_PLAN_IDS: readonly StudentPlanId[] = STUDENT_PLAN_TIERS.map((tier) => tier.id);

export function isStudentPlanId(value: unknown): value is StudentPlanId {
  return typeof value === "string" && (STUDENT_PLAN_IDS as readonly string[]).includes(value);
}

export function studentPlan(id: StudentPlanId): StudentPlanTier {
  return STUDENT_PLAN_TIERS.find((tier) => tier.id === id)!;
}

/** Whether a plan is paid for (Go is free with an account and is never bought). */
export function isPaidPlan(tier: StudentPlanTier): boolean {
  return (tier.price.amount ?? 0) > 0;
}

/** When the paid plans' access ends (owner's pricing reference, 14 Dec 2026). */
export const PLAN_ACCESS_UNTIL = "30 June 2027";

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
    features: PRO_FEATURES.filter((feature) => ["Study Assistant", "Evaluate", "AI Instructor 24/7 Calling", "AI Voice Calling", "AI Speak"].includes(feature.name)),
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
    // Go has no Predicted Papers in a plan; they can still be bought one at a time as products.
    plans: ["plus", "pro", "ultra"],
    eyebrow: "Add-on",
    title: "Predicted Paper variants",
    summary: "Exam-style practice for the upcoming session, one variant at a time.",
    price: null,
    priceText: "Per variant",
    priceUnit: "",
    priceNote: "Each variant is priced on its own",
    cta: "Choose a variant",
    listHeading: "With your plan:",
    features: [
      { name: "Plus", detail: "Buy any variant as an add-on", icon: "files", note: 2 },
      { name: "Pro and Ultra", detail: "One variant included; buy more separately", icon: "file-clock", note: 2 },
    ],
  },
];

export function aiAddon(id: AiAddonId): AiAddon {
  return AI_ADDONS.find((addon) => addon.id === id)!;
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
 * packs with test-currency (XTS) prices.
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
    // No AI Pro pass or AI credits here: neither is sold on the plans page (owner, 15 Dec 2026).
    text: "Usage multiples (2x, 5x, 10x) are measured against the Go plan’s AI usage limit.",
  },
  {
    n: 2,
    label: "Predicted Papers",
    text: "Exam-style practice papers written for upcoming sessions. They are not real exam papers. Pro and Ultra include one variant you choose; any further variant is priced on its own.",
  },
  {
    n: 3,
    label: "Access period",
    text: "A plan gives access until the last day of its exam session, shown on the plan before you pay (for example, 30 June 2027).",
  },
  {
    n: 4,
    label: "PapaCambridge AI",
    text: "AI Instructor 24/7 Calling, AI Voice Calling and AI Speak give AI-generated help. Check answers against your syllabus and mark schemes.",
  },
];

/* ---------- Levels ---------- */

export interface PlanLevel {
  /** URL value (`?level=`). */
  readonly id: string;
  readonly name: string;
  /** The curriculum qualification whose subjects the level covers. */
  readonly qualification: string;
}

/**
 * CAIE's plan levels, in the owner's words and order (owner brief, 14 Dec 2026). AS Level, A Level and
 * Both AS & A Level all draw on the curriculum's "AS & A Level" subjects.
 */
const CAIE_LEVELS: readonly PlanLevel[] = [
  { id: "o-level", name: "O Level", qualification: "o-level" },
  { id: "igcse", name: "IGCSE", qualification: "igcse" },
  { id: "as-level", name: "AS Level", qualification: "as-a-level" },
  { id: "a-level", name: "A Level", qualification: "as-a-level" },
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

/* ---------- Predicted Papers variants ---------- */

export interface PredictedVariant {
  readonly id: string;
  readonly label: string;
  /** The add-on price of this variant. Null: not confirmed (the total is then not shown). */
  readonly price: PricingPrice;
  /** Synthetic test data (PC_FIXTURES=1 only): the note the page shows beside it. */
  readonly sample?: string;
}

/**
 * The predicted-paper variants offered for a board and level, one list for every plan. No variant
 * names or add-on prices are approved yet, so a normal build offers none; the fixture environment
 * loads labelled synthetic variants with test-currency (XTS) prices.
 */
export function predictedVariants(board: BoardSlug, level: string): readonly PredictedVariant[] {
  if (process.env.PC_FIXTURES === "1") return PLAN_FIXTURE_VARIANTS(board, level);
  return [];
}

/* ---------- The shared price calculation ---------- */

/**
 * The student's Predicted Papers choice. `included` is the one variant Pro and Ultra include (null on
 * the other plans); `added` are the paid variants, never the included one twice.
 */
export interface AddonSelection {
  readonly included: string | null;
  readonly added: readonly string[];
  /** The AI Pro pass (Go and Plus only). */
  readonly pass?: boolean;
  /** The chosen AI credit pack's id. */
  readonly credits?: string | null;
}

export const NO_ADDONS: AddonSelection = { included: null, added: [], pass: false, credits: null };

/**
 * A valid selection for a plan: unknown and repeated variants dropped, the included variant never
 * also charged, no included variant on a plan that only sells add-ons (it becomes a paid one), and
 * nothing on a plan without Predicted Papers (Go).
 */
export function normalizeSelection(
  tier: StudentPlanTier,
  selection: AddonSelection,
  variants: readonly PredictedVariant[],
  packs: readonly CreditPack[] = [],
): AddonSelection {
  const pass = Boolean(selection.pass) && aiAddon("ai-pro-pass").plans.includes(tier.id);
  const credits =
    selection.credits && aiAddon("ai-credits").plans.includes(tier.id) && packs.some((pack) => pack.id === selection.credits) ? selection.credits : null;
  if (tier.predicted === "none") return { included: null, added: [], pass, credits };
  const known = new Set(variants.map((variant) => variant.id));
  const included = tier.predicted === "includes-one" && selection.included && known.has(selection.included) ? selection.included : null;
  const moved = tier.predicted === "add-on" && selection.included ? [selection.included] : [];
  const added = [...new Set([...moved, ...selection.added])].filter((id) => known.has(id) && id !== included);
  return { included, added, pass, credits };
}

export interface QuoteLine {
  readonly id: string;
  readonly kind: "plan" | "included-variant" | "variant" | "pass" | "credits";
  readonly label: string;
  /** Null: the price is not confirmed. */
  readonly price: PricingPrice | null;
  /** The variant Pro and Ultra include: shown as "Included", never charged. */
  readonly included?: boolean;
  /** A synthetic sample's note (fixtures only). */
  readonly sample?: string;
}

export type QuoteProblem = "plan-price-missing" | "addon-price-missing" | "mixed-currency" | "variant-required";

export interface PlanQuote {
  readonly tier: StudentPlanTier;
  readonly selection: AddonSelection;
  readonly lines: readonly QuoteLine[];
  /** Every variant chosen, the included one too. */
  readonly variantCount: number;
  /** The add-on cost on its own, when every chosen add-on has a price in one currency. */
  readonly addonTotal: PricingPrice | null;
  /** One total in one currency, or null with the reason in `problems` (never a misleading figure). */
  readonly total: PricingPrice | null;
  readonly problems: readonly QuoteProblem[];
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

/**
 * The one price calculation for the plan card, the configurator, the purchase summary and the cart:
 * Plus costs the plan price plus every chosen variant's add-on price; Pro and Ultra cost their price
 * plus the additional variants only, their one included variant is never charged again. Go has no
 * Predicted Papers.
 */
export function planQuote(
  tier: StudentPlanTier,
  selection: AddonSelection,
  variants: readonly PredictedVariant[],
  packs: readonly CreditPack[] = [],
): PlanQuote {
  const clean = normalizeSelection(tier, selection, variants, packs);
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const priceOrNull = (price: PricingPrice | null) => (price && price.amount !== null ? price : null);
  const lines: QuoteLine[] = [{ id: tier.id, kind: "plan", label: `${tier.name} plan`, price: priceOrNull(tier.price) }];
  if (clean.included) {
    const variant = byId.get(clean.included)!;
    lines.push({ id: `included-${variant.id}`, kind: "included-variant", label: `Predicted Papers: ${variant.label}`, price: null, included: true, sample: variant.sample });
  }
  for (const id of clean.added) {
    const variant = byId.get(id)!;
    lines.push({ id: `added-${variant.id}`, kind: "variant", label: `Predicted Papers: ${variant.label}`, price: priceOrNull(variant.price), sample: variant.sample });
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
  const problems: QuoteProblem[] = [];
  if (tier.predicted === "includes-one" && variants.length > 0 && !clean.included) problems.push("variant-required");
  const addons = sum(paid.map((line) => line.price));
  if (paid.length && addons.problem) problems.push(addons.problem);
  if (tier.price.amount === null) problems.push("plan-price-missing");
  const addonTotal = paid.length ? addons.total : { amount: 0, currency: tier.price.currency ?? PRICING_CURRENCY };
  let total: PricingPrice | null = null;
  if (!problems.length) {
    const all = sum([tier.price, ...paid.map((line) => line.price)]);
    if (all.problem) problems.push(all.problem);
    else total = all.total;
  }
  return {
    tier,
    selection: clean,
    lines,
    variantCount: (clean.included ? 1 : 0) + clean.added.length,
    addonTotal,
    total,
    problems,
  };
}

/** Why a quote has no total, in words for the summary. */
export function quoteProblemText(problem: QuoteProblem, tier: StudentPlanTier): string {
  switch (problem) {
    case "plan-price-missing":
      return `The ${tier.name} price is not set yet, so there is no total.`;
    case "addon-price-missing":
      return "An add-on price will be confirmed at checkout, so there is no total yet.";
    case "mixed-currency":
      return "The sample add-on prices use a test currency, so they are not added into one total.";
    case "variant-required":
      return `Choose the Predicted Papers variant ${tier.name} includes.`;
  }
}

/* ---------- URL state (`?level=…&plan=…&variants=…`) ---------- */

/** `variants=v1,v2`: the included variant (Pro, Ultra) first, as `+v1`; then the paid ones. */
export function selectionToParam(selection: AddonSelection): string | null {
  const parts = [...(selection.included ? [`+${selection.included}`] : []), ...selection.added];
  return parts.length ? parts.join(",") : null;
}

export function selectionFromParam(value: string | null | undefined): AddonSelection {
  if (!value) return NO_ADDONS;
  const parts = value.split(",").map((part) => part.trim()).filter(Boolean).slice(0, 20);
  const included = parts.find((part) => part.startsWith("+"))?.slice(1) ?? null;
  return { included, added: parts.filter((part) => !part.startsWith("+")) };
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
    a: "Every plan includes the free practice tools: MCQ Solver, Mark My Answer, Flash Cards with Flash Reveal, the Exam Guide, Grade Thresholds and the Grading Calculator. Plus adds Revision Notes, Crash Courses and topical papers, solutions and videos. Pro adds Practice & Mock Papers, Answer Paper Checking, one Predicted Paper variant and the full set of PapaCambridge AI tools. Ultra adds Yearly Solved Past Papers, Yearly Video Solutions and the highest AI usage.",
  },
  {
    id: "subscription",
    q: "Is this a subscription?",
    a: "No. Each paid Student Plan is a single one-time payment for one exam session. It does not renew automatically, so you are never charged again unless you choose a new plan.",
  },
  {
    id: "level",
    q: "Why do I choose my exam board and level first?",
    a: "Each plan covers the board and level you choose, for example Cambridge IGCSE or AS & A Level. A plan for one level never covers another. You can change your exam board from the board button in the header, and your level from the Plans menu.",
  },
  {
    id: "predicted",
    q: "How do Predicted Papers work with a plan?",
    a: "Pro and Ultra include Predicted Papers in one variant you choose. With Plus, Predicted Papers are an optional add-on. Go does not include Predicted Papers. With Plus, Pro or Ultra you can add more variants, each priced on its own.",
  },
  {
    id: "ai-usage",
    q: "What do 2x, 5x and 10x AI usage mean?",
    // The AI credits sentence and the "What is the AI Pro pass?" question were removed (owner, 15 Dec 2026).
    a: "Every plan has a limit on how much you can use PapaCambridge AI. Plus gives you twice the usage of Go, Pro five times, and Ultra ten times.",
  },
  {
    id: "separately",
    q: "Can I buy a single resource without a plan?",
    a: "Yes. Products such as solved past papers and predicted papers can be bought one at a time, with or without a plan.",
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

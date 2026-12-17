import type { BoardSlug } from "./boards";
import { getQualifications } from "./curriculum";
import { PLAN_FIXTURE_CREDIT_PACKS } from "./plan-fixtures";
import { listNames, PRICING_CURRENCY, type PricingPrice } from "./pricing";
import type { ProductType } from "./products";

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
 * replaced those prices (Go $59, Plus $109, Pro $169, Ultra $219; now Go $79, Plus $129, Pro $199 and
 * Ultra $249, owner 16 Dec 2026), and makes Predicted Papers part
 * of every plan: each includes one variant the student chooses, at the plan's depth (`PREDICTED_DEPTH`),
 * and further variants are bought separately at their own prices (replacing the same day's "add-on in
 * all plans"). The variant names and add-on prices, and the AI credit pack prices, are not set. No AI usage quota is set: the
 * matrix says only "higher" (Pro) and "near-unlimited" (Ultra).
 *
 * UI only: nothing here sells, grants or checks access.
 */

export type StudentPlanId = "go" | "plus" | "pro" | "ultra";

/**
 * How a plan offers Predicted Papers: not at all, as a paid add-on per variant, or one chosen variant
 * included, further ones paid. Every plan includes one since the owner's final update (15 Dec 2026);
 * the other two stay in the model, and the page, the summary and checkout still handle them.
 */
export type PredictedOffer = "none" | "add-on" | "includes-one";

/**
 * What the one Predicted Papers variant a plan includes comes with, and the benefit's name at that
 * level (owner's final update, 15 Dec 2026; names, 16 Dec 2026): Basic on Go and Plus (the questions with
 * the mark scheme), Pro on Pro (detailed answers too), Premium on Ultra (the latest Cambridge candidate
 * responses as well). The student chooses which variant; this is the level it comes at. One entitlement
 * at three levels: a higher plan lists only its own (`supersedes`), never all three.
 */
export const PREDICTED_DEPTH = {
  basic: { name: "Basic Predicted Papers", content: "Questions with Mark Scheme", package: "pkg-basic" },
  pro: { name: "Pro Predicted Papers", content: "Questions with Mark Scheme and Detailed Answers", package: "pkg-pro" },
  premium: {
    name: "Premium Predicted Papers",
    content: "Questions with Mark Scheme and Detailed Answers plus Latest Cambridge Candidate Responses",
    package: "pkg-premium",
  },
} as const;
// `package`: the shop's Predicted Papers package at that level (Basic, Pro, Premium; `data/products.ts` options).
// The prototype pairs them by order; that the shop's packages hold exactly these contents is not confirmed.

export type PredictedDepth = keyof typeof PREDICTED_DEPTH;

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
   * never lists both (Ultra's Near-Unlimited AI Usage over Pro's Higher AI Usage Limits). The plan still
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
  readonly predicted: PredictedOffer;
  /** The depth of the Predicted Papers variant the plan includes (`PREDICTED_DEPTH`); null if it includes none. */
  readonly predictedDepth: PredictedDepth | null;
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

/** The level below each Predicted Papers level, which a plan at that level replaces on its card. */
const PREDICTED_BELOW: Readonly<Record<PredictedDepth, PredictedDepth | null>> = { basic: null, pro: "basic", premium: "pro" };

/** A plan's Predicted Papers benefit at its level, named and worded as the owner gave it (16 Dec 2026). */
const predictedPapers = (depth: PredictedDepth): PlanFeature => {
  const below = PREDICTED_BELOW[depth];
  return {
    name: PREDICTED_DEPTH[depth].name,
    detail: PREDICTED_DEPTH[depth].content,
    icon: "predicted-papers",
    note: 2,
    ...(below ? { supersedes: PREDICTED_DEPTH[below].name } : {}),
  };
};

/* Benefits that appear on more than one card, written once (owner's matrix, 15 Dec 2026). */
// "Revision Notes" is the plans' name for Premium Notes/Books, the one notes product (owner, 14 Dec 2026).
const REVISION_NOTES: PlanFeature = { name: "Revision Notes", detail: "Revise topic by topic with notes that follow your syllabus", icon: "notes-and-books" };
const MARK_MY_ANSWERS: PlanFeature = { name: "Mark My Answers", detail: "Full papers and individual answers marked automatically, with feedback", icon: "check-check" };
const STUDY_ASSISTANT: PlanFeature = { name: "Study Assistant", detail: "Ask questions about your syllabus and get written answers", icon: "bot-message-square" };
const GUARDIAN_DASHBOARD: PlanFeature = { name: "Parent / Guardian Dashboard", detail: "Buy and manage your child’s plan and track their study progress", icon: "users" };
// Owner, 16 Dec 2026. A plan benefit only: no advertising system is built or changed here.
const AD_FREE: PlanFeature = { name: "Ad-Free Study Experience", detail: "Study without advertising interruptions and enjoy a seamless learning experience", icon: "shield-check" };

/**
 * The compiled product as a plan benefit (owner, 16 Dec 2026). The product, its URLs, catalogue category and
 * menu links keep its official name, `COMPILED_PAST_PAPERS_TITLE` ("Compiled Past Papers").
 */
export const BULK_DOWNLOAD_BENEFIT = "Bulk Download Past Papers";

const GO_FEATURES: readonly PlanFeature[] = [
  REVISION_NOTES,
  // The compiled product (the matrix called it Yearly Past Papers), named in the plans as Bulk Download Past Papers (owner, 16 Dec 2026).
  { name: BULK_DOWNLOAD_BENEFIT, detail: "Question papers and mark schemes by year, session and paper", icon: "compiled-past-papers" },
  predictedPapers("basic"),
  { name: "Write Papers Online", detail: "Write your answers directly in your browser", icon: "keyboard" },
  { name: "Full Featured Annotation", detail: "Annotate papers as you work through them", icon: "highlighter" },
  { name: "MCQ Solver", detail: "Solve multiple-choice papers and see why each answer is right", icon: "list-checks" },
  MARK_MY_ANSWERS,
  STUDY_ASSISTANT,
  // Was "Evaluate" (owner, 16 Dec 2026).
  { name: "Track Your Progress", detail: "See your strengths, gaps and what to revise next", icon: "chart-column" },
  AD_FREE,
  GUARDIAN_DASHBOARD,
];

// Each later plan's own benefits only: what it has of the plans below is added by `planBenefits`, each once.
// Predicted Papers are on every plan's own list, at its own depth, so every card describes them.
const PLUS_FEATURES: readonly PlanFeature[] = [
  { name: "Full Syllabus Video Course", detail: "Watch video lessons that cover the full syllabus", icon: "monitor-play" },
  { name: "Topical Past Papers", detail: "3 years of questions and mark schemes, grouped by syllabus topic", icon: "topical-papers" },
  predictedPapers("basic"),
];

const PRO_FEATURES: readonly PlanFeature[] = [
  { name: "Topical Solved Past Papers", detail: "3 years of written solutions, grouped by syllabus topic", icon: "solved-papers" },
  { name: "Topical Video Solutions", detail: "3 years of video walkthroughs, grouped by syllabus topic", icon: "circle-play" },
  { name: "Practice/Mock Papers", detail: "Practice using full-length Practice/Mock Papers with structured questions and mark schemes", icon: "practice-papers" },
  predictedPapers("pro"),
  { name: "AI Instructor 24/7 Calling", detail: "Call an AI instructor at any hour for a guided lesson", icon: "phone-call", note: 4 },
  { name: "Higher AI Usage Limits", detail: "Use AI marking and study tools more often than on Plus", icon: "trending-up", note: 1 },
];

const ULTRA_FEATURES: readonly PlanFeature[] = [
  { name: "Yearly Solved Past Papers", detail: "3 years of full past papers with written solutions", icon: "solved-papers" },
  { name: "Yearly Video Solutions", detail: "3 years of video walkthroughs for full past papers", icon: "circle-play" },
  predictedPapers("premium"),
  { name: "Ultra AI Reasoning", detail: "Top-tier AI models work through complex questions step by step", icon: "brain-circuit", note: 4 },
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
    summary: "Access revision notes, compiled past papers, predicted papers and essential AI study tools in an ad-free learning experience.",
    price: usd(79),
    priceUnit: "USD · one-time",
    billing: "one-time",
    neutral: true,
    predicted: "includes-one",
    predictedDepth: "basic",
    cta: "Get started",
    listHeading: "Everything in Free, and:",
    features: GO_FEATURES,
    includes: upTo(GO_FEATURES),
  },
  {
    id: "plus",
    name: "Plus",
    summary: "Master your syllabus with full video courses, topical past papers, revision notes and AI-powered study tools.",
    price: usd(129),
    priceUnit: "USD · one-time",
    billing: "one-time",
    predicted: "includes-one",
    predictedDepth: "basic",
    cta: "Get started",
    listHeading: "Everything in Go, and:",
    features: PLUS_FEATURES,
    includes: upTo(GO_FEATURES, PLUS_FEATURES),
  },
  {
    id: "pro",
    name: "Pro",
    tag: "Popular",
    summary: "Prepare confidently with topical solutions, video walkthroughs, mock exams and a 24/7 AI instructor.",
    price: usd(199),
    priceUnit: "USD · one-time",
    billing: "one-time",
    predicted: "includes-one",
    predictedDepth: "pro",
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
    summary: "Unlock our most complete exam preparation experience with yearly solutions, premium predicted papers and advanced AI reasoning.",
    price: usd(249),
    priceUnit: "USD · one-time",
    billing: "one-time",
    predicted: "includes-one",
    predictedDepth: "premium",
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

/** Whether a plan costs anything (every plan since the owner's matrix of 15 Dec 2026, Go $79 too). */
export function isPaidPlan(tier: StudentPlanTier): boolean {
  return (tier.price.amount ?? 0) > 0;
}

/** When every plan's access ends (owner's pricing reference, 14 Dec 2026; kept on 15 and 16 Dec 2026). */
export const PLAN_ACCESS_UNTIL = "30 June 2027";

/**
 * The exam series each board's plans run through: the board's own series ending by `PLAN_ACCESS_UNTIL`
 * (its May/June, May, Summer or April/May series, as `EXAM_BOARDS[].seriesPattern` names them). Shown under each
 * plan's price as "Full access through your May/June 2027 CAIE exams" (owner brief "Pricing Card Payment & Exam Access Wording", 16 Dec 2026); a board
 * without one shows no line, never an unconfirmed date.
 */
export const PLAN_EXAM_SERIES: Readonly<Partial<Record<BoardSlug, string>>> = {
  caie: "May/June 2027",
  edexcel: "May/June 2027",
  aqa: "May/June 2027",
  ocr: "May/June 2027",
  ib: "May 2027",
  wjec: "Summer 2027",
  ccea: "Summer 2027",
  sqa: "April/May 2027",
};

/** "Full access through your May/June 2027 CAIE exams", for the board chosen; null for a board with no series set. */
export function planAccessLine(board: { readonly slug: BoardSlug; readonly code: string }): string | null {
  const series = PLAN_EXAM_SERIES[board.slug];
  return series ? `Full access through your ${series} ${board.code} exams` : null;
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
      { name: "AI Instructor 24/7 Calling", detail: "Call an AI instructor at any hour for a guided lesson", icon: "phone-call", note: 4 },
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
    // Every plan includes one variant; further ones are added here (owner, 15 Dec 2026), or bought one at a time as products.
    plans: ["go", "plus", "pro", "ultra"],
    eyebrow: "Add-on",
    title: "Predicted Paper variants",
    summary: "Exam-style practice for the upcoming session, one variant at a time.",
    price: null,
    priceText: "Per variant",
    priceUnit: "",
    priceNote: "Each variant is priced on its own",
    cta: "Choose a variant",
    listHeading: "With your plan:",
    features: [{ name: "Every plan", detail: "One variant included at the plan's level; add more at their own prices", icon: "predicted-papers", note: 2 }],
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
  if (addOn.length === STUDENT_PLAN_TIERS.length) return "Predicted Papers are an add-on with every plan, each variant priced on its own.";
  const one = named("includes-one");
  if (one.length === STUDENT_PLAN_TIERS.length)
    return "Every plan includes one Predicted Papers variant you choose: Basic Predicted Papers on Go and Plus, Pro Predicted Papers on Pro and Premium Predicted Papers on Ultra. More variants can be bought separately at their own prices.";
  return [
    one.length ? `${listNames(one)} include one Predicted Paper variant you choose.` : "",
    addOn.length ? `With ${listNames(addOn)}, Predicted Papers are an add-on.` : "",
  ]
    .filter(Boolean)
    .join(" ");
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
    text: "Every plan has a limit on how much you can use PapaCambridge AI. Pro’s limit is higher than Plus’s, and Ultra’s is the highest: near-unlimited, not unlimited.",
  },
  {
    n: 2,
    label: "Predicted Papers",
    text: "Exam-style practice papers written for upcoming sessions. They are not real exam papers. One variant is included with your plan. Choose your variant and purchase additional variants at their individual prices. Basic Predicted Papers (Go and Plus) come with the mark scheme, Pro Predicted Papers with detailed answers too, and Premium Predicted Papers (Ultra) with the latest Cambridge candidate responses as well.",
  },
  {
    n: 3,
    label: "Access period",
    // The confirmed date (Batch 4B, owner decision D4), for every plan, each a one-time payment (owner, 16 Dec 2026).
    text: `Every plan is a one-time payment and gives access until ${PLAN_ACCESS_UNTIL}, shown on the plan before you pay.`,
  },
  {
    n: 4,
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
 * The student's add-ons, each a shop variation by its cart line id (`lineIdFor`). `included` is the one
 * Predicted Papers variant the plan includes (every plan since 15 Dec 2026), at the plan's level;
 * `added` are paid Predicted Papers variants, never the included one twice (16 Dec 2026: the shop's
 * own Predicted Papers, by subject, session and variant, in place of the earlier plain variant list).
 */
/**
 * The selection without one paid line of its quote, by the line's id (`added-{variant}` or
 * `product-{line}`, as `planQuote` names them): how the live summary's Remove and step 2's own Remove
 * change the same selection. The plan, its included variant and included products are never removed this way.
 */
export function selectionWithout(selection: AddonSelection, lineId: string): AddonSelection {
  // Paid lines only: what the plan includes is changed where it is set up, never removed from the summary.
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

export interface AddonSelection {
  readonly included: string | null;
  readonly added: readonly string[];
  /**
   * The one subject the plan covers, by its curriculum slug (owner brief "Subject-Based Student Plans",
   * 16 Dec 2026): a plan never covers every subject of its level. Chosen by the student, never assumed.
   */
  readonly subject?: string | null;
  /**
   * The plan's own included products, as the student set them up: one shop variation per included
   * product (`planSlots`), for the plan's subject, never charged. Saved only once every option is chosen.
   */
  readonly includes?: readonly string[];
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
 * their own picker (one variant included, more at full price). Courses aren't offered here yet: they
 * have their own pages and sample price, and which courses a plan's video benefits cover isn't decided.
 */
export const PLAN_PRODUCT_CATEGORIES: readonly ProductType[] = ["compiled-past-papers", "topical-papers", "solved-papers", "practice-papers", "notes-and-books"];

/**
 * One shop variation as plan coverage reads it (16 Dec 2026): its product, category and option values by
 * attribute ("years": ["y3"], "type": ["topical"], "package": ["pkg-basic"]). Built from the shop's own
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
 * is needed. These are the prototype's reading of
 * the plan benefits: "3 years" is the shop's "Latest 3 years" and "written solutions" its Basic
 * package. Which exact products and options each plan covers is not approved (PRODUCT, open decisions).
 */
export interface PlanCoverageRule {
  readonly benefits: readonly string[];
  readonly category: ProductType;
  readonly where?: Readonly<Partial<Record<"type" | "years" | "package", readonly string[]>>>;
  /** What it includes, in words, for the picker's note: "the latest 3 years, Basic package". */
  readonly summary?: string;
  /**
   * The shop product the plan includes one of, by its step 2 name ("Compiled Past Papers"): an included
   * product the student sets up for the plan's subject (`planSlots`).
   */
  readonly title: string;
}

export const PLAN_COVERAGE: readonly PlanCoverageRule[] = [
  { benefits: [BULK_DOWNLOAD_BENEFIT], category: "compiled-past-papers", title: "Compiled Past Papers" },
  { benefits: ["Topical Past Papers"], category: "topical-papers", title: "Topical Past Papers" },
  {
    benefits: ["Topical Solved Past Papers"],
    category: "solved-papers",
    where: { type: ["topical"], years: ["y3"], package: ["pkg-basic"] },
    summary: "the latest 3 years of Topical Solved Past Papers, Basic package",
    title: "Topical Solved Past Papers",
  },
  {
    benefits: ["Yearly Solved Past Papers"],
    category: "solved-papers",
    where: { type: ["yearly"], years: ["y3"], package: ["pkg-basic"] },
    summary: "the latest 3 years of Yearly Solved Past Papers, Basic package",
    title: "Yearly Solved Past Papers",
  },
  { benefits: ["Practice/Mock Papers"], category: "practice-papers", title: "Practice/Mock Papers" },
  // "Revision Notes" is the plans' name for Premium Notes/Books (owner, 14 Dec 2026).
  { benefits: ["Revision Notes"], category: "notes-and-books", title: "Premium Notes/Books" },
];

/** The rules a plan has every benefit of. */
export function planCoverageRules(tier: StudentPlanTier): readonly PlanCoverageRule[] {
  return PLAN_COVERAGE.filter((rule) => rule.benefits.every((name) => tier.includes.includes(name)));
}

/**
 * One product a plan includes for its subject, which the student sets up before checkout (owner brief
 * "Subject-Based Student Plans", 16 Dec 2026): the plan's one Predicted Papers variant, then one shop
 * variation of each product its benefits include, with the options the plan allows. `id` is step 2's
 * category id ("compiled-past-papers", "solved-topical"…), or `PREDICTED_SLOT`.
 */
export interface PlanSlot {
  readonly id: string;
  readonly title: string;
  /** Null for Predicted Papers, which the plan's package decides (`isIncludableVariant`). */
  readonly rule: PlanCoverageRule | null;
}

export const PREDICTED_SLOT = "predicted-papers";

function slotId(rule: PlanCoverageRule): string {
  const type = rule.where?.type?.[0];
  return rule.category === "solved-papers" && type ? `solved-${type}` : rule.category;
}

/** Everything a plan includes that the student sets up, Predicted Papers first, then the shop's order. */
export function planSlots(tier: StudentPlanTier): readonly PlanSlot[] {
  const products = planCoverageRules(tier).map((rule) => ({ id: slotId(rule), title: rule.title, rule }));
  const depth = tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth] : null;
  return tier.predicted === "includes-one" ? [{ id: PREDICTED_SLOT, title: depth?.name ?? "Predicted Papers", rule: null }, ...products] : products;
}

/** Whether a rule's plan gives this exact variation: its category, and every option it fixes (years, type, package). */
export function ruleAllows(rule: PlanCoverageRule, facts: VariationFacts): boolean {
  if (rule.category !== facts.category) return false;
  return (Object.entries(rule.where ?? {}) as [string, readonly string[]][]).every(([attribute, allowed]) => {
    const values = facts.values[attribute] ?? [];
    return values.length > 0 && values.every((value) => allowed.includes(value));
  });
}

/** A shop category the plan includes whole, whatever its options (a rule with no `where`). */
export function planIncludesCategory(tier: StudentPlanTier, category: ProductType): boolean {
  return planCoverageRules(tier).some((rule) => rule.category === category && !rule.where);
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
 * What the student has set up of a plan so far, which decides how a paid add-on stands to it: the
 * plan's subject, the included products and variant chosen (their options), and which included
 * products (`PlanSlot` ids) are set up.
 */
export interface PlanSetup {
  readonly subject: string | null;
  readonly included: readonly VariationFacts[];
  readonly filled: readonly string[];
}

export const NO_SETUP: PlanSetup = { subject: null, included: [], filled: [] };

/**
 * How a plan, as the student set it up, stands to one shop variation (owner brief "Subject-Based Student
 * Plans", 16 Dec 2026: a plan covers one subject, and includes the products the student sets up for it):
 * - "included": an included product or variant already gives it, so it is never charged again;
 * - "open": the plan includes it for its subject and that product isn't set up yet, so it is chosen there, free;
 * - "coverage": the plan subject's included product with more (other papers, more years);
 * - "upgrade": a fuller package than the plan includes;
 * - "pending": no subject is chosen yet and the plan includes products of this kind, so whether the plan
 *   gives it can't be told: never an add-on until the subject is chosen (owner brief "Fix Incorrect Charges
 *   for Included Student Plan Products", 16 Dec 2026);
 * - "extra": anything else, another subject's products among them.
 * Coverage and upgrades are sold at full price: no upgrade price is set (open decision).
 */
export type PlanCoverKind = "included" | "open" | "coverage" | "upgrade" | "pending" | "extra";

export function planCoverKind(tier: StudentPlanTier, line: { readonly subjectId: string; readonly facts: VariationFacts }, setup: PlanSetup = NO_SETUP): PlanCoverKind {
  const { facts } = line;
  if (setup.included.some((included) => coveredByIncluded(included, facts))) return "included";
  // Without a subject, a product the plan includes is a set-up still to make, never a paid add-on.
  if (!setup.subject) return planCoverageRules(tier).some((rule) => rule.category === facts.category) ? "pending" : "extra";
  if (line.subjectId !== setup.subject) return "extra";
  const open = planSlots(tier).some((slot) => slot.rule && !setup.filled.includes(slot.id) && ruleAllows(slot.rule, facts));
  if (open) return "open";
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

/** The shop package a plan's included Predicted Papers variant comes in, or null without one. */
export function includedPackage(tier: StudentPlanTier): string | null {
  return tier.predicted === "includes-one" && tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth].package : null;
}

/** A Predicted Papers variation the plan can include: one variant (no bundle) at the plan's package. */
export function isIncludableVariant(tier: StudentPlanTier, line: Pick<PlanProductAddon, "category" | "bundle" | "facts">): boolean {
  const pkg = includedPackage(tier);
  return line.category === "predicted-papers" && !line.bundle && pkg !== null && (line.facts.values.package ?? []).join() === pkg;
}

/**
 * True when a Predicted Papers variation gives nothing beyond the included one: the same product and
 * options at the same or a lower package. It is never charged (the included variant would be paid twice).
 */
export function coveredByIncluded(included: VariationFacts, candidate: VariationFacts): boolean {
  if (included.product !== candidate.product) return false;
  const attributes = new Set([...Object.keys(included.values), ...Object.keys(candidate.values)]);
  for (const attribute of attributes) {
    const a = (included.values[attribute] ?? []).join("+");
    const b = (candidate.values[attribute] ?? []).join("+");
    if (attribute === "package") {
      if (!contains("package", a, b)) return false;
    } else if (a !== b) return false;
  }
  return true;
}

/** The included variant's own options, then the plan's level of content in place of the shop's package name. */
export function includedVariantDetail(tier: StudentPlanTier, line: Pick<PlanProductAddon, "detail" | "parts">): string {
  const depth = tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth] : null;
  const own = line.parts ? line.parts.filter((part) => part.attribute !== "package").map((part) => part.text) : [line.detail];
  return [...own, depth?.content].filter(Boolean).join(" · ");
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
  /** A bundle value is chosen ("All variants", "Both AS & A Level"): never a plan's one included variant. */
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
 * subjects, and which included products the chosen subject must have set up.
 */
export interface PlanAddonOffer {
  readonly lines?: readonly PlanProductAddon[];
  /** The subjects a plan can cover at the board and level, by slug; a subject outside them is dropped. */
  readonly subjects?: readonly string[];
  /** Those subjects' names by slug ("Mathematics 0580"), so an order can name a subject with nothing chosen yet. */
  readonly subjectLabels?: Readonly<Record<string, string>>;
  /**
   * The included products (`PlanSlot` ids) the chosen subject can be set up with: the product is sold for
   * that subject with options the plan allows and a price. Each must be set up before checkout.
   */
  readonly required?: readonly string[];
  /**
   * Included products and the included variant the chosen subject offers exactly one option of: nothing to
   * choose, so each counts as set up where nothing else is (line ids).
   */
  readonly implicit?: readonly string[];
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
  /** Products the student added that an included product already gives (after a change of plan, say). */
  readonly alreadyIncluded: readonly LeftOutLine[];
  /** Paid products that are now one of the plan's own set-ups (the subject chosen after them, say): no longer charged. */
  readonly nowIncluded: readonly LeftOutLine[];
  /** Included products and variants that don't fit the plan or its subject any more (a change of plan or subject). */
  readonly notIncluded: readonly LeftOutLine[];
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
  const notIncluded: LeftOutLine[] = [];
  const alreadyIncluded: LeftOutLine[] = [];
  const nowIncluded: LeftOutLine[] = [];

  // The included Predicted Papers variant: the plan subject's own, one variant at the plan's package.
  const predicted = (id: string | null | undefined) => {
    const line = id ? byId.get(id) : undefined;
    return line && line.category === "predicted-papers" ? line : undefined;
  };
  const includedLine = tier.predicted === "includes-one" ? predicted(selection.included) : undefined;
  const chosenVariant = includedLine && subject && includedLine.subjectId === subject && isIncludableVariant(tier, includedLine) ? includedLine : undefined;
  if (includedLine && !chosenVariant) notIncluded.push(named(includedLine));
  const onlyVariant = (offer.implicit ?? []).map((id) => predicted(id)).find((line) => line && subject && line.subjectId === subject && isIncludableVariant(tier, line));
  const included = tier.predicted === "includes-one" ? (chosenVariant ?? onlyVariant) : undefined;

  // The included products: one per included product of the plan, the plan subject's own, with options the plan allows.
  const slots = planSlots(tier);
  const filled = new Map<string, PlanProductAddon>();
  const fits = (line: PlanProductAddon) =>
    subject && line.subjectId === subject ? slots.find((slot) => slot.rule && !filled.has(slot.id) && ruleAllows(slot.rule, line.facts)) : undefined;
  for (const id of new Set(selection.includes ?? [])) {
    const line = byId.get(id);
    if (!line || line.category === "predicted-papers") continue;
    const slot = fits(line);
    if (slot) filled.set(slot.id, line);
    else notIncluded.push(named(line));
  }
  // An included product with only one option for the subject counts as set up: there is nothing to choose.
  for (const id of offer.implicit ?? []) {
    const line = byId.get(id);
    const slot = line && line.category !== "predicted-papers" ? fits(line) : undefined;
    if (slot) filled.set(slot.id, line!);
  }

  // Paid products: never one an included product already gives. One the plan includes for its subject and
  // that isn't set up yet becomes that included product: the student's own choice, now not charged.
  const givenBy = () => [...filled.values(), ...(included ? [included] : [])].map((line) => line.facts);
  const products: string[] = [];
  for (const id of new Set(selection.products ?? [])) {
    const line = byId.get(id);
    if (!line || line.category === "predicted-papers") continue;
    if (givenBy().some((facts) => coveredByIncluded(facts, line.facts))) {
      alreadyIncluded.push(named(line));
      continue;
    }
    const slot = fits(line);
    if (slot) {
      filled.set(slot.id, line);
      nowIncluded.push(named(line));
    } else products.push(id);
  }
  const includes = slots.flatMap((slot) => (filled.has(slot.id) ? [filled.get(slot.id)!.id] : []));

  // The subject's own plan rides along unchanged, so a link built from the quote keeps it.
  const own = selection.plan ? { plan: selection.plan } : {};
  if (tier.predicted === "none") return { selection: { included: null, added: [], subject, includes, pass, credits, products, ...own }, alreadyIncluded, nowIncluded, notIncluded };
  const moved = tier.predicted === "add-on" && selection.included ? [selection.included] : [];
  const added = [...new Set([...moved, ...selection.added])].filter((id) => {
    const line = predicted(id);
    return line !== undefined && id !== included?.id && !(included && coveredByIncluded(included.facts, line.facts));
  });
  return { selection: { included: included?.id ?? null, added, subject, includes, pass, credits, products, ...own }, alreadyIncluded, nowIncluded, notIncluded };
}

/**
 * A valid selection for a plan: unknown and repeated lines dropped; a subject the level offers; the
 * included variant and products the plan subject's own, one each, with options the plan allows
 * (`isIncludableVariant`, `ruleAllows`); paid variants and products never what an included one already
 * gives (`coveredByIncluded`), so nothing is charged twice; nothing on a plan without Predicted Papers.
 */
export function normalizeSelection(tier: StudentPlanTier, selection: AddonSelection, offer: PlanAddonOffer = {}): AddonSelection {
  return cleanSelection(tier, selection, offer).selection;
}

/** What the student has set up of the plan, for `planCoverKind`. */
export function planSetup(tier: StudentPlanTier, selection: AddonSelection, lines: readonly PlanProductAddon[]): PlanSetup {
  const byId = new Map(lines.map((line) => [line.id, line]));
  const chosen = [...(selection.included ? [selection.included] : []), ...(selection.includes ?? [])].flatMap((id) => byId.get(id) ?? []);
  const slots = planSlots(tier);
  const filled = chosen.flatMap((line) =>
    line.category === "predicted-papers" ? [PREDICTED_SLOT] : slots.filter((slot) => slot.rule && ruleAllows(slot.rule, line.facts)).slice(0, 1).map((slot) => slot.id),
  );
  return { subject: selection.subject ?? null, included: chosen.map((line) => line.facts), filled };
}

export interface QuoteLine {
  readonly id: string;
  readonly kind: "plan" | "included-variant" | "included-product" | "variant" | "product" | "discount" | "pass" | "credits";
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
}

/**
 * Why a quote has no total ("…-missing", "mixed-currency"), or what must still be chosen before checkout
 * ("subject-required", "configuration-required"). Only the first three hide the total: a plan still being
 * set up shows what it costs so far.
 */
export type QuoteProblem = "plan-price-missing" | "addon-price-missing" | "mixed-currency" | "subject-required" | "configuration-required" | "other-subject";

const SETUP_PROBLEMS: readonly QuoteProblem[] = ["subject-required", "configuration-required"];

/** One included product of the plan and whether the student has set it up: what the progress counts. */
export interface QuoteSlot {
  readonly id: string;
  readonly title: string;
  /** The quote line of what was chosen (`included-…` or `includes-…`), or null while it needs options. */
  readonly lineId: string | null;
}

export interface PlanQuote {
  readonly tier: StudentPlanTier;
  readonly selection: AddonSelection;
  readonly lines: readonly QuoteLine[];
  /** Every variant chosen, the included one too. */
  readonly variantCount: number;
  /** The add-on cost on its own before any discount, when every chosen add-on has a price in one currency. */
  readonly addonTotal: PricingPrice | null;
  /** What approved add-on discounts take off (shown as a saving), or null when none applies. */
  readonly savings: PricingPrice | null;
  /** One total in one currency, or null with the reason in `problems` (never a misleading figure). */
  readonly total: PricingPrice | null;
  readonly problems: readonly QuoteProblem[];
  /**
   * The included products the student sets up for the plan's subject, in order: those the subject can be
   * set up with, and any already set up. Checkout needs every one.
   */
  readonly slots: readonly QuoteSlot[];
  /**
   * Products in the selection that an included product already gives, so they are left out and never
   * charged (after a change of plan, say): named in the live summary rather than dropped without a word.
   */
  readonly alreadyIncluded: readonly LeftOutLine[];
  /**
   * Paid products the plan now includes as one of its set-ups (chosen before the subject, say): moved there,
   * never charged, and named in the live summary (owner brief "Fix Incorrect Charges…", 16 Dec 2026).
   */
  readonly nowIncluded: readonly LeftOutLine[];
  /** Included products or variants the plan or its subject no longer takes (a change of plan or subject): left out, and named. */
  readonly notIncluded: readonly LeftOutLine[];
  /**
   * Paid add-ons chosen before the plan's subject (a purchase for a child, whose subject is chosen beside the
   * add-ons): kept, shown and removable, but not charged or counted in any total until the subject is chosen,
   * when each is judged again (`addonsOpen`). Never in `lines`, so no order can carry one. Once the subject is
   * known nothing waits for the set-ups (owner, 17 Dec 2026: add or remove optional items in any order): each
   * quote judges every add-on again, so one the plan includes is never charged (`cleanSelection`).
   */
  readonly held: readonly QuoteLine[];
}

/** True once the plan is set up: its subject chosen and every included product set up. Checkout waits for this. */
export function setupComplete(quote: Pick<PlanQuote, "problems">): boolean {
  return !quote.problems.some((problem) => SETUP_PROBLEMS.includes(problem));
}

/**
 * True once add-ons can be added and charged: the plan's subject is known. They don't wait for the included
 * products or the included variant (owner, 17 Dec 2026: "make it flexible anyone can add remove optional
 * items or anything in any order"). Nothing the plan includes is ever charged: an add-on is offered only when
 * the plan can't include it (`planCoverKind`: one an open set-up could be says "choose it under Included"),
 * and each quote judges every add-on again (`cleanSelection`: one a set-up now gives is dropped, one that fits
 * an open set-up becomes it, at no charge).
 */
export function addonsOpen(quote: Pick<PlanQuote, "problems">): boolean {
  return !quote.problems.includes("subject-required");
}

/** True when nothing is left to choose: the subject, and every included product set up. */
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
 * One plan bought for several subjects: one Student Plan per subject, each with its own set-up, included
 * Predicted Papers variant and add-ons, priced by its own `planQuote`; then added up once, here, into one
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
  const order: readonly QuoteProblem[] = ["plan-price-missing", "addon-price-missing", "mixed-currency", "subject-required", "configuration-required", "other-subject"];
  const raised = new Set<QuoteProblem>(quotes.flatMap((quote) => quote.problems));
  if (misplaced.length) raised.add("other-subject");
  const problems = order.filter((problem) => raised.has(problem));
  const charged = (quote: PlanQuote) => quote.lines.some((line) => line.kind !== "plan" && line.kind !== "discount" && !line.included);
  const hasAddons = quotes.some(charged);
  // Each subject at its own plan's price (they may differ: owner brief, 17 Dec 2026).
  const plans = sum(quotes.map((quote) => quote.tier.price));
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

/** True when the whole purchase can go to checkout: every subject chosen and set up, one total, nothing misplaced. */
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

/**
 * The one price calculation for the plan card, the configurator, the purchase summary and the cart:
 * the plan's price plus only what is charged, never its included variant or included products (owner
 * briefs, 15 and 16 Dec 2026). A plan still being set up (no subject, an included product without its
 * options) keeps its total, so the summary shows the amount so far; `problems` says what checkout needs.
 * Before the subject no paid add-on is charged: each waits in `held` (owner brief "Fix Incorrect Charges
 * for Included Student Plan Products", 16 Dec 2026), so an included product chosen as an add-on before the
 * subject can never raise the total, and is moved to the plan once the subject is chosen (`nowIncluded`).
 * After it, add-ons are charged in any order, the included set-ups done or not (owner, 17 Dec 2026).
 */
export function planQuote(tier: StudentPlanTier, selection: AddonSelection, offer: PlanAddonOffer = {}, discounts: readonly AddonDiscount[] = ADDON_DISCOUNTS): PlanQuote {
  const { selection: clean, alreadyIncluded, nowIncluded, notIncluded } = cleanSelection(tier, selection, offer);
  const packs = offer.packs ?? [];
  const byId = new Map((offer.lines ?? []).map((line) => [line.id, line]));
  const priceOrNull = (price: PricingPrice | null) => (price && price.amount !== null ? price : null);
  const depth = tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth] : null;
  const lines: QuoteLine[] = [{ id: tier.id, kind: "plan", label: `${tier.name} plan`, price: priceOrNull(tier.price) }];

  // What the student sets up: each included product the subject can have, in the plan's order.
  // A product fits one included product at most (each is its own category, or solved type).
  const required = new Set(offer.required ?? []);
  const slots: QuoteSlot[] = planSlots(tier).flatMap((slot) => {
    const rule = slot.rule;
    const product = rule ? (clean.includes ?? []).find((id) => ruleAllows(rule, byId.get(id)!.facts)) : undefined;
    const line = slot.id === PREDICTED_SLOT ? (clean.included ? `included-${clean.included}` : null) : product ? `includes-${product}` : null;
    return line || required.has(slot.id) ? [{ id: slot.id, title: slot.title, lineId: line }] : [];
  });
  const problems: QuoteProblem[] = [];
  if (offer.subjects && offer.subjects.length > 0 && !clean.subject) problems.push("subject-required");
  if (slots.some((slot) => !slot.lineId)) problems.push("configuration-required");
  // A paid add-on chosen before the subject waits, uncharged (`held`); after it, each is charged at once (`addonsOpen`).
  const held: QuoteLine[] = [];
  const variantLines = addonsOpen({ problems }) ? lines : held;
  const productLines = variantLines;

  if (clean.included) {
    const variant = byId.get(clean.included)!;
    lines.push({
      id: `included-${variant.id}`,
      kind: "included-variant",
      label: `${depth?.name ?? "Predicted Papers"}: ${variant.subject}`,
      detail: includedVariantDetail(tier, variant),
      category: "predicted-papers",
      price: null,
      included: true,
      sample: variant.sample,
    });
  }
  for (const id of clean.includes ?? []) {
    const product = byId.get(id)!;
    lines.push({ id: `includes-${product.id}`, kind: "included-product", label: product.label, detail: product.detail, category: product.category, price: null, included: true, sample: product.sample });
  }
  for (const id of clean.added) {
    const variant = byId.get(id)!;
    variantLines.push({
      id: `added-${variant.id}`,
      kind: "variant",
      label: `Predicted Papers: ${variant.subject}`,
      detail: variant.detail,
      category: "predicted-papers",
      price: priceOrNull(variant.price),
      sample: variant.sample,
    });
  }
  for (const id of clean.products ?? []) {
    const product = byId.get(id)!;
    productLines.push({ id: `product-${product.id}`, kind: "product", label: product.label, detail: product.detail, category: product.category, price: priceOrNull(product.price), sample: product.sample });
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
    const all = sum([tier.price, ...paid.map((line) => line.price), ...(savings ? [{ amount: -savings.amount, currency: savings.currency }] : [])]);
    if (all.problem) problems.push(all.problem);
    else total = all.total;
  }
  return {
    tier,
    selection: clean,
    lines,
    variantCount: (clean.included ? 1 : 0) + clean.added.length,
    addonTotal,
    savings,
    total,
    problems,
    slots,
    alreadyIncluded,
    nowIncluded,
    notIncluded,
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
 * the old 60-character limit dropped most variations without a word.
 */
const PRODUCT_ID = /^[a-z0-9-]{1,120}(~[a-z0-9-]{1,160})?$/;

export function productsFromParam(value: string | null | undefined): readonly string[] {
  if (!value) return [];
  return [...new Set(value.split(",").map((part) => part.trim()))].filter((part) => PRODUCT_ID.test(part)).slice(0, 30);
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
    case "configuration-required":
      return `Set up every product ${tier.name} includes before checkout.`;
    case "other-subject":
      return "A product for one of your subjects is listed under another subject. Remove it, then add it in its own subject’s tab.";
  }
}

/* ---------- URL state (`?level=…&plan=…&variants=…`) ---------- */

/** `variants=+slug~v1,slug~v2`: the included variant first, marked `+`; then the paid ones (cart line ids). */
export function selectionToParam(selection: AddonSelection): string | null {
  const parts = [...(selection.included ? [`+${selection.included}`] : []), ...selection.added];
  return parts.length ? parts.join(",") : null;
}

export function selectionFromParam(value: string | null | undefined): AddonSelection {
  if (!value) return NO_ADDONS;
  const parts = value.split(",").map((part) => part.trim()).filter(Boolean).slice(0, 20);
  const plain = (part: string) => (part.startsWith("+") ? part.slice(1) : part);
  const valid = parts.filter((part) => PRODUCT_ID.test(plain(part)));
  const included = valid.find((part) => part.startsWith("+"))?.slice(1) ?? null;
  return { included, added: valid.filter((part) => !part.startsWith("+")) };
}

/*
 * Several subjects in the URL (owner brief "Multi-Subject Student Plans", 16 Dec 2026): the first subject keeps
 * the keys a single-subject link always had (`subject`, `variants`, `includes`, `products`), so every earlier
 * link still opens the same choice; the second uses `subject2`, `variants2`, …, up to `PLAN_MAX_SUBJECTS`.
 * `tier`, `tier2`, … name a subject's own plan where it differs from the purchase's `plan` (17 Dec 2026).
 */
const SUBJECT_PARAM_KEYS = ["subject", "variants", "includes", "products", "tier"] as const;
export type SubjectParamKey = (typeof SUBJECT_PARAM_KEYS)[number];

/** The URL key of one subject's part of the choice: `subject`, `subject2`, `subject3`, … */
export function subjectParamKey(key: SubjectParamKey, index: number): string {
  return index ? `${key}${index + 1}` : key;
}

/** One subject's choice from the URL: its subject, Predicted Papers variants, set-ups, added products and own plan. */
function subjectSelectionFromParams(params: { get(name: string): string | null }, index: number): AddonSelection {
  const plan = params.get(subjectParamKey("tier", index));
  return {
    ...selectionFromParam(params.get(subjectParamKey("variants", index))),
    subject: subjectFromParam(params.get(subjectParamKey("subject", index))),
    includes: productsFromParam(params.get(subjectParamKey("includes", index))),
    products: productsFromParam(params.get(subjectParamKey("products", index))),
    plan: isStudentPlanId(plan) ? plan : null,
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

/** Every subject's URL keys for a list of choices; keys of subjects no longer there are cleared. */
export function subjectSelectionsToParams(selections: readonly AddonSelection[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let index = 0; index <= PLAN_MAX_SUBJECTS; index++) {
    const entry = selections[index];
    out[subjectParamKey("subject", index)] = entry?.subject ?? null;
    out[subjectParamKey("variants", index)] = entry ? selectionToParam(entry) : null;
    out[subjectParamKey("includes", index)] = entry ? productsToParam(entry.includes) : null;
    out[subjectParamKey("products", index)] = entry ? productsToParam(entry.products) : null;
    out[subjectParamKey("tier", index)] = entry?.plan ?? null;
  }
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
    a: `Every plan includes Revision Notes, ${BULK_DOWNLOAD_BENEFIT}, one Predicted Papers variant (Basic Predicted Papers on Go and Plus, Pro Predicted Papers on Pro, Premium Predicted Papers on Ultra), Write Papers Online, Full Featured Annotation, the MCQ Solver, Mark My Answers, the Study Assistant, progress tracking, an ad-free study experience and the Parent / Guardian Dashboard. Plus adds the Full Syllabus Video Course and Topical Past Papers. Pro adds Topical Solved Past Papers, Topical Video Solutions, Practice/Mock Papers, AI Instructor 24/7 Calling and higher AI usage limits. Ultra adds Yearly Solved Past Papers, Yearly Video Solutions, Ultra AI Reasoning and near-unlimited AI usage.`,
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
    a: "No. Each plan covers one subject at the exam board and level you choose, for example Cambridge IGCSE Mathematics. You choose the subject in step 2 and set up the products the plan includes for it, such as which papers and variants. Products for other subjects can be added there at their own prices. You can change your exam board from the board button in the header, and your level from the Plans menu.",
  },
  {
    id: "predicted",
    q: "How do Predicted Papers work with a plan?",
    a: "Every plan includes one Predicted Papers variant you choose in step 2, at no extra cost: Basic Predicted Papers on Go and Plus (questions with mark scheme), Pro Predicted Papers on Pro (with detailed answers too) and Premium Predicted Papers on Ultra (with the latest Cambridge candidate responses as well). Further variants can be added there at their full individual prices, or bought one at a time without a plan.",
  },
  {
    id: "ai-usage",
    q: "What do higher and near-unlimited AI usage mean?",
    // The AI credits sentence and the "What is the AI Pro pass?" question were removed (owner, 15 Dec 2026);
    // the 2x, 5x and 10x multiples went with the matrix of 15 Dec 2026, which sets no quotas.
    a: "Every plan has a limit on how much you can use PapaCambridge AI. Pro lets you use AI marking and study tools more often than Plus, and Ultra’s near-unlimited usage is the highest, though not unlimited. The exact limits are not set yet.",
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

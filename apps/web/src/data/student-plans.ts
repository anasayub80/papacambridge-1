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
 * Plans, prices and benefits come from the owner's updated plan matrix (brief, 15 Dec 2026): Go
 * "with a Go account" (no billing cadence given), and Plus, Pro and Ultra as one-time
 * payments with no automatic renewal, for one exam board and one level, until 30 June 2027 (the
 * approved date; the matrix's "30 June 2022" is not used). The owner's final update (15 Dec 2026)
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
   * How the plan is paid: "one-time" (no automatic renewal), or null where the owner hasn't said
   * (Go, $79 "with a Go account": no one-time or recurring label is shown for it).
   */
  readonly billing: "one-time" | null;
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
// "Revision Notes" is the plans' name for Premium Notes & Books, the one notes product (owner, 14 Dec 2026).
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
  { name: "Track your progress", detail: "See your strengths, gaps and what to revise next", icon: "chart-column" },
  AD_FREE,
  GUARDIAN_DASHBOARD,
];

// Each later plan's own benefits only: what it has of the plans below is added by `planBenefits`, each once.
// Predicted Papers are on every plan's own list, at its own depth, so every card describes them.
const PLUS_FEATURES: readonly PlanFeature[] = [
  { name: "Full Syllabus Video Course", detail: "Watch video lessons that cover the full syllabus", icon: "monitor-play" },
  { name: "Topical Past Papers", detail: "Practice past questions grouped by syllabus topic", icon: "topical-papers" },
  predictedPapers("basic"),
];

const PRO_FEATURES: readonly PlanFeature[] = [
  { name: "Topical Solved Past Papers", detail: "3 years of written solutions, grouped by syllabus topic", icon: "solved-papers" },
  { name: "Topical Video Solutions", detail: "3 years of video walkthroughs, grouped by syllabus topic", icon: "circle-play" },
  { name: "Practice & Mock Papers", detail: "Full-length mock papers with structured answer guides", icon: "practice-papers" },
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
    priceUnit: "USD with a Go account",
    billing: null,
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

/** When the one-time plans' access ends (owner's pricing reference, 14 Dec 2026; kept on 15 Dec 2026). */
export const PLAN_ACCESS_UNTIL = "30 June 2027";

/** "Plus, Pro and Ultra": the plans sold as one-time payments with access until `PLAN_ACCESS_UNTIL`. */
export const ONE_TIME_PLAN_NAMES = listNames(STUDENT_PLAN_TIERS.filter((tier) => tier.billing === "one-time").map((tier) => tier.name));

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
      { name: "Track your progress", detail: "See your strengths, gaps and what to revise next", icon: "chart-column" },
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
    // The confirmed date, not an exam session (Batch 4B, owner decision D4); Go's access is not set.
    text: `${ONE_TIME_PLAN_NAMES} give access until ${PLAN_ACCESS_UNTIL}, shown on the plan before you pay. Go’s access period is not set yet.`,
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
 * change the same selection. The plan and its included variant are never removed this way.
 */
export function selectionWithout(selection: AddonSelection, lineId: string): AddonSelection {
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
  /** Other shop products added to the plan: each one variation of one product. */
  readonly products?: readonly string[];
  /** The AI Pro pass (Go and Plus only). */
  readonly pass?: boolean;
  /** The chosen AI credit pack's id. */
  readonly credits?: string | null;
}

export const NO_ADDONS: AddonSelection = { included: null, added: [], products: [], pass: false, credits: null };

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
 * is needed (a solved "both" variation needs topical and yearly). These are the prototype's reading of
 * the plan benefits: "3 years" is the shop's "Latest 3 years" and "written solutions" its Basic
 * package. Which exact products and options each plan covers is not approved (PRODUCT, open decisions).
 */
export interface PlanCoverageRule {
  readonly benefits: readonly string[];
  readonly category: ProductType;
  readonly where?: Readonly<Partial<Record<"type" | "years" | "package", readonly string[]>>>;
  /** What it includes, in words, for the picker's note: "the latest 3 years, Basic package". */
  readonly summary?: string;
}

export const PLAN_COVERAGE: readonly PlanCoverageRule[] = [
  { benefits: [BULK_DOWNLOAD_BENEFIT], category: "compiled-past-papers" },
  { benefits: ["Topical Past Papers"], category: "topical-papers" },
  {
    benefits: ["Topical Solved Past Papers"],
    category: "solved-papers",
    where: { type: ["topical"], years: ["y3"], package: ["pkg-basic"] },
    summary: "the latest 3 years of Topical Solved Past Papers, Basic package",
  },
  {
    benefits: ["Yearly Solved Past Papers"],
    category: "solved-papers",
    where: { type: ["yearly"], years: ["y3"], package: ["pkg-basic"] },
    summary: "the latest 3 years of Yearly Solved Past Papers, Basic package",
  },
  { benefits: ["Topical Solved Past Papers", "Yearly Solved Past Papers"], category: "solved-papers", where: { type: ["both"], years: ["y3"], package: ["pkg-basic"] } },
  { benefits: ["Practice & Mock Papers"], category: "practice-papers" },
  // "Revision Notes" is the plans' name for Premium Notes & Books (owner, 14 Dec 2026).
  { benefits: ["Revision Notes"], category: "notes-and-books" },
];

/** The rules a plan has every benefit of. */
export function planCoverageRules(tier: StudentPlanTier): readonly PlanCoverageRule[] {
  return PLAN_COVERAGE.filter((rule) => rule.benefits.every((name) => tier.includes.includes(name)));
}

/** A shop category the plan includes whole, whatever its options (a rule with no `where`). */
export function planIncludesCategory(tier: StudentPlanTier, category: ProductType): boolean {
  return planCoverageRules(tier).some((rule) => rule.category === category && !rule.where);
}

const PACKAGE_RANK: Readonly<Record<string, number>> = { "pkg-basic": 1, "pkg-pro": 2, "pkg-premium": 3 };
const yearsOf = (id: string) => Number(/^y(\d+)$/.exec(id)?.[1] ?? Number.NaN);

/** Whether a value holds everything a rule value gives: more years, a fuller package, or "both" types. */
function contains(attribute: string, value: string, wanted: string): boolean {
  if (value === wanted) return true;
  if (attribute === "years") return yearsOf(value) >= yearsOf(wanted);
  if (attribute === "package") return (PACKAGE_RANK[value] ?? 0) >= (PACKAGE_RANK[wanted] ?? Number.POSITIVE_INFINITY);
  if (attribute === "type") return value === "both" && (wanted === "topical" || wanted === "yearly");
  return false;
}

/**
 * How a plan covers one shop variation: "included" (the plan already gives exactly this, so it is never
 * sold with the plan), "overlaps" (it holds what the plan includes and more, like 5 years where the plan
 * has 3: sold at its full price, as no upgrade price is set), or "extra".
 */
export type PlanCover = "included" | "overlaps" | "extra";

export function planCover(tier: StudentPlanTier, facts: VariationFacts): PlanCover {
  const kind = planCoverKind(tier, facts);
  return kind === "coverage" || kind === "upgrade" ? "overlaps" : kind;
}

/**
 * The same verdict as step 2 labels it (owner brief, 16 Dec 2026, "Complete End-to-End Purchase
 * Experience"): "included" with the plan; "coverage", what the plan includes plus more years or the
 * other solved type; "upgrade", a fuller package than the plan's; or "extra", a product the plan doesn't
 * include. Coverage and upgrades are sold at full price: no upgrade price is set (open decision).
 */
export type PlanCoverKind = "included" | "coverage" | "upgrade" | "extra";

export function planCoverKind(tier: StudentPlanTier, facts: VariationFacts): PlanCoverKind {
  // An upgrade outranks more coverage when several rules overlap.
  let upgrade = false;
  let overlaps = false;
  for (const rule of planCoverageRules(tier)) {
    if (rule.category !== facts.category) continue;
    const where = Object.entries(rule.where ?? {}) as [string, readonly string[]][];
    const values = (attribute: string) => facts.values[attribute] ?? [];
    if (where.every(([attribute, allowed]) => values(attribute).length > 0 && values(attribute).every((value) => allowed.includes(value)))) return "included";
    if (where.every(([attribute, allowed]) => values(attribute).some((value) => allowed.some((wanted) => contains(attribute, value, wanted))))) {
      const fuller = values("package").some((value) => !(rule.where?.package ?? [value]).includes(value));
      overlaps = true;
      upgrade ||= fuller;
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
 * and level (Predicted Papers and other products alike; unknown ids are simply absent), and whether the
 * level sells a Predicted Papers variant the plan can include, so that one must be chosen.
 */
export interface PlanAddonOffer {
  readonly lines?: readonly PlanProductAddon[];
  readonly includable?: boolean;
  /** AI credit packs (not sold with a plan since 15 Dec 2026; kept for the calculation). */
  readonly packs?: readonly CreditPack[];
}

/**
 * A valid selection for a plan: unknown and repeated lines dropped; the included variant only a
 * Predicted Papers variation the plan can include (`isIncludableVariant`); paid variants never the
 * included one again or anything it already gives (`coveredByIncluded`); products never one the plan
 * already includes (`planCover`), so nothing is charged twice; nothing on a plan without Predicted Papers.
 */
export function normalizeSelection(tier: StudentPlanTier, selection: AddonSelection, offer: PlanAddonOffer = {}): AddonSelection {
  const packs = offer.packs ?? [];
  const pass = Boolean(selection.pass) && aiAddon("ai-pro-pass").plans.includes(tier.id);
  const credits =
    selection.credits && aiAddon("ai-credits").plans.includes(tier.id) && packs.some((pack) => pack.id === selection.credits) ? selection.credits : null;
  const byId = new Map((offer.lines ?? []).map((line) => [line.id, line]));
  const chosenProducts = [...new Set(selection.products ?? [])].filter((id) => {
    const line = byId.get(id);
    return line !== undefined && line.category !== "predicted-papers" && planCover(tier, line.facts) !== "included";
  });
  if (tier.predicted === "none") return { included: null, added: [], pass, credits, products: chosenProducts };
  const predicted = (id: string | null | undefined) => {
    const line = id ? byId.get(id) : undefined;
    return line && line.category === "predicted-papers" ? line : undefined;
  };
  const includedLine = tier.predicted === "includes-one" ? predicted(selection.included) : undefined;
  const included = includedLine && isIncludableVariant(tier, includedLine) ? includedLine : undefined;
  const moved = tier.predicted === "add-on" && selection.included ? [selection.included] : [];
  const added = [...new Set([...moved, ...selection.added])].filter((id) => {
    const line = predicted(id);
    return line !== undefined && id !== included?.id && !(included && coveredByIncluded(included.facts, line.facts));
  });
  return { included: included?.id ?? null, added, pass, credits, products: chosenProducts };
}

export interface QuoteLine {
  readonly id: string;
  readonly kind: "plan" | "included-variant" | "variant" | "product" | "discount" | "pass" | "credits";
  readonly label: string;
  /** A shop product's chosen options. */
  readonly detail?: string;
  /** The shop category, by its stable id: Predicted Papers lines are "predicted-papers" (never discounted). */
  readonly category?: ProductType;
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
  /** The add-on cost on its own before any discount, when every chosen add-on has a price in one currency. */
  readonly addonTotal: PricingPrice | null;
  /** What approved add-on discounts take off (shown as a saving), or null when none applies. */
  readonly savings: PricingPrice | null;
  /** One total in one currency, or null with the reason in `problems` (never a misleading figure). */
  readonly total: PricingPrice | null;
  readonly problems: readonly QuoteProblem[];
  /**
   * Products in the selection that the plan already includes, so they are left out and never charged
   * (after a change of plan, say): named in the live summary rather than dropped without a word.
   */
  readonly alreadyIncluded: readonly { readonly id: string; readonly label: string; readonly detail?: string }[];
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
 * a plan that includes one Predicted Papers variant (all four since the owner's final update, 15 Dec
 * 2026) costs its price plus only the additional variants, never the included one; a plan that sold
 * them only as add-ons would charge every chosen variant, and a plan without Predicted Papers none.
 */
export function planQuote(tier: StudentPlanTier, selection: AddonSelection, offer: PlanAddonOffer = {}, discounts: readonly AddonDiscount[] = ADDON_DISCOUNTS): PlanQuote {
  const clean = normalizeSelection(tier, selection, offer);
  const packs = offer.packs ?? [];
  const byId = new Map((offer.lines ?? []).map((line) => [line.id, line]));
  const priceOrNull = (price: PricingPrice | null) => (price && price.amount !== null ? price : null);
  const depth = tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth] : null;
  const lines: QuoteLine[] = [{ id: tier.id, kind: "plan", label: `${tier.name} plan`, price: priceOrNull(tier.price) }];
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
  for (const id of clean.added) {
    const variant = byId.get(id)!;
    lines.push({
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
    lines.push({ id: `product-${product.id}`, kind: "product", label: product.label, detail: product.detail, category: product.category, price: priceOrNull(product.price), sample: product.sample });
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
  if (tier.predicted === "includes-one" && offer.includable && !clean.included) problems.push("variant-required");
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
  if (!problems.length) {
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
    alreadyIncluded: [...new Set(selection.products ?? [])].flatMap((id) => {
      const line = byId.get(id);
      return line && line.category !== "predicted-papers" && planCover(tier, line.facts) === "included" ? [{ id, label: line.label, detail: line.detail }] : [];
    }),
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

/** Why a quote has no total, in words for the summary. */
export function quoteProblemText(problem: QuoteProblem, tier: StudentPlanTier): string {
  switch (problem) {
    case "plan-price-missing":
      return `The ${tier.name} price is not set yet, so there is no total.`;
    case "addon-price-missing":
      return "An add-on price will be confirmed at checkout, so there is no total yet.";
    case "mixed-currency":
      return "An add-on price isn’t in US dollars, so it is not added into one total.";
    case "variant-required":
      return `Choose the Predicted Papers variant ${tier.name} includes.`;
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
    a: `Every plan includes Revision Notes, ${BULK_DOWNLOAD_BENEFIT}, one Predicted Papers variant (Basic Predicted Papers on Go and Plus, Pro Predicted Papers on Pro, Premium Predicted Papers on Ultra), Write Papers Online, Full Featured Annotation, the MCQ Solver, Mark My Answers, the Study Assistant, progress tracking, an ad-free study experience and the Parent / Guardian Dashboard. Plus adds the Full Syllabus Video Course and Topical Past Papers. Pro adds Topical Solved Past Papers, Topical Video Solutions, Practice & Mock Papers, AI Instructor 24/7 Calling and higher AI usage limits. Ultra adds Yearly Solved Past Papers, Yearly Video Solutions, Ultra AI Reasoning and near-unlimited AI usage.`,
  },
  {
    id: "subscription",
    q: "Is this a subscription?",
    // Go's payment terms are not given in the owner's matrix (15 Dec 2026), so it is named apart.
    a: `No. ${ONE_TIME_PLAN_NAMES} are each a single one-time payment for one exam board and one level, with access until ${PLAN_ACCESS_UNTIL}. They do not renew automatically, so you are never charged again unless you choose a new plan. Go’s payment terms are not set yet.`,
  },
  {
    id: "level",
    q: "Why do I choose my exam board and level first?",
    a: "Each plan covers the board and level you choose, for example Cambridge IGCSE or AS & A Level. A plan for one level never covers another. You can change your exam board from the board button in the header, and your level from the Plans menu.",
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

import type { BoardSlug } from "./boards";
import { getQualifications } from "./curriculum";
import { PLAN_FIXTURE_VARIANTS } from "./plan-fixtures";
import { PRICING_CURRENCY, type PricingPrice } from "./pricing";

/*
 * Student Plans (owner brief, 14 Dec 2026): four level-based plans, Go, Plus, Pro and Ultra, chosen
 * in the order board → level → plan → Predicted Papers add-ons → purchase summary. This file is the
 * one place for plan names, prices, levels, predicted-paper variants and the price calculation; the
 * plans page, its summary and any future cart line read these and never hold an amount themselves.
 *
 * Only what the owner confirmed is set: the four names, Ultra at $399, Predicted Papers as an add-on
 * on Go, Plus and Pro, and Ultra including exactly one chosen variant. Everything else is null and the
 * page says it is not confirmed: the Go, Plus and Pro prices, what each plan includes, the variant
 * names and add-on prices, and whether the 30 June 2027 access end date still applies. The old Basic,
 * Pro and Premium prices and feature lists are not carried over.
 *
 * One-time payments with no automatic renewal (owner, 12 Dec 2026) still apply. UI only: nothing here
 * sells, grants or checks access.
 */

export type StudentPlanId = "go" | "plus" | "pro" | "ultra";

/** How a plan offers Predicted Papers: an optional paid add-on, or one chosen variant included. */
export type PredictedOffer = "add-on" | "includes-one";

export interface StudentPlanTier {
  readonly id: StudentPlanId;
  readonly name: string;
  /** The plan's price for the chosen level. Null: "Price not set" (not confirmed). */
  readonly price: PricingPrice;
  readonly predicted: PredictedOffer;
  /** What the plan includes. Null while the owner has not confirmed it (no old feature list is mapped). */
  readonly includes: readonly string[] | null;
}

/** The plans in order, lowest first. */
export const STUDENT_PLAN_TIERS: readonly StudentPlanTier[] = [
  { id: "go", name: "Go", price: { amount: null, currency: null }, predicted: "add-on", includes: null },
  { id: "plus", name: "Plus", price: { amount: null, currency: null }, predicted: "add-on", includes: null },
  { id: "pro", name: "Pro", price: { amount: null, currency: null }, predicted: "add-on", includes: null },
  { id: "ultra", name: "Ultra", price: { amount: 399, currency: PRICING_CURRENCY }, predicted: "includes-one", includes: null },
];

export const STUDENT_PLAN_IDS: readonly StudentPlanId[] = STUDENT_PLAN_TIERS.map((tier) => tier.id);

export function isStudentPlanId(value: unknown): value is StudentPlanId {
  return typeof value === "string" && (STUDENT_PLAN_IDS as readonly string[]).includes(value);
}

export function studentPlan(id: StudentPlanId): StudentPlanTier {
  return STUDENT_PLAN_TIERS.find((tier) => tier.id === id)!;
}

/**
 * Whether every plan's access ends on 30 June 2027, as the earlier plans did. Not confirmed for the
 * level-based plans (owner brief, 14 Dec 2026), so the page says the end date is not confirmed.
 */
export const PLAN_ACCESS_UNTIL: string | null = null;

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
 * The student's Predicted Papers choice. `included` is Ultra's one included variant (null on the
 * other plans); `added` are the paid variants, never the included one twice.
 */
export interface AddonSelection {
  readonly included: string | null;
  readonly added: readonly string[];
}

export const NO_ADDONS: AddonSelection = { included: null, added: [] };

/**
 * A valid selection for a plan: unknown and repeated variants dropped, the included variant never
 * also charged, and no included variant on a plan that only sells add-ons (it becomes a paid one).
 */
export function normalizeSelection(tier: StudentPlanTier, selection: AddonSelection, variants: readonly PredictedVariant[]): AddonSelection {
  const known = new Set(variants.map((variant) => variant.id));
  const included = tier.predicted === "includes-one" && selection.included && known.has(selection.included) ? selection.included : null;
  const moved = tier.predicted === "add-on" && selection.included ? [selection.included] : [];
  const added = [...new Set([...moved, ...selection.added])].filter((id) => known.has(id) && id !== included);
  return { included, added };
}

export interface QuoteLine {
  readonly id: string;
  readonly label: string;
  /** Null: the price is not confirmed. */
  readonly price: PricingPrice | null;
  /** Ultra's included variant: shown as "Included", never charged. */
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
 * Go, Plus and Pro cost the plan price plus every chosen variant's add-on price; Ultra costs its price
 * plus the additional variants only, its one included variant is never charged again.
 */
export function planQuote(tier: StudentPlanTier, selection: AddonSelection, variants: readonly PredictedVariant[]): PlanQuote {
  const clean = normalizeSelection(tier, selection, variants);
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const lines: QuoteLine[] = [{ id: tier.id, label: `${tier.name} plan`, price: tier.price.amount === null ? null : tier.price }];
  if (clean.included) {
    const variant = byId.get(clean.included)!;
    lines.push({ id: `included-${variant.id}`, label: `Predicted Papers: ${variant.label}`, price: null, included: true, sample: variant.sample });
  }
  for (const id of clean.added) {
    const variant = byId.get(id)!;
    lines.push({ id: `added-${variant.id}`, label: `Predicted Papers: ${variant.label}`, price: variant.price.amount === null ? null : variant.price, sample: variant.sample });
  }
  const problems: QuoteProblem[] = [];
  if (tier.predicted === "includes-one" && variants.length > 0 && !clean.included) problems.push("variant-required");
  const addons = sum(clean.added.map((id) => byId.get(id)!.price));
  if (clean.added.length && addons.problem) problems.push(addons.problem);
  if (tier.price.amount === null) problems.push("plan-price-missing");
  const addonTotal = clean.added.length ? addons.total : { amount: 0, currency: tier.price.currency ?? PRICING_CURRENCY };
  let total: PricingPrice | null = null;
  if (!problems.length) {
    const all = sum([tier.price, ...clean.added.map((id) => byId.get(id)!.price)]);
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
      return "An add-on price is not set yet, so there is no total.";
    case "mixed-currency":
      return "The sample add-on prices use a test currency, so they are not added into one total.";
    case "variant-required":
      return `Choose the Predicted Papers variant ${tier.name} includes.`;
  }
}

/* ---------- URL state (`?level=…&plan=…&variants=…`) ---------- */

/** `variants=v1,v2`: Ultra's included variant first, as `+v1`; then the paid ones. */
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

/* ---------- Questions (only the owner's confirmed answers) ---------- */

export interface PlanFaq {
  readonly id: string;
  readonly q: string;
  readonly a: string;
  readonly link?: { readonly href: string; readonly label: string };
}

const NAMES = STUDENT_PLAN_TIERS.map((tier) => tier.name);

export const PLAN_FAQS: readonly PlanFaq[] = [
  {
    id: "student-plan",
    q: "What is a Student Plan?",
    a: `A Student Plan gives you PapaCambridge study resources for one level of your exam board, for one payment. There are four: ${NAMES.slice(0, -1).join(", ")} and ${NAMES.at(-1)}.`,
  },
  {
    id: "level",
    q: "Why do I choose my level first?",
    a: "Each plan covers the level you choose (for Cambridge: O Level, IGCSE, AS Level, A Level, or both AS & A Level). Plans for one level never cover another.",
  },
  {
    id: "predicted",
    q: "How do Predicted Papers work with a plan?",
    a: "Ultra includes Predicted Papers in one variant you choose. With Go, Plus and Pro, Predicted Papers are an optional add-on. With any plan you can add more variants, each priced on its own.",
  },
  {
    id: "prices",
    q: "How much do the plans cost?",
    a: "Ultra is $399. The Go, Plus and Pro prices, and the Predicted Papers add-on prices, will be shown here once they are set.",
  },
  {
    id: "subscription",
    q: "Is this a subscription?",
    a: "No. Each Student Plan is a single one-time payment and does not renew automatically.",
  },
  {
    id: "separately",
    q: "Can I buy a single resource without a plan?",
    a: "Yes. Products such as solved past papers and predicted papers can be bought one at a time, with or without a plan.",
    link: { href: "/products", label: "Browse products" },
  },
  {
    id: "buy",
    q: "Can I buy a Student Plan today?",
    a: "Not yet. Student Plans can’t be bought online yet.",
  },
];

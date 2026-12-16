/*
 * Shared Student Plan wording and price formatting. The plans themselves (Go, Plus, Pro and Ultra,
 * level-based since the owner brief of 14 Dec 2026), their prices, levels, Predicted Papers variants
 * and the price calculation live in `student-plans.ts`; nothing here holds a plan or an amount.
 *
 * The earlier Basic, Pro and Premium plans, their prices and their feature list are retired (owner
 * brief, 14 Dec 2026: "do not reuse the old prices" and "do not map the old feature matrix"). Which
 * plan includes which feature is not confirmed, so feature labels say "Student Plan" and never name
 * a plan.
 *
 * UI only. Nothing here sells, grants, checks or blocks anything: the learner portal's access rules
 * stay in `learner-access.ts`. Plans are one-time passes (owner, 12 Dec 2026): the page never shows a
 * billing period or renewal, and mentions a subscription only to say a plan is not one.
 */

export const PRICING_PATH = "/pricing";

/**
 * What the site calls the access a student buys (owner, 12 Dec 2026: "Student Plans" replace "Pro" in
 * the header). "Pro" now means the Pro plan only.
 */
export const STUDENT_PLAN = "Student Plan";
export const STUDENT_PLANS = "Student Plans";

/** ISO 4217: plan prices are in US dollars (owner, 12 Dec 2026). */
export const PRICING_CURRENCY = "USD";

/** Every plan is a one-time pass with no automatic renewal (owner, 12 Dec 2026). */
export const PRICING_PAYMENT = "Paid per session · no automatic renewal";

/**
 * Student-facing availability, said once under the plans (owner, 12 Dec 2026 brief: don't hide that
 * plans can't be bought yet, and don't show a working-looking checkout).
 */
export const PRICING_AVAILABILITY = `${STUDENT_PLANS} can’t be bought online yet.`;

/**
 * Features a Student Plan may include, as the site names them. Which plan includes each one is not
 * confirmed for Go, Plus, Pro and Ultra, so none is mapped to a plan.
 */
export type PricingFeatureId =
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

export interface PlanRef {
  readonly id: string;
  readonly name: string;
}

/**
 * The one place for which plans include each feature, lowest plan first. Empty until the owner
 * confirms Go, Plus, Pro and Ultra inclusions (owner brief, 14 Dec 2026: the old Basic, Pro and
 * Premium matrix is not mapped), so every lock says "Student Plan" and names no plan.
 */
const PLAN_INCLUSIONS: Partial<Record<PricingFeatureId, readonly PlanRef[]>> = {};

/** The plans that include a feature, lowest first; empty while not confirmed. */
export function tiersIncluding(id: PricingFeatureId): readonly PlanRef[] {
  return PLAN_INCLUSIONS[id] ?? [];
}

/** Which plans include a feature, in words: their names once confirmed, else "Student Plan". */
export function plansLabel(id: PricingFeatureId): string {
  const plans = tiersIncluding(id);
  return plans.length ? `${listNames(plans.map((plan) => plan.name))} ${plans.length === 1 ? "plan" : "plans"}` : STUDENT_PLAN;
}

/** The same as a sentence, without naming a plan that may not include it. */
export function includedInText(id: PricingFeatureId): string {
  const plans = tiersIncluding(id);
  return plans.length ? `Included in the ${plansLabel(id)}` : `With a ${STUDENT_PLAN} · which plans include it is not confirmed yet`;
}

/** The plans page, at its plans (`#plans`), keeping a plan choice when one is given. */
export function planHref(id?: string | null): string {
  return id ? `${PRICING_PATH}?plan=${encodeURIComponent(id)}#plans` : `${PRICING_PATH}#plans`;
}

/** Where "compare the plans" goes: the plans themselves (there is no comparison table until inclusions are confirmed). */
export const PLANS_COMPARE_HREF = `${PRICING_PATH}#plans`;

export interface PricingPrice {
  /** Null while a price is not set: the page then says "Price not set". */
  readonly amount: number | null;
  /** ISO 4217 code: "USD" (the commerce currency since Batch 5, 15 Dec 2026). */
  readonly currency: string | null;
}

function money(amount: number, currency: string, digits: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

/** A plan's headline price: "$149", or "$12.50" with cents only when it has them. */
export function priceLabel(price: PricingPrice): string {
  if (price.amount === null || price.currency === null) return "Price not set";
  return money(price.amount, price.currency, Number.isInteger(price.amount) ? 0 : 2);
}

/**
 * A line amount or total in a plan's payment summary, always with cents: "$149.00", "$20.00",
 * "$169.00", like every cart, checkout and receipt amount (UI_GUIDELINES, Batch 5).
 */
export function priceAmountLabel(price: PricingPrice): string {
  if (price.amount === null || price.currency === null) return "Price not set";
  return money(price.amount, price.currency, 2);
}

/** "Go, Plus, Pro and Ultra", or any list of names joined the same way. */
export function listNames(parts: readonly string[]): string {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? "");
}

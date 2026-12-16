import { getBoardBySlug, isBoardSlug, type BoardSlug } from "@/data/boards";
import {
  isPaidPlan,
  PLAN_PAYMENT_TERMS,
  planLevel,
  planQuote,
  productsFromParam,
  productsToParam,
  quoteHasSamplePrices,
  quoteProblemText,
  selectionFromParam,
  selectionToParam,
  STUDENT_PLAN_TIERS,
  subjectFromParam,
  type AddonSelection,
  type PlanLevel,
  type PlanAddonOffer,
  type StudentPlanTier,
} from "@/data/student-plans";
import { demoReference } from "./demo-reference";

/*
 * The Student Plan demo checkout (Phase 1A.QA Batch 5, 15 Dec 2026). FIXTURE ENVIRONMENT ONLY: the
 * plans page links here, and `/checkout/plan` renders, only with PC_FIXTURES=1; an ordinary build
 * keeps "can't be bought online yet". It is a separate, typed snapshot, never a cart line and never
 * the retired Pro exam-session pass: a demo plan order grants no plan, adds nothing to My Library or
 * the order history, and is never charged.
 *
 * The amounts come from `planQuote` (the plans page's one price calculation), turned into US cents
 * once, here. The plan prices are confirmed; add-on prices (Predicted Papers variants and shop
 * products, owner brief 16 Dec 2026) are samples (fixtures), so a total that includes one is a demo total.
 */

export interface DemoPlanLine {
  readonly id: string;
  readonly kind: "plan" | "included-variant" | "included-product" | "variant" | "product" | "discount";
  readonly label: string;
  /** A product's chosen options, or the included variant's level. */
  readonly detail?: string;
  /** US cents; null for the variant the plan includes (never charged); below zero only for a discount. */
  readonly amount: number | null;
  readonly included: boolean;
  /** A synthetic sample price (fixture environment only). */
  readonly sample: boolean;
}

export interface DemoPlanSnapshot {
  readonly planId: string;
  readonly planName: string;
  readonly board: string;
  readonly boardCode: string;
  readonly level: string;
  readonly levelName: string;
  /** The subject the plan covers ("Mathematics (Syllabus D) 4024"): plans are sold one subject at a time. */
  readonly subjectName?: string;
  /** "per-session" for every plan (owner, 16 Dec 2026). */
  readonly billing: StudentPlanTier["billing"];
  readonly lines: readonly DemoPlanLine[];
  /** US cents. */
  readonly total: number;
  /** True when the total includes a sample add-on price: it is then a demo total. */
  readonly sampleTotal: boolean;
}

export type PlanCheckoutResult =
  | { readonly ok: true; readonly snapshot: DemoPlanSnapshot; readonly selection: AddonSelection }
  | { readonly ok: false; readonly reason: string };

const cents = (amount: number) => Math.round(amount * 100);

type Params = { get(name: string): string | null };

/** The Student Plan demo checkout's path (fixture environment only). */
export const PLAN_CHECKOUT_PATH = "/checkout/plan";

/**
 * Back from the plan checkout to the plans page's review with the same choice, read from the
 * checkout's own URL: only the four known keys are carried, so nothing else rides along.
 */
export function planReviewFromSearch(search: Params): string {
  const params = new URLSearchParams();
  for (const key of ["board", "level", "plan", "subject", "variants", "includes", "products"]) {
    const value = search.get(key);
    // Variants, included and added products are lists of shop line ids (up to 20 or 30 of them, each up
    // to 281 characters); the subject is a curriculum slug; the rest are short keys.
    const max = key === "products" || key === "variants" || key === "includes" ? 9000 : key === "subject" ? 80 : 40;
    if (value && value.length <= max) params.set(key, value);
  }
  params.set("step", "review");
  return `/pricing?${params.toString()}`;
}

/** The demo checkout for a plan choice: `/checkout/plan?board=&level=&plan=&variants=&products=`. */
/** A selection's own URL parameters: the subject, then variants, included products and added products. */
function setSelection(params: URLSearchParams, selection: AddonSelection) {
  if (selection.subject) params.set("subject", selection.subject);
  const variants = selectionToParam(selection);
  if (variants) params.set("variants", variants);
  const includes = productsToParam(selection.includes);
  if (includes) params.set("includes", includes);
  const products = productsToParam(selection.products);
  if (products) params.set("products", products);
}

export function planCheckoutHref(choice: { board: string; level: string; plan: string; selection: AddonSelection }): string {
  const params = new URLSearchParams({ board: choice.board, level: choice.level, plan: choice.plan });
  setSelection(params, choice.selection);
  return `${PLAN_CHECKOUT_PATH}?${params.toString()}`;
}

/** Back to the plans page's review step with the same choice. */
export function planReviewHref(snapshot: Pick<DemoPlanSnapshot, "board" | "level" | "planId">, selection: AddonSelection): string {
  const params = new URLSearchParams({ board: snapshot.board, level: snapshot.level, plan: snapshot.planId, step: "review" });
  setSelection(params, selection);
  return `/pricing?${params.toString()}`;
}

/**
 * Reads a plan choice from the URL and prices it with `planQuote`. Anything unknown, a plan without a
 * confirmed price, or a choice the plans page would not allow (no included variant chosen) is refused
 * with a reason: the page then sends the student back to the plans, never guessing a choice.
 */
/**
 * Prices a selection's shop lines for a board and level (`planAddonOffer` in lib/plan-addons.ts, passed
 * in by the checkout page so the shop's catalogue stays out of the client code that shares this module).
 * Without one, any product or variant in the URL refuses the order.
 */
export type PlanProductResolver = (board: BoardSlug, level: PlanLevel, tier: StudentPlanTier, selection: AddonSelection) => PlanAddonOffer;

export function planCheckoutFromParams(params: Params, resolveOffer: PlanProductResolver = () => ({})): PlanCheckoutResult {
  const boardSlug = params.get("board");
  if (!isBoardSlug(boardSlug)) return { ok: false, reason: "Choose your exam board and plan first." };
  const board = getBoardBySlug(boardSlug);
  const level = planLevel(boardSlug, params.get("level"));
  if (!level) return { ok: false, reason: "Choose your level and plan first." };
  const tier = STUDENT_PLAN_TIERS.find((entry) => entry.id === params.get("plan"));
  if (!tier || !isPaidPlan(tier)) return { ok: false, reason: "Choose a plan first." };
  const productIds = productsFromParam(params.get("products"));
  const includeIds = productsFromParam(params.get("includes"));
  const subject = subjectFromParam(params.get("subject"));
  const chosen: AddonSelection = { ...selectionFromParam(params.get("variants")), subject, includes: includeIds, products: productIds };
  const variantIds = [...(chosen.included ? [chosen.included] : []), ...chosen.added];
  const offer = resolveOffer(boardSlug, level, tier, chosen);
  const known = new Set((offer.lines ?? []).map((line) => line.id));
  // A product or variant the plans page wouldn't price (another level's, unknown or unpriced) refuses the order, never dropped silently.
  if (productIds.some((id) => !known.has(id))) return { ok: false, reason: "One of the products isn’t offered with this plan. Review your add-ons." };
  if (includeIds.some((id) => !known.has(id))) return { ok: false, reason: "One of the included products isn’t offered with this plan. Review your add-ons." };
  if (variantIds.some((id) => !known.has(id))) return { ok: false, reason: "One of the Predicted Papers variants isn’t offered with this plan. Review your add-ons." };
  const quote = planQuote(tier, chosen, { ...offer, packs: [] });
  // The plan's subject first: without it nothing included can be set up.
  if (!quote.selection.subject) return { ok: false, reason: quoteProblemText("subject-required", tier) };
  // An included product or variant for another subject, or with options the plan doesn't give, is refused, never swapped.
  if (quote.notIncluded.length) return { ok: false, reason: "One of the included products isn’t part of this plan for your subject. Review your add-ons." };
  // Nothing asked for is dropped: a product the plan already gives is refused. (A product with one option only
  // is counted as set up on its own, so the plan may hold more included products than the URL names.)
  const kept = new Set([...(quote.selection.products ?? []), ...(quote.selection.includes ?? [])]);
  if (quote.alreadyIncluded.length || [...productIds, ...includeIds].some((id) => !kept.has(id))) {
    return { ok: false, reason: "One of the products is already part of this plan. Review your add-ons." };
  }
  if ((quote.selection.included ? 1 : 0) + quote.selection.added.length !== variantIds.length) {
    return { ok: false, reason: "One of the Predicted Papers variants is already part of this plan. Review your add-ons." };
  }
  // A paid add-on waits until the plan is set up (owner, 16 Dec 2026); none may reach an order before then.
  if (quote.held.length) return { ok: false, reason: quoteProblemText("configuration-required", tier) };
  if (quote.problems.length || !quote.total || quote.total.amount === null) {
    return { ok: false, reason: quote.problems.length ? quoteProblemText(quote.problems[0]!, tier) : "This plan has no total yet." };
  }
  // Predicted Papers, included and added shop products and any approved discount: the AI Pro pass and AI credits are not sold with a plan.
  const kinds: readonly string[] = ["plan", "included-variant", "included-product", "variant", "product", "discount"];
  // The plan's subject by name, from its own products (every subject a plan can cover has some).
  const subjectName = (offer.lines ?? []).find((line) => line.subjectId === quote.selection.subject)?.subject;
  const lines: DemoPlanLine[] = quote.lines
    .filter((line) => kinds.includes(line.kind))
    .map((line) => ({
      id: line.id,
      kind: line.kind as DemoPlanLine["kind"],
      label: line.kind === "plan" ? `${tier.name} plan${subjectName ? ` · ${subjectName}` : ""}` : line.label,
      ...(line.detail ? { detail: line.detail } : {}),
      amount: line.included || !line.price || line.price.amount === null ? null : cents(line.price.amount),
      included: Boolean(line.included),
      sample: line.kind !== "plan" && Boolean(line.sample),
    }));
  return {
    ok: true,
    selection: quote.selection,
    snapshot: {
      planId: tier.id,
      planName: tier.name,
      board: board.slug,
      boardCode: board.code,
      level: level.id,
      levelName: level.name,
      ...(subjectName ? { subjectName } : {}),
      billing: tier.billing,
      lines,
      total: cents(quote.total.amount),
      sampleTotal: quoteHasSamplePrices(quote),
    },
  };
}

/** How the plan is paid and for how long, in words: per session for every plan (owner, 16 Dec 2026). */
export function planTermsText(snapshot: Pick<DemoPlanSnapshot, "billing" | "planName">): string {
  return snapshot.billing === "per-session" ? PLAN_PAYMENT_TERMS : `${snapshot.planName}’s payment terms and access period are not set yet`;
}

/** A stable demo reference for the same plan choice. */
export function planDemoReference(snapshot: DemoPlanSnapshot): string {
  return demoReference(`plan:${snapshot.planId}:${snapshot.board}:${snapshot.level}:${snapshot.lines.map((line) => line.id).join(",")}`);
}

/** Validates a stored snapshot (tab storage is untrusted): null when anything is off. */
export function parsePlanSnapshot(value: unknown): DemoPlanSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const str = (key: string, max = 80) => typeof v[key] === "string" && (v[key] as string).length <= max;
  const isLine = (line: unknown) => {
    if (!line || typeof line !== "object") return false;
    const l = line as Record<string, unknown>;
    return (
      typeof l.id === "string" &&
      l.id.length <= 300 &&
      (l.kind === "plan" || l.kind === "included-variant" || l.kind === "included-product" || l.kind === "variant" || l.kind === "product" || l.kind === "discount") &&
      typeof l.label === "string" &&
      l.label.length <= 160 &&
      (l.detail === undefined || (typeof l.detail === "string" && l.detail.length <= 300)) &&
      (l.amount === null || (Number.isInteger(l.amount) && ((l.amount as number) >= 0 || l.kind === "discount"))) &&
      typeof l.included === "boolean" &&
      typeof l.sample === "boolean"
    );
  };
  if (
    !["planId", "planName", "board", "boardCode", "level", "levelName"].every((key) => str(key)) ||
    !(v.subjectName === undefined || str("subjectName", 120)) ||
    v.billing !== "per-session" ||
    !Array.isArray(v.lines) ||
    v.lines.length === 0 ||
    v.lines.length > 50 ||
    !v.lines.every(isLine) ||
    !Number.isInteger(v.total) ||
    (v.total as number) < 0 ||
    typeof v.sampleTotal !== "boolean"
  ) {
    return null;
  }
  return value as DemoPlanSnapshot;
}

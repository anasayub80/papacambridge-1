import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import {
  isPaidPlan,
  PLAN_ACCESS_UNTIL,
  planLevel,
  planQuote,
  predictedVariants,
  quoteHasSamplePrices,
  quoteProblemText,
  selectionFromParam,
  selectionToParam,
  STUDENT_PLAN_TIERS,
  type AddonSelection,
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
 * once, here. The plan prices are confirmed; Predicted Papers add-on prices are samples (fixtures),
 * so a total that includes one is a demo total.
 */

export interface DemoPlanLine {
  readonly id: string;
  readonly kind: "plan" | "included-variant" | "variant";
  readonly label: string;
  /** US cents; null for the variant Pro and Ultra include (never charged). */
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
  /** "one-time" for Plus, Pro and Ultra; null for Go, whose payment terms are not set. */
  readonly billing: "one-time" | null;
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
  for (const key of ["board", "level", "plan", "variants"]) {
    const value = search.get(key);
    if (value && value.length <= 40) params.set(key, value);
  }
  params.set("step", "review");
  return `/pricing?${params.toString()}`;
}

/** The demo checkout for a plan choice: `/checkout/plan?board=&level=&plan=&variants=`. */
export function planCheckoutHref(choice: { board: string; level: string; plan: string; selection: AddonSelection }): string {
  const params = new URLSearchParams({ board: choice.board, level: choice.level, plan: choice.plan });
  const variants = selectionToParam(choice.selection);
  if (variants) params.set("variants", variants);
  return `${PLAN_CHECKOUT_PATH}?${params.toString()}`;
}

/** Back to the plans page's review step with the same choice. */
export function planReviewHref(snapshot: Pick<DemoPlanSnapshot, "board" | "level" | "planId">, selection: AddonSelection): string {
  const params = new URLSearchParams({ board: snapshot.board, level: snapshot.level, plan: snapshot.planId, step: "review" });
  const variants = selectionToParam(selection);
  if (variants) params.set("variants", variants);
  return `/pricing?${params.toString()}`;
}

/**
 * Reads a plan choice from the URL and prices it with `planQuote`. Anything unknown, a plan without a
 * confirmed price, or a choice the plans page would not allow (no included variant chosen) is refused
 * with a reason: the page then sends the student back to the plans, never guessing a choice.
 */
export function planCheckoutFromParams(params: Params): PlanCheckoutResult {
  const boardSlug = params.get("board");
  if (!isBoardSlug(boardSlug)) return { ok: false, reason: "Choose your exam board and plan first." };
  const board = getBoardBySlug(boardSlug);
  const level = planLevel(boardSlug, params.get("level"));
  if (!level) return { ok: false, reason: "Choose your level and plan first." };
  const tier = STUDENT_PLAN_TIERS.find((entry) => entry.id === params.get("plan"));
  if (!tier || !isPaidPlan(tier)) return { ok: false, reason: "Choose a plan first." };
  const variants = predictedVariants(boardSlug, level.id);
  const quote = planQuote(tier, selectionFromParam(params.get("variants")), variants);
  if (quote.problems.length || !quote.total || quote.total.amount === null) {
    return { ok: false, reason: quote.problems.length ? quoteProblemText(quote.problems[0]!, tier) : "This plan has no total yet." };
  }
  // Only Predicted Papers lines exist here: the AI Pro pass and AI credits are not sold with a plan.
  const lines: DemoPlanLine[] = quote.lines
    .filter((line) => line.kind === "plan" || line.kind === "included-variant" || line.kind === "variant")
    .map((line) => ({
      id: line.id,
      kind: line.kind as DemoPlanLine["kind"],
      label: line.kind === "plan" ? `${tier.name} plan` : line.label,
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
      billing: tier.billing,
      lines,
      total: cents(quote.total.amount),
      sampleTotal: quoteHasSamplePrices(quote),
    },
  };
}

/** What the plan gives and for how long, in words: never "one-time" for Go, whose terms are not set. */
export function planTermsText(snapshot: Pick<DemoPlanSnapshot, "billing" | "planName">): string {
  return snapshot.billing === "one-time"
    ? `One-time payment, access until ${PLAN_ACCESS_UNTIL}, no automatic renewal`
    : `${snapshot.planName}’s payment terms and access period are not set yet`;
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
      l.id.length <= 80 &&
      (l.kind === "plan" || l.kind === "included-variant" || l.kind === "variant") &&
      typeof l.label === "string" &&
      l.label.length <= 120 &&
      (l.amount === null || (Number.isInteger(l.amount) && (l.amount as number) >= 0)) &&
      typeof l.included === "boolean" &&
      typeof l.sample === "boolean"
    );
  };
  if (
    !["planId", "planName", "board", "boardCode", "level", "levelName"].every((key) => str(key)) ||
    !(v.billing === "one-time" || v.billing === null) ||
    !Array.isArray(v.lines) ||
    v.lines.length === 0 ||
    v.lines.length > 10 ||
    !v.lines.every(isLine) ||
    !Number.isInteger(v.total) ||
    (v.total as number) < 0 ||
    typeof v.sampleTotal !== "boolean"
  ) {
    return null;
  }
  return value as DemoPlanSnapshot;
}

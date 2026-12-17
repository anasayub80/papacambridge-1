import { getBoardBySlug, isBoardSlug, type BoardSlug } from "@/data/boards";
import {
  isPaidPlan,
  isStudentPlanId,
  planOf,
  PLAN_MAX_SUBJECTS,
  PLAN_PAYMENT_TERMS,
  planLevel,
  planQuote,
  productsToParam,
  purchaseHasSamplePrices,
  purchaseQuote,
  quoteProblemText,
  selectionToParam,
  STUDENT_PLAN_TIERS,
  studentPlan,
  subjectParamKey,
  subjectSelectionsFromParams,
  type AddonSelection,
  type PlanLevel,
  type PlanAddonOffer,
  type PlanQuote,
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
 * once, here. One order may hold the plan for several subjects (owner brief "Multi-Subject Student Plans",
 * 16 Dec 2026): each subject priced on its own, then added up by `purchaseQuote`, in one total. The plan prices are confirmed; add-on prices (Predicted Papers variants and shop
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
  /** In an order for several subjects, the subject this line belongs to ("Accounting 7707"). */
  readonly subject?: string;
}

export interface DemoPlanSnapshot {
  readonly planId: string;
  readonly planName: string;
  readonly board: string;
  readonly boardCode: string;
  readonly level: string;
  readonly levelName: string;
  /** The subject the plan covers ("Mathematics (Syllabus D) 4024"), in an order for one subject. */
  readonly subjectName?: string;
  /** In an order for several subjects, each one's name in order (two or more); each line names its own. */
  readonly subjects?: readonly string[];
  /**
   * In an order for several subjects whose plans differ (owner brief "Simplify the Subject Selection Page",
   * 17 Dec 2026), each one's plan id, in the order of `subjects`; `planName` is then "Student Plans".
   */
  readonly subjectPlans?: readonly string[];
  /** "one-time" for every plan (owner, 16 Dec 2026). */
  readonly billing: StudentPlanTier["billing"];
  readonly lines: readonly DemoPlanLine[];
  /** US cents. */
  readonly total: number;
  /** True when the total includes a sample add-on price: it is then a demo total. */
  readonly sampleTotal: boolean;
}

export type PlanCheckoutResult =
  | {
      readonly ok: true;
      readonly snapshot: DemoPlanSnapshot;
      /** The first subject's choice. */
      readonly selection: AddonSelection;
      /** Any further subjects' choices, in order (owner brief "Multi-Subject Student Plans", 16 Dec 2026). */
      readonly more: readonly AddonSelection[];
    }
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
  // Variants, included and added products are lists of shop line ids (up to 20 or 30 of them, each up
  // to 281 characters); a subject is a curriculum slug; the rest are short keys. Every subject's own keys.
  const keys: [string, number][] = [
    ["board", 40],
    ["level", 40],
    ["plan", 40],
  ];
  for (let index = 0; index < PLAN_MAX_SUBJECTS; index++) {
    keys.push([subjectParamKey("subject", index), 80], [subjectParamKey("tier", index), 40]);
    for (const key of ["variants", "includes", "products"] as const) keys.push([subjectParamKey(key, index), 9000]);
  }
  for (const [key, max] of keys) {
    const value = search.get(key);
    if (value && value.length <= max) params.set(key, value);
  }
  params.set("step", "review");
  return `/pricing?${params.toString()}`;
}

/** Each subject's own URL parameters: its subject and own plan, then variants, included products and added products (`subject2`, … after the first). */
function setSelections(params: URLSearchParams, selections: readonly AddonSelection[]) {
  selections.slice(0, PLAN_MAX_SUBJECTS).forEach((selection, index) => {
    if (selection.subject) params.set(subjectParamKey("subject", index), selection.subject);
    if (selection.plan && selection.plan !== params.get("plan")) params.set(subjectParamKey("tier", index), selection.plan);
    const variants = selectionToParam(selection);
    if (variants) params.set(subjectParamKey("variants", index), variants);
    const includes = productsToParam(selection.includes);
    if (includes) params.set(subjectParamKey("includes", index), includes);
    const products = productsToParam(selection.products);
    if (products) params.set(subjectParamKey("products", index), products);
  });
}

/** A plan choice: the first subject's selection, then any further subjects' (`more`). */
export interface PlanChoice {
  readonly board: string;
  readonly level: string;
  readonly plan: string;
  readonly selection: AddonSelection;
  readonly more?: readonly AddonSelection[];
}

/** The demo checkout for a plan choice: `/checkout/plan?board=&level=&plan=&subject=&variants=&includes=&products=` (and `subject2=`, …). */
export function planCheckoutHref(choice: PlanChoice): string {
  const params = new URLSearchParams({ board: choice.board, level: choice.level, plan: choice.plan });
  setSelections(params, [choice.selection, ...(choice.more ?? [])]);
  return `${PLAN_CHECKOUT_PATH}?${params.toString()}`;
}

/** Back to the plans page's review step with the same choice. */
export function planReviewHref(snapshot: Pick<DemoPlanSnapshot, "board" | "level" | "planId">, selection: AddonSelection, more: readonly AddonSelection[] = []): string {
  const params = new URLSearchParams({ board: snapshot.board, level: snapshot.level, plan: snapshot.planId, step: "review" });
  setSelections(params, [selection, ...more]);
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

export interface PlanCheckoutOptions {
  /**
   * Several subjects in one order (the plans page's own checkout, owner brief "Multi-Subject Student Plans",
   * 16 Dec 2026). Without it a second subject is refused: the Parent / Guardian checkout buys one at a time.
   */
  readonly multiSubject?: boolean;
}

type SubjectPricing = { readonly ok: true; readonly quote: PlanQuote; readonly offer: PlanAddonOffer } | { readonly ok: false; readonly reason: string };

/** One subject's choice, priced and checked as the plans page would allow it, or refused with a reason. */
function priceSubject(boardSlug: BoardSlug, level: PlanLevel, tier: StudentPlanTier, chosen: AddonSelection, resolveOffer: PlanProductResolver): SubjectPricing {
  const productIds = chosen.products ?? [];
  const includeIds = chosen.includes ?? [];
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
  return { ok: true, quote, offer };
}

/**
 * Reads a plan choice from the URL and prices it with `planQuote`, one subject at a time, then adds the
 * subjects up with `purchaseQuote`. Anything unknown, a plan without a confirmed price, a subject twice or
 * without a subject, or a choice the plans page would not allow (no included variant chosen) is refused
 * with a reason: the page then sends the student back to the plans, never guessing a choice.
 */
export function planCheckoutFromParams(params: Params, resolveOffer: PlanProductResolver = () => ({}), options: PlanCheckoutOptions = {}): PlanCheckoutResult {
  const boardSlug = params.get("board");
  if (!isBoardSlug(boardSlug)) return { ok: false, reason: "Choose your exam board and plan first." };
  const board = getBoardBySlug(boardSlug);
  const level = planLevel(boardSlug, params.get("level"));
  if (!level) return { ok: false, reason: "Choose your level and plan first." };
  const tier = STUDENT_PLAN_TIERS.find((entry) => entry.id === params.get("plan"));
  if (!tier || !isPaidPlan(tier)) return { ok: false, reason: "Choose a plan first." };
  const { selections, ignored } = subjectSelectionsFromParams(params);
  // A subject twice, one without a subject or past the limit: refused, never dropped without a word.
  if (ignored) return { ok: false, reason: "One of your subjects is listed twice or has no subject. Review your subjects." };
  if (selections.length > 1 && !options.multiSubject) return { ok: false, reason: "This checkout takes one subject at a time." };
  // A subject's own plan only on the plans page's own checkout; the Parent / Guardian checkout buys the plan in `plan`.
  if (!options.multiSubject && selections.some((chosen) => chosen.plan && chosen.plan !== tier.id)) return { ok: false, reason: "Choose a plan first." };
  const priced: { quote: PlanQuote; offer: PlanAddonOffer }[] = [];
  for (const chosen of selections) {
    const own = planOf(chosen, tier);
    if (!isPaidPlan(own)) return { ok: false, reason: "Choose a plan first." };
    const one = priceSubject(boardSlug, level, own, chosen, resolveOffer);
    if (!one.ok) return one;
    priced.push(one);
  }
  const subjectOf = new Map(priced.flatMap(({ offer }) => (offer.lines ?? []).map((line) => [line.id, line.subjectId] as const)));
  const purchase = purchaseQuote(
    tier,
    priced.map(({ quote }) => quote),
    (id) => subjectOf.get(id) ?? null,
  );
  // A product for one subject listed under another of this order may already be in that subject's plan: refused.
  if (purchase.misplaced.length) return { ok: false, reason: quoteProblemText("other-subject", tier) };
  // One plan for every subject, or each subject's own: then the order is for "Student Plans" and names each one's.
  const plans = priced.map(({ quote }) => quote.tier);
  const mixed = plans.some((plan) => plan.id !== plans[0]!.id);
  if (!purchase.total || purchase.total.amount === null) return { ok: false, reason: "This plan has no total yet." };
  // Predicted Papers, included and added shop products and any approved discount: the AI Pro pass and AI credits are not sold with a plan.
  const kinds: readonly string[] = ["plan", "included-variant", "included-product", "variant", "product", "discount"];
  const many = priced.length > 1;
  // Each subject by name, from the offer's own list, else its products (every subject a plan can cover has some).
  const nameOf = ({ quote, offer }: (typeof priced)[number]) => {
    const subject = quote.selection.subject!;
    return offer.subjectLabels?.[subject] ?? (offer.lines ?? []).find((line) => line.subjectId === subject)?.subject;
  };
  const names = priced.map(nameOf);
  const lines: DemoPlanLine[] = priced.flatMap(({ quote }, index) => {
    const subjectName = names[index];
    return quote.lines
      .filter((line) => kinds.includes(line.kind))
      .map((line) => ({
        // One plan line per subject, each with its own id.
        id: many && line.kind === "plan" ? `${line.id}~${quote.selection.subject}` : line.id,
        kind: line.kind as DemoPlanLine["kind"],
        label: line.kind === "plan" ? `${quote.tier.name} plan${subjectName ? ` · ${subjectName}` : ""}` : line.label,
        ...(line.detail ? { detail: line.detail } : {}),
        amount: line.included || !line.price || line.price.amount === null ? null : cents(line.price.amount),
        included: Boolean(line.included),
        sample: line.kind !== "plan" && Boolean(line.sample),
        ...(many && subjectName ? { subject: subjectName } : {}),
      }));
  });
  const [first, ...rest] = priced;
  return {
    ok: true,
    // Each subject's own plan where it isn't the first subject's (`plan` above), so a link back opens the same choice.
    selection: withOwnPlan(first!.quote, plans[0]!),
    more: rest.map(({ quote }) => withOwnPlan(quote, plans[0]!)),
    snapshot: {
      planId: plans[0]!.id,
      planName: mixed ? MIXED_PLANS_NAME : plans[0]!.name,
      board: board.slug,
      boardCode: board.code,
      level: level.id,
      levelName: level.name,
      ...(many ? { subjects: names.map((name, index) => name ?? `Subject ${index + 1}`) } : names[0] ? { subjectName: names[0] } : {}),
      ...(mixed ? { subjectPlans: plans.map((plan) => plan.id) } : {}),
      billing: tier.billing,
      lines,
      total: cents(purchase.total.amount),
      sampleTotal: purchaseHasSamplePrices(purchase),
    },
  };
}

/** How the plan is paid and for how long, in words: one-time for every plan (owner, 16 Dec 2026). */
export function planTermsText(snapshot: Pick<DemoPlanSnapshot, "billing" | "planName">): string {
  return snapshot.billing === "one-time" ? PLAN_PAYMENT_TERMS : `${snapshot.planName}’s payment terms and access period are not set yet`;
}

/** The name of an order whose subjects are on different plans. */
export const MIXED_PLANS_NAME = "Student Plans";

/** A subject's selection with its own plan named, where it isn't the order's first plan. */
function withOwnPlan(quote: PlanQuote, first: StudentPlanTier): AddonSelection {
  return { ...quote.selection, plan: quote.tier.id === first.id ? null : quote.tier.id };
}

/** Each subject's plan name in an order whose plans differ, else null. */
export function subjectPlanNames(snapshot: Pick<DemoPlanSnapshot, "subjectPlans">): readonly string[] | null {
  return snapshot.subjectPlans ? snapshot.subjectPlans.map((id) => (isStudentPlanId(id) ? studentPlan(id).name : id)) : null;
}

/**
 * The order in a few words: "Plus plan for CAIE IGCSE", or for several subjects "Plus plan for 3 subjects,
 * CAIE IGCSE: Accounting 0452, Biology 0610, Mathematics 0580", and with different plans "Student Plans for
 * 2 subjects, CAIE A Level: Accounting 9706 (Plus), Business 9609 (Pro)".
 */
export function planOrderTitle(snapshot: Pick<DemoPlanSnapshot, "planName" | "boardCode" | "levelName" | "subjects" | "subjectPlans">): string {
  const where = `${snapshot.boardCode} ${snapshot.levelName}`;
  if (!snapshot.subjects) return `${snapshot.planName} plan for ${where}`;
  const plans = subjectPlanNames(snapshot);
  const list = snapshot.subjects.map((name, index) => (plans?.[index] ? `${name} (${plans[index]})` : name)).join(", ");
  return plans ? `${snapshot.planName} for ${snapshot.subjects.length} subjects, ${where}: ${list}` : `${snapshot.planName} plan for ${snapshot.subjects.length} subjects, ${where}: ${list}`;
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
      typeof l.sample === "boolean" &&
      (l.subject === undefined || (typeof l.subject === "string" && l.subject.length <= 120))
    );
  };
  if (
    !["planId", "planName", "board", "boardCode", "level", "levelName"].every((key) => str(key)) ||
    !(v.subjectName === undefined || str("subjectName", 120)) ||
    !(
      v.subjects === undefined ||
      (Array.isArray(v.subjects) &&
        v.subjects.length >= 2 &&
        v.subjects.length <= PLAN_MAX_SUBJECTS &&
        v.subjects.every((name) => typeof name === "string" && name.length <= 120))
    ) ||
    !(
      v.subjectPlans === undefined ||
      (Array.isArray(v.subjectPlans) &&
        Array.isArray(v.subjects) &&
        v.subjectPlans.length === v.subjects.length &&
        v.subjectPlans.every((id) => isStudentPlanId(id)))
    ) ||
    v.billing !== "one-time" ||
    !Array.isArray(v.lines) ||
    v.lines.length === 0 ||
    // Up to 30 products, 20 variants and the plan's set-ups for each subject.
    v.lines.length > 60 * PLAN_MAX_SUBJECTS ||
    !v.lines.every(isLine) ||
    !Number.isInteger(v.total) ||
    (v.total as number) < 0 ||
    typeof v.sampleTotal !== "boolean"
  ) {
    return null;
  }
  return value as DemoPlanSnapshot;
}

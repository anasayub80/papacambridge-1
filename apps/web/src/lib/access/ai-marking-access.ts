import type { BoardSlug } from "@/data/boards";
import { INTERACTIVE_PAPERS, type InteractivePaperEntry } from "@/data/papers/interactive/catalog";
import { tiersIncluding, type PricingFeatureId } from "@/data/pricing";
import type { AccessStateId } from "@/data/pro-sessions";
import type { ProductType } from "@/data/products";
import type { OptionGroup, ProductConfiguration, Variation } from "@/lib/commerce/configuration";
import { planRunning, type PlanHolding } from "./resource-access";

/*
 * Who may use AI marking in Answer Online: the one check every marking surface reads.
 *
 * Owner brief §4, 14 Dec 2026 ("Automatic AI Marking Activation Through Product Purchases"), read as
 * replacing the first brief's "active paid Student Plan" rule (a reading the owner is asked to
 * confirm):
 *   - buying an eligible product includes AI marking on the Answer Online papers that purchase
 *     covers, as soon as the purchase is confirmed: no add-on, activation or approval;
 *   - only that product's papers: one purchase never opens another product's or another paper's;
 *     several purchases open each of their papers;
 *   - it follows the purchase's entitlement: expired, refunded, cancelled or revoked access closes it
 *     (what a refund or cancellation does to access is the owner's open decision; the entitlement
 *     record carries the outcome, this rule only follows it);
 *   - a Student Plan opens it only through an approved plan inclusion (`PLAN_INCLUSIONS`, feature
 *     "mark-my-answer"), none yet, so no plan opens it today;
 *   - signed-out visitors and students without a covering purchase see why, and self-marking stays
 *     open to everyone.
 * Which product types count and how a purchase maps to papers are reversible prototype defaults
 * (`AI_MARKING_RULES`), recorded as open decisions in PRODUCT.
 *
 * Display only. It grants nothing: production checks identity, the purchase's entitlement and the
 * paper on the server for every marking request and never trusts the browser (BLUEPRINT §6).
 */

export const AI_MARKING_FEATURE: PricingFeatureId = "mark-my-answer";

/** The central switches. Prototype defaults, not decided (PRODUCT §2, "Interactive past papers"). */
export const AI_MARKING_RULES = {
  /** Product types whose purchase includes AI marking: those that hold whole past papers. */
  productTypes: ["compiled-past-papers", "solved-papers"] as readonly ProductType[],
  /** A solved pack's "type" values that hold whole papers ("topical" sorts questions by topic). */
  wholePaperTypes: ["yearly", "both"] as readonly string[],
};

/**
 * Whether this build can mark at all: sample results in the fixture environment, nothing anywhere
 * else (no AI exists). Every claim that AI marking is included reads this, so a build without a
 * marking service never offers it on a product page or in My Library.
 */
export function aiMarkingOffered(): boolean {
  return process.env.PC_FIXTURES === "1";
}

/* ---------- What a purchase covers ---------- */

/** The papers a purchased variation holds. A list of numbers, or every one the product offers. */
export interface PaperCoverage {
  readonly papers: readonly number[] | "all";
  readonly variants: readonly number[] | "all";
  readonly years: { readonly from: number; readonly to: number } | "all";
}

/** The paper being marked: a listed paper's subject, year, paper number and variant. */
export type AnswerPaperRef = Pick<InteractivePaperEntry, "subjectKey" | "year" | "paper" | "variant">;

const inList = (list: readonly number[] | "all", value: number) => list === "all" || list.includes(value);

export function coversPaper(coverage: PaperCoverage | null, paper: AnswerPaperRef): boolean {
  if (!coverage) return false;
  const year = coverage.years === "all" || (paper.year >= coverage.years.from && paper.year <= coverage.years.to);
  return year && inList(coverage.papers, paper.paper) && (paper.variant === null || inList(coverage.variants, paper.variant));
}

/**
 * What one variation of a product covers, from its options: "Latest 5 years" (counted back from
 * `latestYear`), the paper ("p4" or "all") and the variant ("v2" or "all"). A group the product
 * doesn't have doesn't restrict it. Null when it holds no whole papers (a topical-only solved pack)
 * or an option can't be read as papers (fails closed).
 */
export function variationCoverage(config: Pick<ProductConfiguration, "groups">, variation: Pick<Variation, "options">, latestYear: number): PaperCoverage | null {
  const valuesOf = (attribute: OptionGroup["attribute"]): readonly string[] | null => {
    const group = config.groups.find((entry) => entry.attribute === attribute);
    if (!group) return null;
    const value = variation.options[group.id];
    return value === undefined ? null : typeof value === "string" ? [value] : value;
  };
  const numbers = (values: readonly string[] | null, prefix: string): readonly number[] | "all" | null => {
    if (values === null || values.includes("all")) return "all";
    const parsed = values.map((value) => (new RegExp(`^${prefix}(\\d+)$`).exec(value) ? Number(value.slice(prefix.length)) : NaN));
    return parsed.some(Number.isNaN) ? null : parsed;
  };
  const type = valuesOf("type");
  if (type && !type.every((value) => AI_MARKING_RULES.wholePaperTypes.includes(value))) return null;
  // Other boards' components and units aren't read as paper numbers yet: nothing is assumed.
  if (valuesOf("component") || valuesOf("unit")) return null;
  const papers = numbers(valuesOf("paper"), "p");
  const variants = numbers(valuesOf("variant"), "v");
  const span = numbers(valuesOf("years"), "y");
  if (papers === null || variants === null || span === null) return null;
  const years = span === "all" ? "all" : span.length === 1 ? { from: latestYear - span[0]! + 1, to: latestYear } : null;
  return years === null ? null : { papers, variants, years };
}

/* ---------- Purchases ---------- */

/**
 * The entitlement a purchase gives, as the entitlement system records it. Only "active" opens
 * anything. "refunded", "cancelled" and "revoked" are the outcome of rules the owner hasn't decided
 * (the prototype's fixtures assume access is withdrawn); AI marking only follows the record.
 */
export type EntitlementState = "active" | "expired" | "refunded" | "cancelled" | "revoked";

export interface ProductEntitlement {
  readonly productSlug: string;
  readonly title: string;
  readonly type: ProductType;
  /** "caie/igcse/mathematics-0580". */
  readonly subjectKey: string;
  /** What the purchased variation covers; null when it holds no whole papers. */
  readonly coverage: PaperCoverage | null;
  readonly state: EntitlementState;
}

/** Whether a purchase includes AI marking for a paper, whatever its state. */
export function purchaseCovers(purchase: Pick<ProductEntitlement, "type" | "subjectKey" | "coverage">, paper: AnswerPaperRef): boolean {
  return AI_MARKING_RULES.productTypes.includes(purchase.type) && purchase.subjectKey === paper.subjectKey && coversPaper(purchase.coverage, paper);
}

/** The Answer Online papers a purchase includes AI marking for: none unless it is eligible. */
export function aiMarkingPapers(purchase: Pick<ProductEntitlement, "type" | "subjectKey" | "coverage">): readonly InteractivePaperEntry[] {
  return INTERACTIVE_PAPERS.filter((paper) => purchaseCovers(purchase, paper));
}

/* ---------- Access ---------- */

export interface AiMarkingViewer {
  readonly signedIn: boolean;
  /** Every product purchase the student holds, in whatever state. */
  readonly entitlements: readonly ProductEntitlement[];
  /** The Student Plan with its plan id once plans are told apart (the prototype's sample plan has none). */
  readonly plan: (PlanHolding & { readonly planId?: string }) | null;
}

export interface AiMarkingProductRef {
  readonly slug: string;
  readonly title: string;
}

/** What opens it: the purchases that cover this paper, or (once approved) a plan that includes it. */
export type AiMarkingVia = ({ readonly kind: "product" } & AiMarkingProductRef) | { readonly kind: "plan"; readonly name: string };

export type AiMarkingLock =
  /** Signed out. */
  | "guest"
  /** No purchase covers this paper. */
  | "not-bought"
  /** An eligible purchase of this subject that doesn't include this paper. */
  | "not-covered"
  /** The covering purchase's access has ended, or was refunded, cancelled or revoked. */
  | "expired"
  | "refunded"
  | "cancelled"
  | "revoked";

export type AiMarkingAccess =
  | { readonly status: "checking" }
  | { readonly status: "open"; readonly via: readonly AiMarkingVia[] }
  | { readonly status: "locked"; readonly reason: AiMarkingLock; readonly product: AiMarkingProductRef | null };

/** Which ended purchase a lock names when several cover the paper. */
const LAPSED: readonly Exclude<EntitlementState, "active">[] = ["expired", "cancelled", "refunded", "revoked"];

/** A plan opens AI marking only once its inclusion is approved, for its own board and level. */
export function planIncludesAiMarking(plan: AiMarkingViewer["plan"], paper: AnswerPaperRef): { readonly name: string } | null {
  if (!plan?.planId || !planRunning(plan)) return null;
  const included = tiersIncluding(AI_MARKING_FEATURE).find((tier) => tier.id === plan.planId);
  const [board, qualification] = paper.subjectKey.split("/");
  return included && plan.board === board && plan.qualification === qualification ? { name: included.name } : null;
}

/** Null viewer: the session or its purchases aren't known yet. Null paper: nothing covers it. */
export function aiMarkingAccess(viewer: AiMarkingViewer | null, paper: AnswerPaperRef | null): AiMarkingAccess {
  if (!viewer) return { status: "checking" };
  if (!viewer.signedIn) return { status: "locked", reason: "guest", product: null };
  if (!paper) return { status: "locked", reason: "not-bought", product: null };
  const ref = (purchase: ProductEntitlement): AiMarkingProductRef => ({ slug: purchase.productSlug, title: purchase.title });
  const covering = viewer.entitlements.filter((purchase) => purchaseCovers(purchase, paper));
  const plan = planIncludesAiMarking(viewer.plan, paper);
  const via: AiMarkingVia[] = [
    ...covering.filter((purchase) => purchase.state === "active").map((purchase) => ({ kind: "product" as const, ...ref(purchase) })),
    ...(plan ? [{ kind: "plan" as const, name: plan.name }] : []),
  ];
  if (via.length) return { status: "open", via };
  for (const state of LAPSED) {
    const lapsed = covering.find((purchase) => purchase.state === state);
    if (lapsed) return { status: "locked", reason: state, product: ref(lapsed) };
  }
  const sameSubject = viewer.entitlements.find(
    (purchase) => purchase.state === "active" && AI_MARKING_RULES.productTypes.includes(purchase.type) && purchase.subjectKey === paper.subjectKey,
  );
  return sameSubject ? { status: "locked", reason: "not-covered", product: ref(sameSubject) } : { status: "locked", reason: "not-bought", product: null };
}

/**
 * The prototype's sample Student Plan as a plan holding, kept for the plan route: the reviewer switch
 * ("Student Plan (sample)", PC_FIXTURES only) records a state but no plan, board or level, so it
 * covers the student's own study board and level, else the sample student's CAIE IGCSE. Without a
 * plan id it never opens AI marking (no inclusion can name it).
 */
export function samplePlanHolding(
  state: AccessStateId,
  context: { readonly board: BoardSlug | null; readonly qualification: string | null } | null,
  fallback: { readonly board: BoardSlug; readonly qualification: string },
): PlanHolding | null {
  if (state === "free") return null;
  const own = context?.board && context.qualification ? { board: context.board, qualification: context.qualification } : fallback;
  return { state, board: own.board, qualification: own.qualification };
}

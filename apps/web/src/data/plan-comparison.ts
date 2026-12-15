import { routes } from "@/lib/routes";
import { PRICING_PAYMENT, priceLabel } from "./pricing";
import type { ProductType } from "./products";
import type { CategoryId } from "./resource-catalog";
import {
  addonsFor,
  aiAddon,
  isPaidPlan,
  PLAN_ACCESS_UNTIL,
  STUDENT_PLAN_TIERS,
  type PlanFeature,
  type PlanIcon,
  type StudentPlanId,
  type StudentPlanTier,
} from "./student-plans";

/*
 * "Compare Student Plans" (owner brief, 15 Dec 2026): every feature of Go, Plus, Pro and Ultra in one
 * table under the plan cards. Nothing here is new: each row is a benefit the plans already list in
 * `data/student-plans.ts`, or one of its add-ons, and each cell is worked out from the same tiers the
 * cards read (`includes`, `aiMultiple`, `predicted`, `addonsFor`), so the cards and the table can't
 * disagree. The categories only sort those benefits; a test checks that every one appears exactly once.
 *
 * Two inputs come from the server, so the table never loads their modules in the browser:
 *   - which resource categories have a free part students can use without a plan (the catalogue's
 *     free meters, `lib/access/free-limits.ts`); a plan feature in such a category shows "Limited
 *     free" for a plan that doesn't include it, never a dash. No limit is approved yet;
 *   - AI answer marking, which comes with eligible bought products, not with a plan
 *     (`lib/access/ai-marking-access.ts`). It is listed only where the build can mark at all, and a
 *     plan shows it included only once the owner confirms it as a plan inclusion (none yet).
 *
 * Display only: it sells, grants and checks nothing.
 */

/** The table's section and heading ids, for the "Compare all features" link under the plan cards. */
export const COMPARE_ID = "compare";
export const COMPARE_HEADING_ID = "compare-heading";

/** What one plan offers for one row. Wording lives in the table component; the kinds are fixed here. */
export type ComparisonCell =
  /** In the plan. `label` qualifies it ("1 variant"); `more` says what can be added ("More as add-ons"). */
  | { readonly kind: "included"; readonly label?: string; readonly more?: string }
  /** A level rather than yes or no: "Standard", "2x", "Until 30 June 2027". */
  | { readonly kind: "amount"; readonly label: string }
  /** Offered as a paid add-on with this plan; `label` names it ("AI Pro pass", "Per variant"). */
  | { readonly kind: "add-on"; readonly label?: string }
  /** Not in the plan, but sold on its own as products. */
  | { readonly kind: "buy"; readonly href: string }
  /** Not in the plan, but part of it is free to use with or without one, within limits. */
  | { readonly kind: "free" }
  /** Comes with an eligible bought product, whatever the plan (AI answer marking). */
  | { readonly kind: "product" }
  | { readonly kind: "none" };

export interface ComparisonRow {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  readonly icon: PlanIcon;
  /** The footnote (`PLAN_NOTES`) the row refers to. */
  readonly note?: number;
  /** Where the feature is also sold on its own, as products. */
  readonly soldAs?: { readonly type: ProductType; readonly href: string };
  readonly cells: Readonly<Record<StudentPlanId, ComparisonCell>>;
}

export interface ComparisonCategory {
  readonly id: string;
  readonly title: string;
  readonly icon: PlanIcon;
  readonly rows: readonly ComparisonRow[];
}

/** A plan's column heading: its name, price and how it is paid, from the tier. */
export interface ComparisonPlan {
  readonly id: StudentPlanId;
  readonly name: string;
  readonly price: string;
  readonly unit: string;
  readonly tag?: string;
  readonly tagStyle?: "flagship";
}

export interface ComparisonInputs {
  /** Resource categories with a free part (free meters that count something). */
  readonly freeCategories: readonly CategoryId[];
  /** Whether this build can mark answers at all (`aiMarkingOffered()`). */
  readonly aiMarkingOffered: boolean;
  /** The plans confirmed to include AI marking (`tiersIncluding(AI_MARKING_FEATURE)`): none yet. */
  readonly aiMarkingPlans: readonly string[];
}

export interface PlanComparison {
  readonly plans: readonly ComparisonPlan[];
  readonly categories: readonly ComparisonCategory[];
}

/* Rows that aren't a plain benefit name: worked out from the tier's own fields. */
const PREDICTED = "predicted-papers";
const AI_USAGE = "ai-usage";
const AI_CREDITS = "ai-credits";
const AI_MARKING = "ai-marking";
const PAYMENT = "payment";
const ACCESS = "access";

/** The categories, in order, and what each holds: benefit names from the plans, or a row id above. */
const CATEGORIES: readonly { readonly id: string; readonly title: string; readonly icon: PlanIcon; readonly rows: readonly string[] }[] = [
  {
    id: "papers",
    title: "Past papers & exam practice",
    icon: "file-text",
    rows: ["Yearly Past Papers", "Topical Past Papers", "Yearly Solved Past Papers", "Topical Solved Papers", "Practice & Mock Papers", PREDICTED, "Answer Paper Checking"],
  },
  { id: "video", title: "Courses & video solutions", icon: "circle-play", rows: ["Crash Courses", "Topical Video Solutions", "Yearly Video Solutions"] },
  {
    id: "study",
    title: "Study resources",
    icon: "book-open",
    rows: ["Revision Notes", "MCQ Solver", "Mark My Answer", "Flash Cards", "Flash Reveal", "Exam Guide", "Grade Thresholds", "Grading Calculator"],
  },
  {
    id: "ai",
    title: "AI tools",
    icon: "bot-message-square",
    rows: [AI_USAGE, "Study Assistant", "Evaluate", "AI Instructor 24/7 Calling", "AI Voice Calling", "AI Speak", AI_CREDITS, AI_MARKING],
  },
  { id: "access", title: "Access & payment", icon: "calendar-days", rows: [PAYMENT, ACCESS] },
];

/** Plan benefits also sold on their own (product types in `data/products.ts`). "Revision Notes" is Premium Notes & Books (owner, 14 Dec 2026). */
const SOLD_AS: Readonly<Record<string, ProductType>> = {
  "Topical Past Papers": "topical-papers",
  "Yearly Solved Past Papers": "solved-papers",
  "Topical Solved Papers": "solved-papers",
  "Practice & Mock Papers": "practice-papers",
  "Revision Notes": "notes-and-books",
  [PREDICTED]: "predicted-papers",
};

/** Plan benefits that belong to a catalogue category with a free part. */
const FREE_CATEGORY: Readonly<Record<string, CategoryId>> = {
  "Yearly Past Papers": "past-papers",
  "Topical Past Papers": "topical-papers",
  "Yearly Solved Past Papers": "solved-papers",
  "Topical Solved Papers": "solved-papers",
};

/** The benefit names the comparison sorts: every plan benefit except terms, AI usage and Predicted Papers rows. */
export const COMPARED_NAMES: readonly string[] = CATEGORIES.flatMap((category) => category.rows).filter(
  (row) => ![PREDICTED, AI_USAGE, AI_CREDITS, AI_MARKING, PAYMENT, ACCESS].includes(row),
);

const featureNamed = (name: string): PlanFeature => STUDENT_PLAN_TIERS.flatMap((tier) => tier.features).find((feature) => feature.name === name)!;
const cellsFor = (cell: (tier: StudentPlanTier) => ComparisonCell) =>
  Object.fromEntries(STUDENT_PLAN_TIERS.map((tier) => [tier.id, cell(tier)])) as Record<StudentPlanId, ComparisonCell>;
const soldAs = (key: string) => (SOLD_AS[key] ? { type: SOLD_AS[key]!, href: routes.products({ type: SOLD_AS[key]! }) } : undefined);
const offersAddon = (tier: StudentPlanTier, id: Parameters<typeof aiAddon>[0]) => addonsFor(tier).some((addon) => addon.id === id);

/** A plain benefit: in the plan (or a lower one), else the AI Pro pass add-on, else free in part, else not. */
function benefitRow(name: string, inputs: ComparisonInputs): ComparisonRow {
  const feature = featureNamed(name);
  const pass = aiAddon("ai-pro-pass");
  const viaPass = pass.features.some((unlocked) => unlocked.name === name);
  const free = FREE_CATEGORY[name];
  return {
    id: name,
    name,
    detail: feature.detail,
    icon: feature.icon,
    note: feature.note,
    soldAs: soldAs(name),
    cells: cellsFor((tier) => {
      if (tier.includes.includes(name)) return { kind: "included" };
      if (viaPass && offersAddon(tier, "ai-pro-pass")) return { kind: "add-on", label: pass.title };
      if (free && inputs.freeCategories.includes(free)) return { kind: "free" };
      return { kind: "none" };
    }),
  };
}

function specialRow(id: string, inputs: ComparisonInputs): ComparisonRow | null {
  switch (id) {
    case PREDICTED: {
      const variants = aiAddon("predicted-variants");
      return {
        id,
        name: "Predicted Papers",
        detail: variants.summary,
        icon: "file-clock",
        note: 2,
        soldAs: soldAs(PREDICTED),
        cells: cellsFor((tier) => {
          const addable = offersAddon(tier, "predicted-variants");
          if (tier.predicted === "includes-one") return { kind: "included", label: "1 variant", more: addable ? "More as add-ons" : undefined };
          if (tier.predicted === "add-on" && addable) return { kind: "add-on", label: "Per variant" };
          return { kind: "buy", href: routes.products({ type: "predicted-papers" }) };
        }),
      };
    }
    case AI_USAGE:
      return {
        id,
        name: "AI usage",
        detail: "Measured against Go’s AI usage limit",
        icon: "sparkles",
        note: 1,
        cells: cellsFor((tier) => ({ kind: "amount", label: tier.aiMultiple === 1 ? "Standard" : `${tier.aiMultiple}x` })),
      };
    case AI_CREDITS: {
      const credits = aiAddon("ai-credits");
      // Shown only where a plan offers credits as an add-on: none does since 15 Dec 2026 (owner).
      if (!STUDENT_PLAN_TIERS.some((tier) => offersAddon(tier, "ai-credits"))) return null;
      return {
        id,
        name: credits.title,
        detail: credits.summary,
        icon: "coins",
        note: 1,
        cells: cellsFor((tier) => (offersAddon(tier, "ai-credits") ? { kind: "add-on" } : { kind: "none" })),
      };
    }
    case AI_MARKING:
      if (!inputs.aiMarkingOffered) return null;
      return {
        id,
        name: "AI answer marking",
        detail: "Estimated marks on Answer Online papers, included with an eligible bought product",
        icon: "check-check",
        cells: cellsFor((tier) => (inputs.aiMarkingPlans.includes(tier.id) ? { kind: "included" } : { kind: "product" })),
      };
    case PAYMENT:
      return {
        id,
        name: "Payment",
        detail: PRICING_PAYMENT,
        icon: "coins",
        cells: cellsFor((tier) => ({ kind: "amount", label: isPaidPlan(tier) ? "One-time" : "No payment" })),
      };
    case ACCESS: {
      const until = featureNamed(`Until ${PLAN_ACCESS_UNTIL}`);
      return {
        id,
        name: "Access",
        detail: until.detail,
        icon: "calendar-days",
        note: until.note,
        cells: cellsFor((tier) => ({ kind: "amount", label: isPaidPlan(tier) ? `Until ${PLAN_ACCESS_UNTIL}` : "Free with an account" })),
      };
    }
    default:
      return null;
  }
}

export function planComparison(inputs: ComparisonInputs): PlanComparison {
  const special = new Set([PREDICTED, AI_USAGE, AI_CREDITS, AI_MARKING, PAYMENT, ACCESS]);
  return {
    plans: STUDENT_PLAN_TIERS.map((tier) => ({ id: tier.id, name: tier.name, price: priceLabel(tier.price), unit: tier.priceUnit, tag: tier.tag, tagStyle: tier.tagStyle })),
    categories: CATEGORIES.map((category) => ({
      id: category.id,
      title: category.title,
      icon: category.icon,
      rows: category.rows.flatMap((row) => {
        const built = special.has(row) ? specialRow(row, inputs) : benefitRow(row, inputs);
        return built ? [built] : [];
      }),
    })),
  };
}

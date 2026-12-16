import { routes } from "@/lib/routes";
import type { ProductType } from "./products";
import type { CategoryId } from "./resource-catalog";
import { addonsFor, aiAddon, BULK_DOWNLOAD_BENEFIT, PREDICTED_DEPTH, STUDENT_PLAN_TIERS, type BenefitIconId, type PlanFeature, type PlanIcon, type StudentPlanId, type StudentPlanTier } from "./student-plans";
import { priceLabel } from "./pricing";

/*
 * "Compare Student Plans" (owner brief, 15 Dec 2026): every benefit of Go, Plus, Pro and Ultra in one
 * table under the plan cards, in the categories and rows of the owner's updated matrix (15 Dec 2026).
 * Nothing here is new: each row is a benefit the plans list in `data/student-plans.ts`, and each cell
 * is worked out from the same tiers the cards read (`includes`, `predicted`, `addonsFor`), so the
 * cards and the table can't disagree. A test checks that every benefit appears exactly once.
 *
 * Predicted Papers keep their row, though the matrix lists no such benefit: their add-on rules are
 * unchanged (Plus as an add-on, Pro and Ultra one variant included). The earlier AI usage multiples,
 * AI answer marking, payment and access rows are gone with the old matrix; payment shows in each
 * column's heading, and the access period in the notes.
 *
 * One input comes from the server, so the table never loads its module in the browser: which resource
 * categories have a free part students can use without a plan (the catalogue's free meters,
 * `lib/access/free-limits.ts`); a plan benefit in such a category shows "Limited free" for a plan that
 * doesn't include it, never a dash. No limit is approved yet.
 *
 * Display only: it sells, grants and checks nothing.
 */

/** The table's section and heading ids, for the "Compare all features" link under the plan cards. */
export const COMPARE_ID = "compare";
export const COMPARE_HEADING_ID = "compare-heading";

/** What one plan offers for one row. Wording lives in the table component; the kinds are fixed here. */
export type ComparisonCell =
  /** In the plan. `label` qualifies it ("1 variant"), `detail` says what it comes with, `more` what can be added. */
  | { readonly kind: "included"; readonly label?: string; readonly detail?: string; readonly more?: string }
  /** Offered as a paid add-on with this plan; `label` names it ("Per variant"). */
  | { readonly kind: "add-on"; readonly label?: string }
  /** Not in the plan, but sold on its own as products. */
  | { readonly kind: "buy"; readonly href: string }
  /** Not in the plan, but part of it is free to use with or without one, within limits. */
  | { readonly kind: "free" }
  | { readonly kind: "none" };

export interface ComparisonRow {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  /** The benefit's icon; a shop category's own glyph and colour where the row is one (owner, 15 Dec 2026). */
  readonly icon: BenefitIconId;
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
  readonly tagIcon?: "crown";
}

export interface ComparisonInputs {
  /** Resource categories with a free part (free meters that count something). */
  readonly freeCategories: readonly CategoryId[];
}

export interface PlanComparison {
  readonly plans: readonly ComparisonPlan[];
  readonly categories: readonly ComparisonCategory[];
}

/* The one row that isn't a plain benefit name: worked out from the tier's own fields. */
const PREDICTED = "predicted-papers";

/** The categories and rows of the owner's matrix (15 Dec 2026), in order: benefit names, or the row id above. */
const CATEGORIES: readonly { readonly id: string; readonly title: string; readonly icon: PlanIcon; readonly rows: readonly string[] }[] = [
  {
    id: "papers",
    title: "Past papers & exam practice",
    icon: "file-text",
    rows: [BULK_DOWNLOAD_BENEFIT, "Topical Past Papers", "Topical Solved Past Papers", "Yearly Solved Past Papers", "Practice & Mock Papers", PREDICTED],
  },
  { id: "video", title: "Courses & video solutions", icon: "circle-play", rows: ["Full Syllabus Video Course", "Topical Video Solutions", "Yearly Video Solutions"] },
  {
    id: "study",
    title: "Study resources",
    icon: "book-open",
    rows: [
      "Revision Notes",
      "Write Papers Online",
      "Full Featured Annotation",
      "MCQ Solver",
      "Mark My Answers",
      "Study Assistant",
      "Track your progress",
      "Ad-Free Study Experience",
      "Parent / Guardian Dashboard",
    ],
  },
  {
    id: "ai",
    title: "AI tools",
    icon: "bot-message-square",
    rows: ["AI Instructor 24/7 Calling", "Higher AI Usage Limits", "Ultra AI Reasoning", "Near-Unlimited AI Usage"],
  },
];

/** Plan benefits also sold on their own (product types in `data/products.ts`). "Revision Notes" is Premium Notes & Books (owner, 14 Dec 2026). */
const SOLD_AS: Readonly<Record<string, ProductType>> = {
  "Topical Past Papers": "topical-papers",
  "Yearly Solved Past Papers": "solved-papers",
  "Topical Solved Past Papers": "solved-papers",
  "Practice & Mock Papers": "practice-papers",
  "Revision Notes": "notes-and-books",
  [PREDICTED]: "predicted-papers",
};

/** Plan benefits that belong to a catalogue category with a free part. */
const FREE_CATEGORY: Readonly<Record<string, CategoryId>> = {
  // The compiled product's free part is the past papers anyone can read online (the "past-papers" meter).
  [BULK_DOWNLOAD_BENEFIT]: "past-papers",
  "Topical Past Papers": "topical-papers",
  "Yearly Solved Past Papers": "solved-papers",
  "Topical Solved Past Papers": "solved-papers",
};

/** The benefit names the comparison sorts: every plan benefit (the Predicted Papers row is worked out apart). */
export const COMPARED_NAMES: readonly string[] = CATEGORIES.flatMap((category) => category.rows).filter((row) => row !== PREDICTED);

const featureNamed = (name: string): PlanFeature => STUDENT_PLAN_TIERS.flatMap((tier) => tier.features).find((feature) => feature.name === name)!;
const cellsFor = (cell: (tier: StudentPlanTier) => ComparisonCell) =>
  Object.fromEntries(STUDENT_PLAN_TIERS.map((tier) => [tier.id, cell(tier)])) as Record<StudentPlanId, ComparisonCell>;
const soldAs = (key: string) => (SOLD_AS[key] ? { type: SOLD_AS[key]!, href: routes.products({ type: SOLD_AS[key]! }) } : undefined);
const offersAddon = (tier: StudentPlanTier, id: Parameters<typeof aiAddon>[0]) => addonsFor(tier).some((addon) => addon.id === id);

/** A plain benefit: in the plan (or a lower one), else free in part, else not. */
function benefitRow(name: string, inputs: ComparisonInputs): ComparisonRow {
  const feature = featureNamed(name);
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
      if (free && inputs.freeCategories.includes(free)) return { kind: "free" };
      return { kind: "none" };
    }),
  };
}

/** Predicted Papers as each plan offers them: an add-on per variant (every plan since 15 Dec 2026), one chosen variant included, or sold on its own. */
function predictedRow(): ComparisonRow {
  const variants = aiAddon("predicted-variants");
  return {
    id: PREDICTED,
    name: "Predicted Papers",
    detail: variants.summary,
    icon: "predicted-papers",
    note: 2,
    soldAs: soldAs(PREDICTED),
    cells: cellsFor((tier) => {
      const addable = offersAddon(tier, "predicted-variants");
      if (tier.predicted === "includes-one") {
        const depth = tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth] : null;
        // One meaningful row: exactly one variant at the plan's level, never three (owner, 16 Dec 2026).
        return {
          kind: "included",
          label: depth ? `1 ${depth.name.replace(/ Predicted Papers$/, "")} variant` : "1 variant",
          detail: depth?.content,
          more: addable ? "More at individual prices" : undefined,
        };
      }
      if (tier.predicted === "add-on" && addable) return { kind: "add-on", label: "Per variant" };
      return { kind: "buy", href: routes.products({ type: "predicted-papers" }) };
    }),
  };
}

export function planComparison(inputs: ComparisonInputs): PlanComparison {
  return {
    plans: STUDENT_PLAN_TIERS.map((tier) => ({ id: tier.id, name: tier.name, price: priceLabel(tier.price), unit: tier.priceUnit, tag: tier.tag, tagIcon: tier.tagIcon })),
    categories: CATEGORIES.map((category) => ({
      id: category.id,
      title: category.title,
      icon: category.icon,
      rows: category.rows.map((row) => (row === PREDICTED ? predictedRow() : benefitRow(row, inputs))),
    })),
  };
}

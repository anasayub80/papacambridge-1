import { routes } from "@/lib/routes";
import type { ProductType } from "./products";
import { BULK_DOWNLOAD_BENEFIT, FULL_SYLLABUS_BENEFIT, STUDENT_PLAN_TIERS, TOPICAL_BENEFITS, TOPICAL_YEARS, TOPICAL_VIDEO_BENEFIT, YEARLY_VIDEO_BENEFIT, type BenefitIconId, type PlanFeature, type PlanIcon, type StudentPlanId, type StudentPlanTier } from "./student-plans";
import { priceLabel } from "./pricing";

/*
 * "Compare Student Plans" (owner brief, 15 Dec 2026): every benefit of Go, Plus, Pro and Ultra in one
 * table under the plan cards, in the categories and rows of the owner's updated matrix (15 Dec 2026).
 * Nothing here is new: each row is a benefit the plans list in `data/student-plans.ts`, and each cell
 * is worked out from the same tiers the cards read (`includes`, `predicted`, `addonsFor`), so the
 * cards and the table can't disagree. A test checks that every benefit appears exactly once.
 *
 * Predicted Papers have no row: no plan includes them since 17 Dec 2026 (owner). Topicals show each
 * plan's years (`TOPICAL_YEARS`: 3 on Plus, 5 on Pro and Ultra). The earlier AI usage multiples,
 * AI answer marking, payment and access rows are gone with the old matrix; payment shows in each
 * column's heading, and the access period in the notes.
 *
 * A plan without a benefit shows a dash, even where part of that resource is free to everyone (owner,
 * 16 Dec 2026: Go's Topical Past Papers is "not in Go", replacing the 15 Dec "Limited free" cell): the
 * table compares what each plan includes, not the free access anyone has.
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

export interface PlanComparison {
  readonly plans: readonly ComparisonPlan[];
  readonly categories: readonly ComparisonCategory[];
}

/** The categories and rows of the owner's matrix (15 Dec 2026), in order: benefit names, or the row id above. */
const CATEGORIES: readonly { readonly id: string; readonly title: string; readonly icon: PlanIcon; readonly rows: readonly string[] }[] = [
  {
    id: "papers",
    title: "Past papers & exam practice",
    icon: "file-text",
    rows: [BULK_DOWNLOAD_BENEFIT, "Topical Past Papers", "Topical Solved Past Papers", "Yearly Solved Past Papers", "Practice/Mock Papers"],
  },
  // The three course categories (owner brief, 17 Dec 2026), in plan order like the papers above (Plus, Pro, Ultra).
  { id: "video", title: "Video courses", icon: "circle-play", rows: [FULL_SYLLABUS_BENEFIT, TOPICAL_VIDEO_BENEFIT, YEARLY_VIDEO_BENEFIT] },
  {
    id: "study",
    title: "Study resources",
    icon: "book-open",
    // Ad-Free Study Experience directly under Revision Notes, as on Go's card (owner brief, 18 Dec 2026).
    rows: [
      "Revision Notes",
      "Ad-Free Study Experience",
      "Write Papers Online",
      "Full Featured Annotation",
      "MCQ Solver",
      "Mark My Answers",
      "Study Assistant",
      "Track Your Progress",
      "Parent / Guardian Dashboard",
    ],
  },
  {
    id: "ai",
    title: "AI tools",
    icon: "bot-message-square",
    rows: ["AI Instructor 24/7 Calling", "Enhanced AI Usage", "Higher AI Usage Limits", "Ultra AI Reasoning", "Near-Unlimited AI Usage"],
  },
];

/** Plan benefits also sold on their own (product types in `data/products.ts`). "Revision Notes" is the Revision Notes product (owner, 14 and 18 Dec 2026). */
const SOLD_AS: Readonly<Record<string, ProductType>> = {
  "Topical Past Papers": "topical-papers",
  "Yearly Solved Past Papers": "yearly-solved-papers",
  "Topical Solved Past Papers": "topical-solved-papers",
  "Practice/Mock Papers": "practice-papers",
  "Revision Notes": "notes-and-books",
};

/** The benefit names the comparison sorts: every plan benefit. */
export const COMPARED_NAMES: readonly string[] = CATEGORIES.flatMap((category) => category.rows);

const featureNamed = (name: string): PlanFeature => STUDENT_PLAN_TIERS.flatMap((tier) => tier.features).find((feature) => feature.name === name)!;
const cellsFor = (cell: (tier: StudentPlanTier) => ComparisonCell) =>
  Object.fromEntries(STUDENT_PLAN_TIERS.map((tier) => [tier.id, cell(tier)])) as Record<StudentPlanId, ComparisonCell>;
const soldAs = (key: string) => (SOLD_AS[key] ? { type: SOLD_AS[key]!, href: routes.products({ type: SOLD_AS[key]! }) } : undefined);

/** A plain benefit: in the plan (or a lower one), else not. */
function benefitRow(name: string): ComparisonRow {
  const feature = featureNamed(name);
  return {
    id: name,
    name,
    // A topical's detail without its years, which each column shows ("3 years of written solutions…" → "Written solutions…").
    detail: TOPICAL_BENEFITS.includes(name) ? feature.detail.replace(/^\d+ years of (.)/, (_, first: string) => first.toUpperCase()) : feature.detail,
    icon: feature.icon,
    note: feature.note,
    soldAs: soldAs(name),
    cells: cellsFor((tier) => {
      if (!tier.includes.includes(name)) return { kind: "none" };
      const years = TOPICAL_BENEFITS.includes(name) ? TOPICAL_YEARS[tier.id] : null;
      return years ? { kind: "included", label: `${years} years` } : { kind: "included" };
    }),
  };
}

export function planComparison(): PlanComparison {
  return {
    plans: STUDENT_PLAN_TIERS.map((tier) => ({ id: tier.id, name: tier.name, price: priceLabel(tier.price), unit: tier.priceUnit, tag: tier.tag, tagIcon: tier.tagIcon })),
    categories: CATEGORIES.map((category) => ({
      id: category.id,
      title: category.title,
      icon: category.icon,
      rows: category.rows.map(benefitRow),
    })),
  };
}

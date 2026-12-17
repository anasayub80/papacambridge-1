import type { BoardSlug } from "@/data/boards";
import { getProducts, getProductType, productConfiguration, type Product, type ProductType } from "@/data/products";
import {
  includedPackage,
  PLAN_PRODUCT_CATEGORIES,
  type AddonSelection,
  type PlanAddonOffer,
  type PlanLevel,
  type PlanProductAddon,
  type StudentPlanTier,
} from "@/data/student-plans";
import { isPurchasable, valueText, variationValues, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import { isSimpleConfiguration, variationById } from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import { includedPredictedView, isBundleVariation, levelAllows, variationFacts, viewConfig } from "@/lib/plan-addon-view";
import { includedLineIds, subjectPlanDetails, variantCount } from "@/lib/plan-included";

/*
 * The shop products a Student Plan's step 2 offers as add-ons (owner briefs, 16 Dec 2026): the board's
 * and level's own products, never another board's or level's, each with the shop's own options and
 * prices (`productConfiguration`). Plan coverage is read per variation (`planCover` in
 * data/student-plans.ts), never for a whole category. Solved Past Papers are offered as Topical and
 * Yearly solved, each the shop's one solved product with its type fixed. Nothing
 * is priced here: a product whose options aren't confirmed has none (ordinary builds today), and
 * fixture options carry sample prices.
 *
 * The plans page loads this module only when it is needed (a dynamic import), so the shop's catalogue
 * never weighs on the plan cards; the plan checkout reads it on the server.
 */

export interface PlanAddonProduct {
  readonly slug: string;
  readonly category: ProductType;
  /** "Mathematics 0580": what the student picks in a category. */
  readonly subject: string;
  /** Its subject's curriculum slug ("mathematics-0580"). */
  readonly subjectId: string;
  /** "Mathematics 0580 Topical Solved Past Papers". */
  readonly label: string;
  /** The shop's own options and prices; null while they aren't confirmed (it can't be added). */
  readonly config: ProductConfiguration | null;
  /** Its options for this picker: the plan's level only, and a solved category's type. Null: none left, or no config. */
  readonly view: ProductConfiguration | null;
}

/** Step 2's categories: the shop's, with Solved Past Papers split by type. */
export type PlanAddonCategoryId = Exclude<ProductType, "solved-papers" | "predicted-papers"> | "solved-topical" | "solved-yearly";

export interface PlanAddonCategory {
  readonly id: PlanAddonCategoryId;
  readonly type: ProductType;
  readonly title: string;
  /** One line on what it is: the shop category's own description, a solved type's narrowed to that type. */
  readonly description: string;
  /** A solved category's shop "Type" value. */
  readonly solvedType?: string;
  readonly products: readonly PlanAddonProduct[];
}

/**
 * The solved product's "Type" values, each its own category here. There is no combined type (owner,
 * 16 Dec 2026: a student who wants both adds Topical and Yearly solved).
 */
const SOLVED_SPLIT: readonly { readonly id: PlanAddonCategoryId; readonly type: string; readonly title: string; readonly description: string }[] = [
  { id: "solved-topical", type: "topical", title: "Topical Solved Past Papers", description: "Step-by-step solutions to past paper questions, grouped by syllabus topic." },
  { id: "solved-yearly", type: "yearly", title: "Yearly Solved Past Papers", description: "Step-by-step solutions to full past papers, year by year." },
];

const subjectLabel = (product: Product) => (product.subject.code ? `${product.subject.name} ${product.subject.code}` : product.subject.name);

function levelProducts(board: BoardSlug, level: PlanLevel, types: readonly ProductType[]): Product[] {
  return getProducts().filter((product) => product.board === board && product.qualification.slug === level.qualification && types.includes(product.type));
}

/** The solved type a variation has ("topical" or "yearly"), or null without a Type option. */
function solvedType(config: ProductConfiguration, variation: Variation): string | null {
  const group = config.groups.find((entry) => entry.attribute === "type");
  return group ? (variationValues(variation, group.id)[0] ?? null) : null;
}

function addonProduct(
  product: Product,
  level: PlanLevel,
  title: string,
  keep: (config: ProductConfiguration, variation: Variation) => boolean = () => true,
): PlanAddonProduct {
  const config = productConfiguration(product.slug);
  const view = config ? viewConfig(config, (variation) => levelAllows(level, config, variation) && keep(config, variation)) : null;
  return { slug: product.slug, category: product.type, subject: subjectLabel(product), subjectId: product.subject.slug, label: `${subjectLabel(product)} ${title}`, config, view };
}

const bySubject = (a: PlanAddonProduct, b: PlanAddonProduct) => a.subject.localeCompare(b.subject);

/**
 * The level's products by step 2 category, in the shop's order. A product without confirmed options
 * is listed (it says so); one whose options leave nothing for this level or type is not.
 */
export function planAddonCatalogue(board: BoardSlug, level: PlanLevel): readonly PlanAddonCategory[] {
  const products = levelProducts(board, level, PLAN_PRODUCT_CATEGORIES);
  const listed = (entries: readonly PlanAddonProduct[]) => entries.filter((entry) => !entry.config || entry.view).sort(bySubject);
  return PLAN_PRODUCT_CATEGORIES.flatMap((type): PlanAddonCategory[] => {
    const ofType = products.filter((product) => product.type === type);
    if (type !== "solved-papers") {
      const { title, description } = getProductType(type);
      return [{ id: type as PlanAddonCategoryId, type, title, description, products: listed(ofType.map((product) => addonProduct(product, level, title))) }];
    }
    return SOLVED_SPLIT.map((split) => {
      // Topical and Yearly solved are the plan benefits' own types, listed even before a price is set.
      const entries = ofType.map((product) => addonProduct(product, level, split.title, (config, variation) => solvedType(config, variation) === split.type));
      return { id: split.id, type, title: split.title, description: split.description, solvedType: split.type, products: listed(entries) };
    });
  }).filter((category) => category.products.length > 0);
}

/** The level's Predicted Papers products, by subject, with the plan's level's options only. */
export function planPredictedCatalogue(board: BoardSlug, level: PlanLevel): readonly PlanAddonProduct[] {
  return levelProducts(board, level, ["predicted-papers"])
    .map((product) => addonProduct(product, level, getProductType("predicted-papers").title))
    .filter((entry) => !entry.config || entry.view)
    .sort(bySubject);
}

/**
 * Whether the level sells a Predicted Papers variant the plan can include (one variant, at its package,
 * with a price): for the plan's subject when one is given (plans are subject-based, 16 Dec 2026).
 */
export function predictedIncludable(predicted: readonly PlanAddonProduct[], tier: StudentPlanTier, subject?: string | null): boolean {
  const pkg = includedPackage(tier);
  if (!pkg) return false;
  return predicted.some((entry) => (subject === undefined || entry.subjectId === subject) && includedPredictedView(entry, tier) !== null);
}

/**
 * The priced add-on for one cart line id (`lineIdFor`), or null when it isn't the level's own product,
 * is another level's option, or isn't one exact purchasable variation with a price. Never a guess.
 */
export function planAddonLine(products: readonly PlanAddonProduct[], id: string, board: BoardSlug, level: PlanLevel): PlanProductAddon | null {
  const [slug, variationId] = id.split("~");
  const product = products.find((entry) => entry.slug === slug);
  const config = product?.config;
  if (!product || !config) return null;
  const simple = isSimpleConfiguration(config);
  const variation = simple ? (config.variations.length === 1 ? config.variations[0] : undefined) : variationId ? variationById(config, variationId) : undefined;
  if (!variation || !isPurchasable(variation) || !variation.price || lineIdFor(slug!, variation.id, simple) !== id) return null;
  if (!levelAllows(level, config, variation)) return null;
  const split = product.category === "solved-papers" ? SOLVED_SPLIT.find((entry) => entry.type === solvedType(config, variation)) : undefined;
  // A solved variation of no type step 2 offers is never priced into a plan.
  if (product.category === "solved-papers" && !split) return null;
  // A solved line is named by its type, so its options leave the type out; others list every chosen option.
  const parts = config.groups.flatMap((group) => {
    const ids = variationValues(variation, group.id);
    if (!ids.length || (split && group.attribute === "type")) return [];
    return [{ attribute: group.attribute, text: group.values.filter((value) => ids.includes(value.id)).map((value) => valueText(group, value)).join(", ") }];
  });
  return {
    id,
    product: product.slug,
    category: product.category,
    board,
    qualification: level.qualification,
    label: split ? `${product.subject} ${split.title}` : product.label,
    subject: product.subject,
    subjectId: product.subjectId,
    detail: parts.map((part) => part.text).join(" · "),
    parts,
    // The shop's prices are in cents; the plans' in dollars.
    price: { amount: variation.price.amount / 100, currency: variation.price.currency },
    ...(config.source.kind === "fixture" ? { sample: "Sample price (fixture)" } : {}),
    facts: variationFacts(product.slug, product.category, config, variation),
    bundle: isBundleVariation(config, variation),
  };
}

/** Every product step 2 can price at a level, once each (a solved product is listed under each of its types). */
function allProducts(board: BoardSlug, level: PlanLevel): PlanAddonProduct[] {
  const seen = new Map<string, PlanAddonProduct>();
  for (const category of planAddonCatalogue(board, level)) for (const product of category.products) if (!seen.has(product.slug)) seen.set(product.slug, product);
  for (const product of planPredictedCatalogue(board, level)) seen.set(product.slug, product);
  return [...seen.values()];
}

/** The add-ons for a set of line ids at a board and level: unknown, unpriced or other-level ids are dropped. */
export function resolvePlanProducts(board: BoardSlug, level: PlanLevel, ids: readonly string[]): readonly PlanProductAddon[] {
  if (!ids.length) return [];
  const products = allProducts(board, level);
  return [...new Set(ids)].flatMap((id) => {
    const line = planAddonLine(products, id, board, level);
    return line ? [line] : [];
  });
}

/**
 * What a selection can be priced from at a board and level, for the plan checkout on the server: every
 * line it names, resolved, and what the plan includes for its subject and how many variants it covers,
 * worked out from the subject and its answers exactly as the plans page does (lib/plan-included.ts).
 */
export function planAddonOffer(board: BoardSlug, level: PlanLevel, tier: StudentPlanTier, selection: AddonSelection): PlanAddonOffer {
  const catalogue = planAddonCatalogue(board, level);
  const predicted = planPredictedCatalogue(board, level);
  const subjects = planSubjects(catalogue, predicted);
  const subject = selection.subject && subjects.some((entry) => entry.id === selection.subject) ? selection.subject : null;
  const details = subjectPlanDetails({
    board,
    level,
    tier,
    subject,
    subjectName: subjects.find((entry) => entry.id === subject)?.label,
    answers: selection.answers,
    catalogue,
    predicted,
  });
  const included = includedLineIds(details);
  const ids = [...included, ...selection.added, ...(selection.products ?? [])];
  return {
    lines: resolvePlanProducts(board, level, ids),
    subjects: subjects.map((entry) => entry.id),
    subjectLabels: Object.fromEntries(subjects.map((entry) => [entry.id, entry.label])),
    included,
    detailsMissing: Boolean(subject) && details.missing.length > 0,
    variants: variantCount(details),
  };
}

/* ---------- Subject-based plans (owner brief "Subject-Based Student Plans", 16 Dec 2026) ---------- */

export interface PlanSubject {
  /** The curriculum slug. */
  readonly id: string;
  /** "Mathematics 0580". */
  readonly label: string;
}

/** The subjects a plan can cover at a board and level: each one with a product of its own there, by name. */
export function planSubjects(catalogue: readonly PlanAddonCategory[], predicted: readonly PlanAddonProduct[]): readonly PlanSubject[] {
  const seen = new Map<string, string>();
  for (const product of [...catalogue.flatMap((category) => category.products), ...predicted]) if (!seen.has(product.subjectId)) seen.set(product.subjectId, product.subject);
  return [...seen].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label));
}

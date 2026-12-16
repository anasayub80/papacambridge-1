import type { BoardSlug } from "@/data/boards";
import { getProducts, getProductType, productConfiguration, type Product, type ProductType } from "@/data/products";
import {
  includedPackage,
  PLAN_PRODUCT_CATEGORIES,
  planSlots,
  PREDICTED_SLOT,
  type AddonSelection,
  type PlanAddonOffer,
  type PlanLevel,
  type PlanProductAddon,
  type StudentPlanTier,
} from "@/data/student-plans";
import { isPurchasable, valueText, variationValues, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import { isSimpleConfiguration, variationById } from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import { includedPredictedView, includedView, isBundleVariation, levelAllows, slotProduct, variationFacts, viewConfig } from "@/lib/plan-addon-view";

/*
 * The shop products a Student Plan's step 2 offers as add-ons (owner briefs, 16 Dec 2026): the board's
 * and level's own products, never another board's or level's, each with the shop's own options and
 * prices (`productConfiguration`). Plan coverage is read per variation (`planCover` in
 * data/student-plans.ts), never for a whole category. Solved Past Papers are offered as Topical,
 * Yearly, and Topical & Yearly solved, each the shop's one solved product with its type fixed. Nothing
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
export type PlanAddonCategoryId = Exclude<ProductType, "solved-papers" | "predicted-papers"> | "solved-topical" | "solved-yearly" | "solved-both";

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

/** The solved product's "Type" values, each its own category here. */
const SOLVED_SPLIT: readonly { readonly id: PlanAddonCategoryId; readonly type: string; readonly title: string; readonly description: string }[] = [
  { id: "solved-topical", type: "topical", title: "Topical Solved Past Papers", description: "Step-by-step solutions to past paper questions, grouped by syllabus topic." },
  { id: "solved-yearly", type: "yearly", title: "Yearly Solved Past Papers", description: "Step-by-step solutions to full past papers, year by year." },
  { id: "solved-both", type: "both", title: "Topical & Yearly Solved Past Papers", description: "Step-by-step solutions grouped both by syllabus topic and by year." },
];

const subjectLabel = (product: Product) => (product.subject.code ? `${product.subject.name} ${product.subject.code}` : product.subject.name);

function levelProducts(board: BoardSlug, level: PlanLevel, types: readonly ProductType[]): Product[] {
  return getProducts().filter((product) => product.board === board && product.qualification.slug === level.qualification && types.includes(product.type));
}

/** The solved type a variation has ("topical", "yearly", "both"), or null without a Type option. */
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
      const entries = ofType.map((product) => addonProduct(product, level, split.title, (config, variation) => solvedType(config, variation) === split.type));
      // Topical and Yearly solved are the plan benefits' own types, listed even before a price is set;
      // the combined type only where a product's confirmed options actually sell it.
      return { id: split.id, type, title: split.title, description: split.description, solvedType: split.type, products: listed(split.type === "both" ? entries.filter((entry) => entry.config) : entries) };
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
 * line it names, resolved, and whether the plan must have its included variant chosen.
 */
export function planAddonOffer(board: BoardSlug, level: PlanLevel, tier: StudentPlanTier, selection: AddonSelection): PlanAddonOffer {
  const catalogue = planAddonCatalogue(board, level);
  const predicted = planPredictedCatalogue(board, level);
  const subject = selection.subject ?? null;
  const implicit = planImplicitIncludes(tier, catalogue, predicted, subject);
  const ids = [...(selection.included ? [selection.included] : []), ...(selection.includes ?? []), ...implicit, ...selection.added, ...(selection.products ?? [])];
  const subjects = planSubjects(catalogue, predicted);
  return {
    lines: resolvePlanProducts(board, level, ids),
    subjects: subjects.map((entry) => entry.id),
    subjectLabels: Object.fromEntries(subjects.map((entry) => [entry.id, entry.label])),
    required: planRequiredSlots(tier, catalogue, predicted, subject),
    implicit,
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

/**
 * The included products the plan's subject must have set up before checkout: each the subject is sold
 * with options the plan allows and a price. One it isn't sold with (or whose options aren't confirmed)
 * can't be set up, so it isn't asked for; nothing is guessed in its place.
 */
export function planRequiredSlots(
  tier: StudentPlanTier,
  catalogue: readonly PlanAddonCategory[],
  predicted: readonly PlanAddonProduct[],
  subject: string | null,
): readonly string[] {
  if (!subject) return [];
  return planSlots(tier).flatMap((slot) => {
    if (slot.id === PREDICTED_SLOT) return predictedIncludable(predicted, tier, subject) ? [slot.id] : [];
    const product = slotProduct(catalogue, slot.id, subject);
    return product && slot.rule && includedView(product, slot.rule) ? [slot.id] : [];
  });
}

/**
 * The included products the subject offers exactly one option of: nothing to choose, so they count as
 * set up (never one picked from several). Line ids, for `PlanAddonOffer.implicit`.
 */
export function planImplicitIncludes(
  tier: StudentPlanTier,
  catalogue: readonly PlanAddonCategory[],
  predicted: readonly PlanAddonProduct[],
  subject: string | null,
): readonly string[] {
  if (!subject) return [];
  return planSlots(tier).flatMap((slot) => {
    const product = slot.id === PREDICTED_SLOT ? (predicted.find((entry) => entry.subjectId === subject) ?? null) : slotProduct(catalogue, slot.id, subject);
    if (!product?.config) return [];
    const view = slot.id === PREDICTED_SLOT ? includedPredictedView(product, tier) : slot.rule ? includedView(product, slot.rule) : null;
    const only = view?.variations.length === 1 ? view.variations[0]! : null;
    return only ? [lineIdFor(product.slug, only.id, isSimpleConfiguration(product.config))] : [];
  });
}

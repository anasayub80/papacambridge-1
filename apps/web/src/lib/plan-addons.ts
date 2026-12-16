import type { BoardSlug } from "@/data/boards";
import { getProducts, getProductType, productConfiguration, type Product, type ProductType } from "@/data/products";
import { PLAN_PRODUCT_CATEGORIES, type PlanLevel, type PlanProductAddon } from "@/data/student-plans";
import { isPurchasable, variationSummary, type ProductConfiguration } from "@/lib/commerce/configuration";
import { isSimpleConfiguration, variationById } from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";

/*
 * The shop products a Student Plan's step 2 offers as add-ons (owner brief, 16 Dec 2026): the board's
 * and level's own products in `PLAN_PRODUCT_CATEGORIES`, never another board's, each with the shop's
 * own options and prices (`productConfiguration`). Nothing is priced here: a product whose options
 * aren't confirmed has none (ordinary builds today), and fixture options carry sample prices.
 *
 * The plans page loads this module only when it is needed (a dynamic import), so the shop's catalogue
 * never weighs on the plan cards; the plan checkout reads it on the server.
 */

export interface PlanAddonProduct {
  readonly slug: string;
  readonly category: ProductType;
  /** "Mathematics 0580": what the student picks in a category. */
  readonly subject: string;
  /** "Mathematics 0580 Topical Past Papers". */
  readonly label: string;
  /** Its options and prices; null while they aren't confirmed (it can't be added). */
  readonly config: ProductConfiguration | null;
}

export interface PlanAddonCategory {
  readonly id: ProductType;
  readonly title: string;
  readonly products: readonly PlanAddonProduct[];
}

const subjectLabel = (product: Product) => (product.subject.code ? `${product.subject.name} ${product.subject.code}` : product.subject.name);

function levelProducts(board: BoardSlug, level: PlanLevel): Product[] {
  return getProducts().filter(
    (product) => product.board === board && product.qualification.slug === level.qualification && PLAN_PRODUCT_CATEGORIES.includes(product.type),
  );
}

function addonProduct(product: Product): PlanAddonProduct {
  const typeTitle = getProductType(product.type).title;
  return { slug: product.slug, category: product.type, subject: subjectLabel(product), label: `${subjectLabel(product)} ${typeTitle}`, config: productConfiguration(product.slug) };
}

/** The level's products by category, in the shop's order; a category with none is left out. */
export function planAddonCatalogue(board: BoardSlug, level: PlanLevel): readonly PlanAddonCategory[] {
  const products = levelProducts(board, level).map(addonProduct);
  return PLAN_PRODUCT_CATEGORIES.map((id) => ({
    id,
    title: getProductType(id).title,
    products: products.filter((product) => product.category === id).sort((a, b) => a.subject.localeCompare(b.subject)),
  })).filter((category) => category.products.length > 0);
}

/**
 * The priced add-on for one cart line id (`lineIdFor`), or null when it isn't the level's own product,
 * isn't offered with plans, or isn't one exact purchasable variation with a price. Never a guess.
 */
export function planAddonLine(products: readonly PlanAddonProduct[], id: string, board: BoardSlug, level: PlanLevel): PlanProductAddon | null {
  const [slug, variationId] = id.split("~");
  const product = products.find((entry) => entry.slug === slug);
  const config = product?.config;
  if (!product || !config) return null;
  const simple = isSimpleConfiguration(config);
  const variation = simple ? (config.variations.length === 1 ? config.variations[0] : undefined) : variationId ? variationById(config, variationId) : undefined;
  if (!variation || !isPurchasable(variation) || !variation.price || lineIdFor(slug!, variation.id, simple) !== id) return null;
  return {
    id,
    product: product.slug,
    category: product.category,
    board,
    qualification: level.qualification,
    label: product.label,
    detail: variationSummary(config, variation)
      .map((line) => line.value)
      .join(" · "),
    // The shop's prices are in cents; the plans' in dollars.
    price: { amount: variation.price.amount / 100, currency: variation.price.currency },
    ...(config.source.kind === "fixture" ? { sample: "Sample price (fixture)" } : {}),
  };
}

/** The add-ons for a set of line ids at a board and level: unknown or unpriced ids are dropped. */
export function resolvePlanProducts(board: BoardSlug, level: PlanLevel, ids: readonly string[]): readonly PlanProductAddon[] {
  if (!ids.length) return [];
  const products = levelProducts(board, level).map(addonProduct);
  return ids.flatMap((id) => {
    const line = planAddonLine(products, id, board, level);
    return line ? [line] : [];
  });
}

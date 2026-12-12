import type { BoardSlug } from "@/data/boards";
import type { SubjectGroupId } from "@/data/curriculum";
import type { ProductType } from "@/data/products";
import type { PrototypeCartItem } from "@/lib/cart-model";
import { routes } from "@/lib/routes";
import type { SavedItem } from "@/lib/wishlist";
import {
  isPurchasable,
  priceSummary,
  variationSummary,
  type Money,
  type PriceSummary,
  type ProductConfiguration,
  type SummaryLine,
  type Variation,
} from "./configuration";
import { fixedGroups, isSimpleConfiguration, selectionOf } from "./selection";

/*
 * The storefront's view of a study pack (storefront redesign, 12 Dec 2026; purchase options from
 * the board-specific variations work, same day): the plain data the product card, cover, buy box,
 * pairing section and cart suggestions read. Built by `toStoreProduct` (data/products.ts) on the
 * server or in the catalog, so the product page's client parts never load the catalog generator.
 *
 * Cards and suggestions get only the purchase summary; the product page and its pairing rows get
 * the whole configuration (`ConfiguredProduct`). Prices come only from variations; nothing here
 * computes one.
 */

export interface SimpleVariationRef {
  readonly id: string;
  readonly version: string;
  readonly price: Money;
  /** Facts every variation shares ("Edition: 2027 edition"), for the cart line. */
  readonly summary: readonly SummaryLine[];
}

export interface PurchaseSummary {
  /**
   * "configurable": options must be chosen on the product page; "simple": nothing to choose, it can
   * be added directly; "unavailable": nothing can be bought (no confirmed configuration, price or
   * stock).
   */
  readonly kind: "configurable" | "simple" | "unavailable";
  readonly price: PriceSummary;
  readonly simple?: SimpleVariationRef;
  readonly reason?: "no-configuration" | "no-price" | "not-available";
}

export interface StoreProduct {
  readonly slug: string;
  readonly type: ProductType;
  /** The category's title: "Predicted Papers". */
  readonly typeTitle: string;
  readonly title: string;
  readonly board: BoardSlug;
  readonly boardCode: string;
  readonly qualification: { readonly slug: string; readonly name: string };
  readonly subject: {
    readonly slug: string;
    readonly name: string;
    readonly code?: string;
    readonly aliasCodes?: readonly string[];
    readonly group: SubjectGroupId;
    /** The subject's name as a URL key, shared across boards and levels: "biology". */
    readonly key: string;
  };
  readonly purchase: PurchaseSummary;
  /** The starting price in minor units, for sorting; null when nothing has a confirmed price. */
  readonly price: number | null;
}

/** A pack with everything it sells (null: nothing confirmed, so it can't be bought). */
export interface ConfiguredProduct extends StoreProduct {
  readonly configuration: ProductConfiguration | null;
}

/** The purchase summary of a configuration (or of none). */
export function purchaseSummary(config: ProductConfiguration | null): PurchaseSummary {
  if (!config || config.variations.length === 0) return { kind: "unavailable", price: { kind: "none" }, reason: "no-configuration" };
  if (isSimpleConfiguration(config)) {
    const variation = config.variations[0]!;
    if (!isPurchasable(variation)) {
      return { kind: "unavailable", price: { kind: "none" }, reason: variation.price === null ? "no-price" : "not-available" };
    }
    const summary = fixedGroups(config).map(({ group, values }) => ({ groupId: group.id, label: group.label, value: values.map((v) => v.short ?? v.label).join(", ") }));
    return { kind: "simple", price: { kind: "exact", money: variation.price! }, simple: { id: variation.id, version: config.version, price: variation.price!, summary } };
  }
  const price = priceSummary(config);
  if (price.kind === "none") {
    // Options exist but nothing can be ordered: the page still shows them, the card doesn't ask.
    const reason = config.variations.every((variation) => variation.price === null) ? "no-price" : "not-available";
    return { kind: "unavailable", price, reason };
  }
  return { kind: "configurable", price };
}

/** "Mathematics 0580", or the name alone where the board has no code. */
export const subjectLabelOf = (product: { readonly subject: { readonly name: string; readonly code?: string } }) =>
  product.subject.code ? `${product.subject.name} ${product.subject.code}` : product.subject.name;

/** "IGCSE · Mathematics 0580": the cart's and wishlist's context line (unchanged from 1A.7). */
export const productContext = (product: StoreProduct) => `${product.qualification.name} · ${subjectLabelOf(product)}`;

/** Options must be chosen on the product page first: a card never adds such a pack. */
export const needsOptions = (product: Pick<StoreProduct, "purchase">) => product.purchase.kind === "configurable";

/** Something can be ordered: the pairing and the cart drawer only suggest such packs. */
export const isOrderable = (product: Pick<StoreProduct, "purchase">) =>
  product.purchase.kind !== "unavailable";

/** Cart line id: the product's slug when it has nothing to choose, else slug + variation (SKU). */
export function lineIdFor(productId: string, variationId: string, simple: boolean): string {
  return simple ? productId : `${productId}~${variationId}`;
}

/** The product a cart line belongs to (lines saved before variations use the slug as their id). */
export const lineProductId = (item: Pick<PrototypeCartItem, "id" | "productId">) => item.productId ?? item.id.split(/[~:]/)[0]!;

function baseLine(product: StoreProduct): Omit<PrototypeCartItem, "id"> {
  return {
    kind: "product",
    productId: product.slug,
    title: product.title,
    board: product.board,
    boardCode: product.boardCode,
    category: product.typeTitle,
    context: productContext(product),
    subject: product.subject.name,
    ...(product.subject.code ? { code: product.subject.code } : {}),
    href: routes.product(product.slug),
  };
}

const withSummary = (summary: readonly SummaryLine[]) =>
  summary.length ? { summary: summary.map(({ label, value }) => ({ label, value })), detail: summary.map((line) => line.value).join(" · ") } : {};

/**
 * The cart line for one exact variation: it keeps the variation id, the configuration version, the
 * chosen option ids, a readable summary and the price it was added at. Throws for a variation that
 * can't be bought (callers resolve and check first).
 */
export function configuredCartItem(product: StoreProduct, config: ProductConfiguration, variation: Variation): PrototypeCartItem {
  if (!isPurchasable(variation)) throw new Error(`${variation.id} can't be bought`);
  const simple = isSimpleConfiguration(config);
  return {
    id: lineIdFor(product.slug, variation.id, simple),
    ...baseLine(product),
    variationId: variation.id,
    configVersion: config.version,
    selection: selectionOf(config, variation),
    ...withSummary(variationSummary(config, variation)),
    price: variation.price!,
  };
}

/** The cart line for a pack with nothing to choose, from its summary (cards, cart suggestions). */
export function simpleCartItem(product: StoreProduct): PrototypeCartItem {
  const ref = product.purchase.simple;
  if (product.purchase.kind !== "simple" || !ref) throw new Error(`${product.slug} needs options or can't be bought`);
  return { id: product.slug, ...baseLine(product), variationId: ref.id, configVersion: ref.version, selection: {}, ...withSummary(ref.summary), price: ref.price };
}

/** The wishlist entry for a pack (the 1A.7 wishlist's shape): the product, never a configuration. */
export function productSavedItem(product: StoreProduct): SavedItem {
  return {
    id: product.slug,
    kind: "product",
    title: product.title,
    board: product.board,
    boardCode: product.boardCode,
    context: productContext(product),
    category: product.typeTitle,
    href: routes.product(product.slug),
    subject: product.subject.name,
    ...(product.subject.code ? { code: product.subject.code } : {}),
  };
}

/** Where "Choose options" leads: the pack's page, at its options. */
export const optionsHref = (product: Pick<StoreProduct, "slug">) => `${routes.product(product.slug)}#options`;

/** Where a cart line's "Edit options" leads: its page, reopened with that line's choices. */
export const editLineHref = (item: Pick<PrototypeCartItem, "id" | "productId">) =>
  `${routes.product(lineProductId(item))}?edit=${encodeURIComponent(item.id)}#options`;

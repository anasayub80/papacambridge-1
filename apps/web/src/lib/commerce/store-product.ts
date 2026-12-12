import type { BoardSlug } from "@/data/boards";
import type { SubjectGroupId } from "@/data/curriculum";
import type { ProductOption, ProductType } from "@/data/products";
import type { PrototypeCartItem } from "@/lib/cart-model";
import { routes } from "@/lib/routes";
import type { SavedItem } from "@/lib/wishlist";

/*
 * The storefront's view of a study pack (storefront redesign, 12 Dec 2026): the plain data the
 * product card, cover, buy box, pairing section and cart suggestions read. It is built from the
 * catalog fixtures by `toStoreProduct` (data/products.ts) on the server or in the catalog, so the
 * product page's client parts never load the catalog generator. Nothing here is a decided
 * commercial fact: `price` is null until the owner sets prices (PRODUCT §4).
 */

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
  /** Sample configuration: the papers a buyer picks. Empty when the pack has no choice. */
  readonly options: readonly ProductOption[];
  /** What the options are called: "Papers", "Components". */
  readonly optionsLabel: string;
  /** Not set: prices are not decided (PRODUCT §4), so every pack says "Price not set". */
  readonly price: null;
}

/** "Mathematics 0580", or the name alone where the board has no code. */
export const subjectLabelOf = (product: Pick<StoreProduct, "subject">) =>
  product.subject.code ? `${product.subject.name} ${product.subject.code}` : product.subject.name;

/** "IGCSE · Mathematics 0580": the cart's and wishlist's context line (unchanged from 1A.7). */
export const productContext = (product: StoreProduct) => `${product.qualification.name} · ${subjectLabelOf(product)}`;

/** Packs with paper options must be configured before they can be added: never pick papers for the buyer. */
export const needsOptions = (product: Pick<StoreProduct, "options">) => product.options.length > 0;

/** "All 4 papers" or "Paper 1, Paper 3", in the pack's option order; undefined without options. */
export function optionsDetail(product: StoreProduct, chosen: readonly string[]): string | undefined {
  if (product.options.length === 0) return undefined;
  const picked = product.options.filter((option) => chosen.includes(option.value));
  if (picked.length === 0) return undefined;
  if (picked.length === product.options.length) return `All ${picked.length} ${product.optionsLabel.toLowerCase()}`;
  return picked.map((option) => option.label).join(", ");
}

/** Only values the pack offers, in its order, without duplicates. */
export function validChoice(product: StoreProduct, chosen: readonly string[]): string[] {
  return product.options.filter((option) => chosen.includes(option.value)).map((option) => option.value);
}

/** True when the pack can go into the cart as chosen: no options, or at least one valid one. */
export const isConfigured = (product: StoreProduct, chosen: readonly string[]) =>
  !needsOptions(product) || validChoice(product, chosen).length > 0;

/**
 * The cart line for a pack, in the shape the 1A.7 cart already stores (same id, so adding again
 * updates the line). Throws for an incomplete configuration: callers check `isConfigured` first.
 */
export function productCartItem(product: StoreProduct, chosen: readonly string[] = []): PrototypeCartItem {
  const options = validChoice(product, chosen);
  if (needsOptions(product) && options.length === 0) throw new Error(`Choose ${product.optionsLabel.toLowerCase()} for ${product.slug} first`);
  const detail = optionsDetail(product, options);
  return {
    id: product.slug,
    kind: "product",
    title: product.title,
    board: product.board,
    boardCode: product.boardCode,
    category: product.typeTitle,
    context: productContext(product),
    subject: product.subject.name,
    ...(product.subject.code ? { code: product.subject.code } : {}),
    href: routes.product(product.slug),
    ...(detail ? { detail, options, optionsLabel: product.optionsLabel } : {}),
  };
}

/** The wishlist entry for a pack (the 1A.7 wishlist's shape). */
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

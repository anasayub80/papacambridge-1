/*
 * Yearly Solved Past Papers and Topical Solved Past Papers: two independent products, each its own
 * product type, catalogue category, product pages and cover (owner brief "Remove Solved Past Papers as
 * a parent product category", 18 Dec 2026). Until then they were one product, Solved Past Papers, with a
 * Type option (Yearly solved or Topical solved). That parent's name and ids live only here: addresses,
 * saved items and plan links that name it are read as the product it became, and it is shown nowhere.
 *
 * Each product keeps its type's options and prices. Its variation ids are the old ones (the old Type's
 * value is part of each product's SKU: `…-sol-yearly-y3-…`), so a saved cart line, an owned item or a
 * plan link keeps naming the same variation and only its product changes.
 *
 * Where an old item doesn't say its type (a wishlist entry, which saves the product and never its
 * options; an address without `?type=`; a line saved before variations), it becomes Yearly Solved Past
 * Papers: the first value of the old Type option, and the product that keeps the parent's cover colour.
 */

export const YEARLY_SOLVED_ID = "yearly-solved-papers";
export const TOPICAL_SOLVED_ID = "topical-solved-papers";
export const YEARLY_SOLVED_TITLE = "Yearly Solved Past Papers";
export const TOPICAL_SOLVED_TITLE = "Topical Solved Past Papers";

export type SolvedProductId = typeof YEARLY_SOLVED_ID | typeof TOPICAL_SOLVED_ID;

/** The old Type option's values, each the product it became. */
const FORMER_TYPES = {
  yearly: { id: YEARLY_SOLVED_ID, title: YEARLY_SOLVED_TITLE },
  topical: { id: TOPICAL_SOLVED_ID, title: TOPICAL_SOLVED_TITLE },
} as const;
type FormerType = keyof typeof FORMER_TYPES;

/** An old item whose type is unknown becomes this one (see above). */
const DEFAULT_TYPE: FormerType = "yearly";

/**
 * The part of each product's SKU after the subject: the old product's "sol" and the old Type's value, so
 * every variation id stays what it was (data/product-configuration-fixtures.ts builds them).
 */
export const SOLVED_SKU: Readonly<Record<SolvedProductId, string>> = {
  [YEARLY_SOLVED_ID]: "sol-yearly",
  [TOPICAL_SOLVED_ID]: "sol-topical",
};

/** The parent's old product type, `/products?type=` value and product URL ending. */
export const FORMER_SOLVED_ID = "solved-papers";
const FORMER_TITLE = "Solved Past Papers";

const isFormerType = (value: unknown): value is FormerType => value === "yearly" || value === "topical";

/** An old Solved Past Papers slug (`…-solved-papers`), never one of today's two (`…-yearly-solved-papers`). */
function isFormerSlug(slug: string): boolean {
  return slug.endsWith(`-${FORMER_SOLVED_ID}`) && !slug.endsWith(`-${YEARLY_SOLVED_ID}`) && !slug.endsWith(`-${TOPICAL_SOLVED_ID}`);
}

/** The old type a variation id names (`…-sol-topical-y3-…`), or null. */
function typeOfVariation(variationId: string | undefined): FormerType | null {
  const found = variationId?.match(/-sol-(yearly|topical)(?=-|$)/)?.[1];
  return isFormerType(found) ? found : null;
}

const typeOf = (selection: Readonly<Record<string, readonly string[]>> | undefined, variationId: string | undefined): FormerType => {
  const chosen = selection?.type;
  if (chosen?.length === 1 && isFormerType(chosen[0])) return chosen[0];
  return typeOfVariation(variationId) ?? DEFAULT_TYPE;
};

const moveSlug = (slug: string, type: FormerType) => `${slug.slice(0, -FORMER_SOLVED_ID.length)}${FORMER_TYPES[type].id}`;

/**
 * An old cart line id, owned item or product slug (`…-solved-papers` or `…-solved-papers~{variation}`) as
 * today's; anything else unchanged.
 */
export function currentSolvedLineId(id: string): string {
  const [slug = "", ...rest] = id.split("~");
  if (!isFormerSlug(slug)) return id;
  const variation = rest.join("~") || undefined;
  return [moveSlug(slug, typeOf(undefined, variation)), ...rest].join("~");
}

interface SavedLike {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly href?: string;
  readonly productId?: string;
  readonly variationId?: string;
  readonly selection?: Readonly<Record<string, readonly string[]>>;
  readonly summary?: readonly { readonly label: string; readonly value: string }[];
  readonly detail?: string;
}

/** The old Type option as a line's summary and detail named it. */
const TYPE_LABEL = "Type";
const TYPE_VALUES = /^(Yearly solved|Topical solved)( · |$)/;

/**
 * A cart line or wishlist entry saved for the old Solved Past Papers, as the product it became: id,
 * product, address, title and category, and its chosen options without the Type. Anything else unchanged.
 */
export function withCurrentSolvedProduct<T extends SavedLike>(item: T): T {
  const slug = item.productId ?? item.id.split(/[~:]/)[0] ?? "";
  if (!isFormerSlug(slug)) return item;
  const variation = item.variationId ?? item.id.split("~")[1];
  const type = typeOf(item.selection, variation);
  const next = moveSlug(slug, type);
  const { title } = FORMER_TYPES[type];
  const replaceSlug = (value: string) => value.split(slug).join(next);
  const selection = item.selection ? Object.fromEntries(Object.entries(item.selection).filter(([group]) => group !== "type")) : undefined;
  const summary = item.summary?.filter((line) => line.label !== TYPE_LABEL);
  const detail = summary ? summary.map((line) => line.value).join(" · ") : item.detail?.replace(TYPE_VALUES, "");
  return {
    ...item,
    id: replaceSlug(item.id),
    title: item.title.replace(new RegExp(`(?<!(Yearly|Topical) )${FORMER_TITLE}`), title),
    category: item.category === FORMER_TITLE ? title : item.category,
    ...(item.href !== undefined ? { href: replaceSlug(item.href) } : {}),
    ...(item.productId !== undefined ? { productId: next } : {}),
    ...(selection ? { selection } : {}),
    ...(summary ? { summary } : {}),
    ...(detail !== undefined && item.detail !== undefined ? { detail } : {}),
  };
}

type Query = Readonly<Record<string, string | string[] | undefined>>;

const withQuery = (path: string, query: Query, replace: Readonly<Record<string, string>> = {}, drop: readonly string[] = []) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (drop.includes(key)) continue;
    for (const one of typeof value === "string" ? [value] : (value ?? [])) params.append(key, replace[key] ?? one);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
};

/** `?type=` from before the split (`solved-papers`) as today's category: Yearly Solved Past Papers. */
export function currentSolvedSection(raw: string | null | undefined): SolvedProductId | undefined {
  return raw === FORMER_SOLVED_ID ? FORMER_TYPES[DEFAULT_TYPE].id : undefined;
}

/** Where an old shop address (`/products?type=solved-papers`) now is, keeping its other filters; null for any other. */
export function currentSolvedCatalogAddress(query: Query): string | null {
  const next = currentSolvedSection(typeof query.type === "string" ? query.type : undefined);
  return next ? withQuery("/products", query, { type: next }) : null;
}

/**
 * Where an old product address (`/products/…-solved-papers`) now is: the product its `?edit=` cart line
 * names (the line is in that product's cart), else the one its `?type=` (yearly or topical) names, else
 * Yearly Solved Past Papers. The `type` parameter goes (the new products have no Type), `edit` names the
 * line as the cart now holds it, and every other parameter stays. Null for any other address.
 */
export function currentSolvedProductAddress(slug: string, query: Query): string | null {
  if (!isFormerSlug(slug)) return null;
  const edit = typeof query.edit === "string" ? query.edit : undefined;
  const asked = typeof query.type === "string" && isFormerType(query.type) ? query.type : null;
  const type = typeOfVariation(edit?.startsWith(`${slug}~`) ? edit.split("~")[1] : undefined) ?? asked ?? DEFAULT_TYPE;
  const next = moveSlug(slug, type);
  return withQuery(`/products/${next}`, query, edit ? { edit: currentSolvedLineId(edit) } : {}, ["type"]);
}

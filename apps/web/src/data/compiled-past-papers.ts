/*
 * The compiled product's one official name and URL id (owner decision, 15 Dec 2026): a subject's
 * question papers and mark schemes across years and series, in one product. It was also called
 * Compiled Yearly Papers, Yearly Past Papers and Unsolved Past Papers. Those names live only here:
 * search still finds them, and addresses and saved items from before the rename are read as today's.
 *
 * Ordinary past-paper browsing (read online, year by year) keeps its own name, "Past papers", and
 * Yearly Solved, Topical Solved, Topical and Predicted Papers keep theirs.
 */

/** The product type, the catalogue category's `/products?type=` value and every product URL's ending. */
export const COMPILED_PAST_PAPERS_ID = "compiled-past-papers";

export const COMPILED_PAST_PAPERS_TITLE = "Compiled Past Papers";

/** Earlier names of the same product: never shown; a search that uses one still finds it. */
export const COMPILED_PAST_PAPERS_FORMER_NAMES: readonly string[] = [
  "Compiled Yearly Papers",
  "Compiled Yearly Past Papers",
  "Yearly Past Papers",
  "Unsolved Past Papers",
];

/** Earlier `/products?type=` values for the category: the old product type and the old category id. */
export const FORMER_COMPILED_TYPE_IDS: readonly string[] = ["compiled-yearly", "past-papers"];

/** The earlier names' own words, also read as today's in a shop search ("unsolved past papers" → compiled). */
const FORMER_WORDS: Readonly<Record<string, string>> = { unsolved: "compiled", yearly: "compiled" };

/**
 * What one lower-case search word may match: the word itself and, for an earlier word of the name,
 * today's. "Yearly" still finds Compiled Past Papers, and now Yearly Solved Past Papers by its own name.
 */
export const searchWordForms = (word: string): readonly string[] => (FORMER_WORDS[word] ? [word, FORMER_WORDS[word]] : [word]);

/** The old product URL ending, at the end of a slug or before a cart line's `~` variation or a query. */
const FORMER_SLUG_ENDING = /-compiled-yearly(?=$|[~:?#/])/;
const FORMER_TITLE = /Compiled Yearly Papers/g;

/** A product slug, cart line id or product address from before the rename, as today's; anything else unchanged. */
export function currentProductSlug(value: string): string {
  return value.replace(FORMER_SLUG_ENDING, `-${COMPILED_PAST_PAPERS_ID}`);
}

/** A product title or category saved before the rename, as today's. */
export function currentProductName(text: string): string {
  return text.replace(FORMER_TITLE, COMPILED_PAST_PAPERS_TITLE);
}

/** A saved cart line or wishlist entry from before the rename, with today's ids, address and names. */
export function withCurrentProductNames<T extends { readonly id: string; readonly title: string; readonly category: string; readonly href?: string; readonly productId?: string }>(
  item: T,
): T {
  const next = {
    ...item,
    id: currentProductSlug(item.id),
    title: currentProductName(item.title),
    category: currentProductName(item.category),
    ...(item.href !== undefined ? { href: currentProductSlug(item.href) } : {}),
    ...(item.productId !== undefined ? { productId: currentProductSlug(item.productId) } : {}),
  };
  const changed = (Object.keys(next) as (keyof T)[]).some((key) => next[key] !== item[key]);
  return changed ? next : item;
}

type Query = Readonly<Record<string, string | string[] | undefined>>;

const withQuery = (path: string, query: Query, replace: Readonly<Record<string, string>> = {}) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    for (const one of typeof value === "string" ? [value] : (value ?? [])) params.append(key, replace[key] ?? one);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
};

/** Where an old shop address (`/products?type=past-papers` or `compiled-yearly`) now is, keeping its other filters; null for any other. */
export function currentCatalogAddress(query: Query): string | null {
  const { type } = query;
  if (typeof type !== "string" || !FORMER_COMPILED_TYPE_IDS.includes(type)) return null;
  return withQuery("/products", query, { type: COMPILED_PAST_PAPERS_ID });
}

/** Where an old product address (`/products/…-compiled-yearly`) now is, keeping its query; null for any other. */
export function currentProductAddress(slug: string, query: Query): string | null {
  const current = currentProductSlug(slug);
  return current === slug ? null : withQuery(`/products/${current}`, query);
}

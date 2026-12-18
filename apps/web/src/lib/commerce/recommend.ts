import type { ProductType } from "@/data/products";

/*
 * Product recommendations (storefront redesign, 12 Dec 2026): one deterministic rule set for the
 * product page's "Complete your revision" pairing, its related products and the cart drawer's
 * suggestions. No AI, no popularity, sales or personal data: only the products' own metadata
 * (board, qualification, subject syllabus, subject group and category), plus what the shopper has
 * already chosen (the cart) or owns (sample ownership), which are only ever used to leave things
 * out. Pure functions: presentation lives in components/store/.
 *
 * Priority (owner brief):
 *  1. Same syllabus (same board, qualification and subject), another category, in the order of
 *     `COMPLEMENTS` below.
 *  2. Same board and qualification, same subject group, same category (e.g. Additional
 *     Mathematics 0606 next to Mathematics 0580). Used only to fill related products.
 *  3. Other subjects only when the shopper chose them: the cart drawer suggests complements of each
 *     subject already in the cart, and never anything else.
 * When nothing qualifies the result is empty and the section is hidden; it is never filled with
 * other products.
 */

/** What the rules read. `StoreProduct` and the catalog's `Product` both satisfy it. */
export interface Recommendable {
  readonly slug: string;
  readonly type: ProductType;
  readonly board: string;
  readonly qualification: { readonly slug: string };
  readonly subject: { readonly slug: string; readonly group: string };
}

/**
 * Which categories complement each category, most useful first. An editorial, reversible default
 * (not data about what customers buy): predicted papers pair with worked solutions and topic
 * practice; notes pair with topic practice; and so on. Since Yearly and Topical Solved Past Papers became two
 * products (18 Dec 2026), each category takes the one that fits it where Solved Past Papers stood (whole papers:
 * Yearly; topics: Topical) and the other last, so its suggestions are otherwise as they were; each solved
 * product suggests the other first.
 */
export const COMPLEMENTS: Readonly<Record<ProductType, readonly ProductType[]>> = {
  "predicted-papers": ["yearly-solved-papers", "topical-papers", "practice-papers", "compiled-past-papers", "notes-and-books", "topical-solved-papers"],
  "yearly-solved-papers": ["topical-solved-papers", "topical-papers", "predicted-papers", "practice-papers", "notes-and-books", "compiled-past-papers"],
  "topical-solved-papers": ["yearly-solved-papers", "topical-papers", "predicted-papers", "practice-papers", "notes-and-books", "compiled-past-papers"],
  "topical-papers": ["topical-solved-papers", "notes-and-books", "predicted-papers", "practice-papers", "compiled-past-papers", "yearly-solved-papers"],
  "practice-papers": ["yearly-solved-papers", "predicted-papers", "topical-papers", "notes-and-books", "compiled-past-papers", "topical-solved-papers"],
  "compiled-past-papers": ["yearly-solved-papers", "topical-papers", "predicted-papers", "practice-papers", "notes-and-books", "topical-solved-papers"],
  "notes-and-books": ["topical-papers", "topical-solved-papers", "predicted-papers", "practice-papers", "compiled-past-papers", "yearly-solved-papers"],
};

export interface RecommendOptions<T> {
  /** Slugs to leave out: products in the cart, owned products, products already shown. */
  readonly exclude?: Iterable<string>;
  /** Unavailable products are never recommended. Every sample product is listed today. */
  readonly isAvailable?: (product: T) => boolean;
  readonly limit?: number;
}

/** The same syllabus: board, qualification and subject (the subject slug carries the code). */
export const sameSyllabus = (a: Recommendable, b: Recommendable) =>
  a.board === b.board && a.qualification.slug === b.qualification.slug && a.subject.slug === b.subject.slug;

const sameQualification = (a: Recommendable, b: Recommendable) =>
  a.board === b.board && a.qualification.slug === b.qualification.slug;

function keep<T extends Recommendable>(current: T, options: RecommendOptions<T>) {
  const excluded = new Set(options.exclude ?? []);
  excluded.add(current.slug);
  const available = options.isAvailable ?? (() => true);
  return (product: T) => {
    if (excluded.has(product.slug) || !available(product)) return false;
    excluded.add(product.slug); // never the same product twice
    return true;
  };
}

/** Tier 1: other categories for the same syllabus, in `COMPLEMENTS` order. */
export function complementsFor<T extends Recommendable>(current: T, catalog: readonly T[], options: RecommendOptions<T> = {}): T[] {
  const order = COMPLEMENTS[current.type];
  const ok = keep(current, options);
  const result = catalog
    .filter((product) => sameSyllabus(product, current) && product.type !== current.type)
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
    .filter(ok);
  return options.limit === undefined ? result : result.slice(0, options.limit);
}

/** Tier 2: the same category for other syllabuses in the same board, qualification and subject group. */
export function relatedSyllabusesFor<T extends Recommendable>(current: T, catalog: readonly T[], options: RecommendOptions<T> = {}): T[] {
  const ok = keep(current, options);
  const result = catalog.filter(
    (product) =>
      sameQualification(product, current) &&
      product.subject.group === current.subject.group &&
      product.subject.slug !== current.subject.slug &&
      product.type === current.type &&
      ok(product),
  );
  return options.limit === undefined ? result : result.slice(0, options.limit);
}

export interface ProductPageRecommendations<T> {
  /** "Complete your revision": tier 1 only, and only packs that can be ordered (`isPairable`). */
  readonly pair: T[];
  /** Related products: the rest of tier 1, then tier 2, never repeating the pairing. */
  readonly related: T[];
  /** True when every related product is for the same syllabus (heading "More for …"). */
  readonly relatedSameSyllabus: boolean;
}

/** Everything the product page recommends, worked out once so the two sections never repeat. */
export function productPageRecommendations<T extends Recommendable>(
  current: T,
  catalog: readonly T[],
  {
    exclude = [],
    isAvailable,
    isPairable,
    pairLimit = 3,
    relatedLimit = 4,
  }: Omit<RecommendOptions<T>, "limit"> & {
    /** Packs that can be added from the pairing (a price and stock); the others may still be related. */
    isPairable?: (product: T) => boolean;
    pairLimit?: number;
    relatedLimit?: number;
  } = {},
): ProductPageRecommendations<T> {
  const base = { exclude: [...exclude], ...(isAvailable ? { isAvailable } : {}) };
  const tier1 = complementsFor(current, catalog, base);
  const pair = (isPairable ? tier1.filter(isPairable) : tier1).slice(0, pairLimit);
  const sameSubject = tier1.filter((product) => !pair.includes(product)).slice(0, relatedLimit);
  const fill = relatedSyllabusesFor(current, catalog, {
    ...base,
    exclude: [...base.exclude, ...pair.map((p) => p.slug), ...sameSubject.map((p) => p.slug)],
    limit: relatedLimit - sameSubject.length,
  });
  return { pair, related: [...sameSubject, ...fill], relatedSameSyllabus: fill.length === 0 };
}

/**
 * The products a page may ever recommend for `current` (tiers 1 and 2, before any exclusion), so
 * the server can hand the client a short list instead of the catalog. Running
 * `productPageRecommendations` on this list or on the whole catalog gives the same result.
 */
export function recommendationPool<T extends Recommendable>(current: T, catalog: readonly T[]): T[] {
  return [...complementsFor(current, catalog), ...relatedSyllabusesFor(current, catalog)];
}

/**
 * Cart suggestions: complements of the packs already in the cart (tier 3: only subjects the
 * shopper chose), newest line first and one per line in turn, so two subjects share the space.
 * Leaves out everything in the cart and anything owned.
 */
export function cartRecommendations<T extends Recommendable>(
  cartIds: readonly string[],
  catalog: readonly T[],
  { exclude = [], isAvailable, limit = 3 }: RecommendOptions<T> = {},
): T[] {
  const bySlug = new Map(catalog.map((product) => [product.slug, product]));
  const inCart = [...new Set(cartIds)].map((id) => bySlug.get(id)).filter((p): p is T => p !== undefined).reverse();
  const skip = new Set([...cartIds, ...exclude]);
  const lists = inCart.map((product) =>
    complementsFor(product, catalog, { exclude: skip, ...(isAvailable ? { isAvailable } : {}) }),
  );
  const result: T[] = [];
  const seen = new Set<string>();
  for (let round = 0; result.length < limit && lists.some((list) => list.length > round); round++) {
    for (const list of lists) {
      const next = list[round];
      if (!next || seen.has(next.slug)) continue;
      seen.add(next.slug);
      result.push(next);
      if (result.length === limit) break;
    }
  }
  return result;
}

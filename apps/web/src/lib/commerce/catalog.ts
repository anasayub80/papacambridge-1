import { EXAM_BOARDS, isBoardSlug, type BoardSlug } from "@/data/boards";
import { searchWordForms } from "@/data/compiled-past-papers";
import { notesSearchWordForms } from "@/data/revision-notes-product";
import { CATALOG_SECTIONS, readSection, sectionOf, type SectionId } from "@/data/resource-catalog";
import type { StoreProduct } from "./store-product";

/*
 * The shop catalog's query (storefront redesign, 12 Dec 2026): what `/products` keeps in its URL
 * (category, board, qualification, subject, syllabus code, search, sort), how it filters and sorts,
 * and the counts beside each filter. Pure, so a shared link, a refresh and Back give the same list.
 * The category is a catalogue section (data/resource-catalog.ts, owner brief of 14 Dec 2026): Compiled
 * Past Papers, Yearly and Topical Solved Past Papers, Topical Past Papers, then the other products.
 *
 * Filters exist only for facts the catalog holds. There is no exam session, format or price data
 * yet, so there are no such filters, and the price sorts appear only once a product has a price.
 */

export type CatalogSort = "recommended" | "name-asc" | "name-desc" | "price-asc" | "price-desc";

export interface CatalogQuery {
  /** The catalogue section (`?type=`): one of the main categories or another product's section. */
  readonly type?: SectionId;
  readonly board?: BoardSlug;
  readonly qualification?: string;
  /** Subject name key ("biology"): the same subject at every board and level. */
  readonly subject?: string;
  /** One syllabus code ("0610"); its alias codes match too. */
  readonly code?: string;
  readonly q?: string;
  readonly sort: CatalogSort;
}

export type CatalogFilterKey = "type" | "board" | "qualification" | "subject" | "code" | "q";

const SORT_LABELS: Readonly<Record<CatalogSort, string>> = {
  recommended: "Recommended",
  "name-asc": "Name: A to Z",
  "name-desc": "Name: Z to A",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
};

/** Anything with a title and a price in minor units (or none yet). Packs have no prices today. */
interface Sortable {
  readonly title: string;
  readonly price: number | null;
}

export const hasPrices = (products: readonly Sortable[]) => products.some((product) => product.price !== null);

/** Sorts on offer. "Recommended" is the catalog's own order (board, level, subject, category), not a ranking. */
export function catalogSorts(products: readonly Sortable[]): { value: CatalogSort; label: string }[] {
  const sorts: CatalogSort[] = ["recommended", "name-asc", "name-desc"];
  if (hasPrices(products)) sorts.push("price-asc", "price-desc");
  return sorts.map((value) => ({ value, label: SORT_LABELS[value] }));
}

const codesOf = (product: StoreProduct) => [product.subject.code, ...(product.subject.aliasCodes ?? [])].filter(Boolean) as string[];

/** Reads and cleans the URL: unknown or impossible values are dropped, never shown as an empty list. */
export function readCatalogQuery(params: { get(name: string): string | null }, products: readonly StoreProduct[]): CatalogQuery {
  const type = readSection(params.get("type"));
  const board = params.get("board");
  const qualification = params.get("qualification");
  const subject = params.get("subject");
  const code = params.get("code")?.trim();
  const q = params.get("q")?.trim().slice(0, 80);
  const sort = params.get("sort");
  const boardOk = isBoardSlug(board) ? board : undefined;
  const qualificationOk =
    boardOk && qualification && products.some((p) => p.board === boardOk && p.qualification.slug === qualification) ? qualification : undefined;
  const subjectOk = subject && products.some((p) => p.subject.key === subject) ? subject : undefined;
  const codeOk = code && products.some((p) => codesOf(p).includes(code)) ? code : undefined;
  const sortOk = catalogSorts(products).some((option) => option.value === sort) ? (sort as CatalogSort) : "recommended";
  return {
    ...(type ? { type } : {}),
    ...(boardOk ? { board: boardOk } : {}),
    ...(qualificationOk ? { qualification: qualificationOk } : {}),
    ...(subjectOk ? { subject: subjectOk } : {}),
    ...(codeOk ? { code: codeOk } : {}),
    ...(q ? { q } : {}),
    sort: sortOk,
  };
}

/** The query as URL parameters (null removes one). */
export function catalogParams(query: CatalogQuery): Record<string, string | null> {
  return {
    type: query.type ?? null,
    board: query.board ?? null,
    qualification: query.qualification ?? null,
    subject: query.subject ?? null,
    code: query.code ?? null,
    q: query.q?.trim() || null,
    sort: query.sort === "recommended" ? null : query.sort,
  };
}

/**
 * Applies a change and keeps the query consistent: a qualification belongs to one board, and a
 * syllabus code to one subject, so changing the board clears the qualification and code, and
 * changing the qualification or subject clears the code.
 */
export function changeQuery(query: CatalogQuery, patch: Partial<Omit<CatalogQuery, "sort">> & { sort?: CatalogSort }): CatalogQuery {
  const next: Record<string, unknown> = { ...query, ...patch };
  if ("board" in patch && patch.board !== query.board) {
    delete next.qualification;
    delete next.code;
  }
  if ("qualification" in patch && patch.qualification !== query.qualification) delete next.code;
  if ("subject" in patch && patch.subject !== query.subject) delete next.code;
  for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === "") delete next[key];
  return next as unknown as CatalogQuery;
}

const searchText = new WeakMap<StoreProduct, string>();
function haystack(product: StoreProduct): string {
  let text = searchText.get(product);
  if (text === undefined) {
    text = [product.title, product.typeTitle, product.boardCode, product.qualification.name, product.subject.name, ...codesOf(product)]
      .join(" ")
      .toLowerCase();
    // "Maths" is how most students write it; "math" already matches "mathematics".
    if (text.includes("mathematics")) text += " maths";
    searchText.set(product, text);
  }
  return text;
}

/**
 * Every word of the search must appear in the pack's title, category, board, level, subject or codes.
 * Compiled Past Papers' earlier words ("unsolved", "yearly") also find it (`searchWordForms`), and Revision
 * Notes' ("premium", "books") find Revision Notes (`notesSearchWordForms`).
 */
export function matchesSearch(product: StoreProduct, q: string | undefined): boolean {
  const words = q?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
  if (words.length === 0) return true;
  const text = haystack(product);
  return words.every((word) => [...searchWordForms(word), ...notesSearchWordForms(word)].some((form) => text.includes(form)));
}

/** Products matching the query, ignoring the filters named in `ignore` (for facet counts). */
export function filterCatalog(products: readonly StoreProduct[], query: CatalogQuery, ignore: readonly CatalogFilterKey[] = []): StoreProduct[] {
  const use = (key: CatalogFilterKey) => !ignore.includes(key);
  return products.filter(
    (p) =>
      (!use("type") || !query.type || sectionOf(p.type).id === query.type) &&
      (!use("board") || !query.board || p.board === query.board) &&
      (!use("qualification") || !query.qualification || p.qualification.slug === query.qualification) &&
      (!use("subject") || !query.subject || p.subject.key === query.subject) &&
      (!use("code") || !query.code || codesOf(p).includes(query.code)) &&
      (!use("q") || matchesSearch(p, query.q)),
  );
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Sorted copy. Ties keep the catalog order, so the result is stable. Products without a price sort last. */
export function sortCatalog<T extends Sortable>(products: readonly T[], sort: CatalogSort): T[] {
  const indexed = products.map((product, index) => ({ product, index }));
  const byName = (a: T, b: T) => collator.compare(a.title, b.title);
  const byPrice = (a: T, b: T) =>
    a.price === null ? (b.price === null ? 0 : 1) : b.price === null ? -1 : a.price - b.price;
  const compare: Record<CatalogSort, (a: T, b: T) => number> = {
    recommended: () => 0,
    "name-asc": byName,
    "name-desc": (a, b) => byName(b, a),
    "price-asc": byPrice,
    "price-desc": (a, b) => (a.price === null || b.price === null ? byPrice(a, b) : b.price - a.price),
  };
  return indexed.sort((a, b) => compare[sort](a.product, b.product) || a.index - b.index).map((entry) => entry.product);
}

export interface FacetOption<V extends string = string> {
  readonly value: V;
  readonly label: string;
  readonly count: number;
}

function countBy<V extends string>(products: readonly StoreProduct[], key: (p: StoreProduct) => V | undefined): Map<V, number> {
  const counts = new Map<V, number>();
  for (const product of products) {
    const value = key(product);
    if (value !== undefined) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

export interface CatalogFacets {
  /** Every catalogue section with its count (a section may show 0 so the row never jumps). */
  readonly types: FacetOption<SectionId>[];
  readonly allTypes: number;
  readonly boards: FacetOption<BoardSlug>[];
  /** The chosen board's qualifications; empty until a board is chosen. */
  readonly qualifications: FacetOption[];
  readonly subjects: FacetOption[];
  readonly codes: FacetOption[];
}

/** The options and counts beside each filter, each counted with the other filters applied. */
export function catalogFacets(products: readonly StoreProduct[], query: CatalogQuery): CatalogFacets {
  const forTypes = filterCatalog(products, query, ["type"]);
  const typeCounts = countBy(forTypes, (p) => sectionOf(p.type).id);
  const boardCounts = countBy(filterCatalog(products, query, ["board", "qualification", "code"]), (p) => p.board);
  const qualificationScope = query.board ? filterCatalog(products, query, ["qualification", "code"]) : [];
  const qualificationCounts = countBy(qualificationScope, (p) => p.qualification.slug);
  const qualificationNames = new Map(qualificationScope.map((p) => [p.qualification.slug, p.qualification.name]));
  const subjectScope = filterCatalog(products, query, ["subject", "code"]);
  const subjectCounts = countBy(subjectScope, (p) => p.subject.key);
  const subjectNames = new Map(subjectScope.map((p) => [p.subject.key, p.subject.name]));
  const codeScope = filterCatalog(products, query, ["code"]);
  const codeCounts = countBy(codeScope, (p) => p.subject.code);
  const codeNames = new Map(codeScope.filter((p) => p.subject.code).map((p) => [p.subject.code!, `${p.subject.code} · ${p.subject.name}`]));
  return {
    types: CATALOG_SECTIONS.map((section) => ({ value: section.id, label: section.title, count: typeCounts.get(section.id) ?? 0 })),
    allTypes: forTypes.length,
    // A board with no sample packs is listed only while it is chosen (from a board page link), so the
    // filter shows what was asked for and the empty state can say so.
    boards: EXAM_BOARDS.filter((board) => board.slug === query.board || products.some((p) => p.board === board.slug)).map((board) => ({
      value: board.slug,
      label: board.code,
      count: boardCounts.get(board.slug) ?? 0,
    })),
    qualifications: [...qualificationCounts].map(([value, count]) => ({ value, label: qualificationNames.get(value)!, count })),
    subjects: [...subjectCounts]
      .map(([value, count]) => ({ value, label: subjectNames.get(value)!, count }))
      .sort((a, b) => collator.compare(a.label, b.label)),
    codes: [...codeCounts]
      .map(([value, count]) => ({ value, label: codeNames.get(value)!, count }))
      .sort((a, b) => collator.compare(a.value, b.value)),
  };
}

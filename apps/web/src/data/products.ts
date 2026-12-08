import { EXAM_BOARDS, type BoardSlug } from "./boards";
import { getQualifications, getSubjects, type Qualification, type Subject } from "./curriculum";
import { getPastPapers, SAMPLE_YEARS } from "./past-papers";
import { EXISTING_PRODUCT_CATEGORIES } from "./synthetic-catalog";
import { getTopics } from "./topics";

/**
 * Synthetic product catalog for the Phase 1A.4 prototype (catalog, product page, cart).
 *
 * Products are generated from the sample subjects that list study packs. Nothing here is real
 * inventory: price, format, delivery and availability are deliberately unknown (`null`) because
 * PRODUCT.md leaves them open, and the pages show them as "not set". The paper options are a
 * labelled sample of how a pack could be configured, not a decided product structure.
 */

export type ProductType =
  | "predicted-papers"
  | "solved-papers"
  | "topical-papers"
  | "practice-papers"
  | "compiled-yearly"
  | "notes-and-books";

const PRODUCT_TYPE_IDS: readonly ProductType[] = [
  "predicted-papers",
  "solved-papers",
  "topical-papers",
  "practice-papers",
  "compiled-yearly",
  "notes-and-books",
];

export interface ProductTypeInfo {
  readonly id: ProductType;
  readonly title: string;
  readonly tag: string;
  readonly description: string;
}

/** Titles and descriptions come from the homepage's study-pack categories, so both always agree. */
export const PRODUCT_TYPES: readonly ProductTypeInfo[] = PRODUCT_TYPE_IDS.map((id) => {
  const category = EXISTING_PRODUCT_CATEGORIES.find((c) => c.id === id)!;
  return { id, title: category.title, tag: category.categoryTag, description: category.description };
});

export function isProductType(value: unknown): value is ProductType {
  return typeof value === "string" && PRODUCT_TYPES.some((type) => type.id === value);
}

export function getProductType(id: ProductType): ProductTypeInfo {
  return PRODUCT_TYPES.find((type) => type.id === id)!;
}

export interface ProductOption {
  readonly value: string;
  readonly label: string;
}

export interface Product {
  readonly slug: string;
  readonly type: ProductType;
  readonly title: string;
  readonly board: BoardSlug;
  readonly boardCode: string;
  readonly qualification: Qualification;
  readonly subject: Subject;
  /** What the pack holds, from the sample data (years, papers, topics). */
  readonly contents: readonly string[];
  /** Sample configuration: the papers a buyer could pick. Empty when the pack has no choice. */
  readonly paperOptions: readonly ProductOption[];
  readonly componentTerm?: string;
  /** Unknown until the owner decides (PRODUCT.md §4): always null in the prototype. */
  readonly price: null;
  readonly format: null;
  readonly delivery: null;
}

const PAPER_TYPES: readonly ProductType[] = [
  "predicted-papers",
  "solved-papers",
  "topical-papers",
  "practice-papers",
  "compiled-yearly",
];

function titleFor(type: ProductType, subject: Subject): string {
  const name = subject.code ? `${subject.name} ${subject.code}` : subject.name;
  return `${name} ${getProductType(type).title}`;
}

function buildProducts(): Product[] {
  const products: Product[] = [];
  for (const board of EXAM_BOARDS) {
    for (const qualification of getQualifications(board.slug)) {
      for (const subject of getSubjects(board.slug, qualification.slug)) {
        if (!subject.resources.includes("study-packs")) continue;
        const collection = getPastPapers(subject);
        const topics = getTopics(subject);
        const components = collection
          ? [...new Set(collection.papers.map((p) => p.paper))].sort((a, b) =>
              a.localeCompare(b, undefined, { numeric: true }),
            )
          : [];
        const years = `${Math.min(...SAMPLE_YEARS)}–${Math.max(...SAMPLE_YEARS)}`;
        const types = collection ? [...PAPER_TYPES, "notes-and-books" as const] : (["notes-and-books"] as const);

        for (const type of types) {
          const paperOptions =
            collection && type !== "notes-and-books"
              ? components.map((c) => ({ value: c, label: `${collection.componentTerm} ${c}` }))
              : [];
          const term = collection?.componentTerm.toLowerCase() ?? "paper";
          const contents: string[] =
            type === "notes-and-books"
              ? [`Notes for ${topics.length} sample topics`, "Recommended books list"]
              : type === "topical-papers"
                ? [`Questions from ${years} papers, sorted into ${topics.length} sample topics`, `Every ${term}`]
                : type === "predicted-papers"
                  ? ["Exam-style papers for the next series", `One per ${term}, with answers`]
                  : type === "practice-papers"
                    ? ["Full-length mock papers", "Answer guides"]
                    : type === "compiled-yearly"
                      ? [`Every series ${years}, by ${term}`, "Question papers and mark schemes"]
                      : [`Worked solutions for ${years} papers`, `Every ${term}`];
          products.push({
            slug: `${board.slug}-${qualification.slug}-${subject.slug}-${type}`,
            type,
            title: titleFor(type, subject),
            board: board.slug,
            boardCode: board.code,
            qualification,
            subject,
            contents,
            paperOptions: paperOptions.length > 1 ? paperOptions : [],
            ...(collection ? { componentTerm: collection.componentTerm } : {}),
            price: null,
            format: null,
            delivery: null,
          });
        }
      }
    }
  }
  return products;
}

let PRODUCTS: Product[] | null = null;

export function getProducts(): readonly Product[] {
  PRODUCTS ??= buildProducts();
  return PRODUCTS;
}

export function getProduct(slug: string): Product | undefined {
  return getProducts().find((product) => product.slug === slug);
}

/** Other packs for the same subject, for the product page. */
export function relatedProducts(product: Product): Product[] {
  return getProducts().filter((p) => p.subject === product.subject && p.slug !== product.slug);
}

// ---------------------------------------------------------------------------
// Catalog filters (URL state)
// ---------------------------------------------------------------------------

export interface ProductFilters {
  type?: ProductType;
  board?: BoardSlug;
  qualification?: string;
  q?: string;
}

export function filterProducts(products: readonly Product[], filters: ProductFilters): Product[] {
  const q = filters.q?.trim().toLowerCase();
  return products.filter(
    (p) =>
      (!filters.type || p.type === filters.type) &&
      (!filters.board || p.board === filters.board) &&
      (!filters.qualification || p.qualification.slug === filters.qualification) &&
      (!q ||
        p.title.toLowerCase().includes(q) ||
        (p.subject.code?.toLowerCase().includes(q) ?? false) ||
        (p.subject.aliasCodes?.some((code) => code.toLowerCase().includes(q)) ?? false)),
  );
}

/** Boards that have products, in board order. */
export function productBoards(): BoardSlug[] {
  const boards = new Set(getProducts().map((p) => p.board));
  return EXAM_BOARDS.filter((b) => boards.has(b.slug)).map((b) => b.slug);
}

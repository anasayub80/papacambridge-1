import { EXAM_BOARDS, type BoardSlug } from "./boards";
import { getQualifications, getSubjects, type Qualification, type Subject } from "./curriculum";
import { getPastPapers, SAMPLE_YEARS } from "./past-papers";
import { EXISTING_PRODUCT_CATEGORIES } from "./synthetic-catalog";
import { buildFixtureConfigurations, FIXTURE_ONLY_PACKS } from "./product-configuration-fixtures";
import { TOPICAL_SOLVED_ID, YEARLY_SOLVED_ID } from "./solved-past-papers";
import { getTopics } from "./topics";
import { INTERACTIVE_PAPERS } from "./papers/interactive/catalog";
import { AI_MARKING_RULES, aiMarkingOffered, coversPaper, variationCoverage, type AiMarkingProductRef, type AnswerPaperRef } from "@/lib/access/ai-marking-access";
import type { ProductConfiguration } from "@/lib/commerce/configuration";
import { routes } from "@/lib/routes";
import { purchaseSummary, type ConfiguredProduct, type StoreProduct } from "@/lib/commerce/store-product";

/**
 * Synthetic product catalog for the Phase 1A.4 prototype (catalog, product page, cart).
 *
 * Products are generated from the sample subjects that list study packs. Nothing here is real
 * inventory. What a pack sells (its option groups, variations, prices and availability) is its
 * `ProductConfiguration` (lib/commerce/configuration.ts), looked up by `productConfiguration`:
 * none exists in an ordinary build until the owner confirms real product data, so every pack says
 * its options aren't available yet; the fixture environment (PC_FIXTURES=1) loads synthetic
 * configurations that model the real patterns, and generated test options for every other pack
 * (data/product-configuration-fixtures.ts).
 */

export type ProductType =
  | "predicted-papers"
  | typeof YEARLY_SOLVED_ID
  | typeof TOPICAL_SOLVED_ID
  | "topical-papers"
  | "practice-papers"
  | "compiled-past-papers"
  | "notes-and-books";

const PRODUCT_TYPE_IDS: readonly ProductType[] = [
  "predicted-papers",
  YEARLY_SOLVED_ID,
  TOPICAL_SOLVED_ID,
  "topical-papers",
  "practice-papers",
  "compiled-past-papers",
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
  readonly componentTerm?: string;
  /** Unknown until the owner decides (PRODUCT.md §4): always null in the prototype. */
  readonly price: null;
  readonly format: null;
  readonly delivery: null;
}

const PAPER_TYPES: readonly ProductType[] = [
  "predicted-papers",
  YEARLY_SOLVED_ID,
  TOPICAL_SOLVED_ID,
  "topical-papers",
  "practice-papers",
  "compiled-past-papers",
];

function titleFor(type: ProductType, subject: Subject): string {
  const name = subject.code ? `${subject.name} ${subject.code}` : subject.name;
  return `${name} ${getProductType(type).title}`;
}

function buildPack(board: (typeof EXAM_BOARDS)[number], qualification: Qualification, subject: Subject, type: ProductType): Product {
  const collection = getPastPapers(subject);
  const topics = getTopics(subject);
  const years = `${Math.min(...SAMPLE_YEARS)}–${Math.max(...SAMPLE_YEARS)}`;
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
            : type === "compiled-past-papers"
              ? [`Every series ${years}, by ${term}`, "Question papers and mark schemes"]
              : type === TOPICAL_SOLVED_ID
                ? [`Worked solutions to ${years} questions, sorted into ${topics.length} sample topics`, `Every ${term}`]
                : [`Worked solutions for whole ${years} papers, year by year`, `Every ${term}`];
  return {
    slug: `${board.slug}-${qualification.slug}-${subject.slug}-${type}`,
    type,
    title: titleFor(type, subject),
    board: board.slug,
    boardCode: board.code,
    qualification,
    subject,
    contents,
    ...(collection ? { componentTerm: collection.componentTerm } : {}),
    price: null,
    format: null,
    delivery: null,
  };
}

function buildProducts(): Product[] {
  const products: Product[] = [];
  for (const board of EXAM_BOARDS) {
    for (const qualification of getQualifications(board.slug)) {
      for (const subject of getSubjects(board.slug, qualification.slug)) {
        // Packs that exist only in the fixture environment, to show other boards' configurations.
        if (process.env.PC_FIXTURES === "1") {
          for (const extra of FIXTURE_ONLY_PACKS) {
            if (extra.board === board.slug && extra.qualification === qualification.slug && extra.subject === subject.slug && isProductType(extra.type)) {
              products.push(buildPack(board, qualification, subject, extra.type));
            }
          }
        }
        if (!subject.resources.includes("study-packs")) continue;
        const types = getPastPapers(subject) ? [...PAPER_TYPES, "notes-and-books" as const] : (["notes-and-books"] as const);
        for (const type of types) products.push(buildPack(board, qualification, subject, type));
      }
    }
  }
  return products;
}

let FIXTURE_CONFIGURATIONS: ReadonlyMap<string, ProductConfiguration> | null = null;

/**
 * What a pack sells, or null when nothing is confirmed (it then can't be bought). Ordinary builds
 * have none yet: real configurations come from the owner's product export (real-content Batch C)
 * through an importer that must pass `validateConfiguration`. Fixtures only with PC_FIXTURES=1.
 */
export function productConfiguration(slug: string): ProductConfiguration | null {
  if (process.env.PC_FIXTURES === "1") {
    FIXTURE_CONFIGURATIONS ??= buildFixtureConfigurations(getProducts());
    return FIXTURE_CONFIGURATIONS.get(slug) ?? null;
  }
  return null;
}

let PRODUCTS: Product[] | null = null;

export function getProducts(): readonly Product[] {
  PRODUCTS ??= buildProducts();
  return PRODUCTS;
}

export function getProduct(slug: string): Product | undefined {
  return getProducts().find((product) => product.slug === slug);
}

/** A subject's name as a URL key, shared across boards and levels: "Mathematics (Syllabus D)" → "mathematics-syllabus-d". */
export function subjectKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * The storefront's plain view of a pack (lib/commerce/store-product.ts): what cards, covers and
 * recommendations read, without the catalog generator: its purchase summary (starting price,
 * whether options must be chosen), never the whole configuration.
 */
export function toStoreProduct(product: Product): StoreProduct {
  const { subject, qualification } = product;
  const purchase = purchaseSummary(productConfiguration(product.slug));
  return {
    slug: product.slug,
    type: product.type,
    typeTitle: getProductType(product.type).title,
    title: product.title,
    board: product.board,
    boardCode: product.boardCode,
    qualification: { slug: qualification.slug, name: qualification.name },
    subject: {
      slug: subject.slug,
      name: subject.name,
      ...(subject.code ? { code: subject.code } : {}),
      ...(subject.aliasCodes ? { aliasCodes: subject.aliasCodes } : {}),
      group: subject.group,
      key: subjectKey(subject.name),
    },
    purchase,
    price: purchase.price.kind === "none" ? null : purchase.price.money.amount,
  };
}

/** A pack with its whole configuration: the product page and its pairing rows. */
export function toConfiguredProduct(product: Product): ConfiguredProduct {
  return { ...toStoreProduct(product), configuration: productConfiguration(product.slug) };
}

let STORE_PRODUCTS: StoreProduct[] | null = null;

/** Every pack as a `StoreProduct`, in catalog order. */
export function getStoreProducts(): readonly StoreProduct[] {
  STORE_PRODUCTS ??= getProducts().map(toStoreProduct);
  return STORE_PRODUCTS;
}

/** Boards that have products, in board order. */
export function productBoards(): BoardSlug[] {
  const boards = new Set(getProducts().map((p) => p.board));
  return EXAM_BOARDS.filter((b) => boards.has(b.slug)).map((b) => b.slug);
}

/* ---------- AI marking through product purchases (owner brief §4, 14 Dec 2026) ---------- */

/** The latest exam series: "Latest 5 years" counts back from it (as the fixture options do). */
const LATEST_SERIES = Math.max(...SAMPLE_YEARS);

const productSubjectKey = (product: Product) => `${product.board}/${product.qualification.slug}/${product.subject.slug}`;

/** The Answer Online papers each variation of a product includes AI marking for (variation id → papers). */
function aiMarkingByVariation(product: Product): ReadonlyMap<string, readonly (typeof INTERACTIVE_PAPERS)[number][]> {
  const map = new Map<string, (typeof INTERACTIVE_PAPERS)[number][]>();
  const config = productConfiguration(product.slug);
  if (!config || !AI_MARKING_RULES.productTypes.includes(product.type)) return map;
  const papers = INTERACTIVE_PAPERS.filter((paper) => paper.subjectKey === productSubjectKey(product));
  for (const variation of config.variations) {
    const coverage = variationCoverage(config, variation, LATEST_SERIES);
    const covered = papers.filter((paper) => coversPaper(coverage, paper));
    if (covered.length) map.set(variation.id, covered);
  }
  return map;
}

/**
 * The products a purchase of which includes AI marking for this paper: an eligible type, its
 * subject, and at least one variation that covers it. Only products with options (confirmed, or
 * fixtures in the fixture environment) can be bought, so ordinary builds list none today.
 */
export function aiMarkingProductsFor(paper: AnswerPaperRef): AiMarkingProductRef[] {
  return getProducts()
    .filter((product) => {
      if (productSubjectKey(product) !== paper.subjectKey || !AI_MARKING_RULES.productTypes.includes(product.type)) return false;
      const config = productConfiguration(product.slug);
      return config !== null && config.variations.some((variation) => coversPaper(variationCoverage(config, variation, LATEST_SERIES), paper));
    })
    .map((product) => ({ slug: product.slug, title: product.title }));
}

/** What the product page says about AI marking: the papers, and which variations include it. Null: none do. */
export interface ProductAiMarking {
  readonly papers: readonly { readonly id: string; readonly label: string; readonly href: string }[];
  /** Variation id → labels of the Answer Online papers it includes AI marking for. */
  readonly byVariation: Readonly<Record<string, readonly string[]>>;
}

export function productAiMarking(product: Product): ProductAiMarking | null {
  if (!aiMarkingOffered()) return null;
  const map = aiMarkingByVariation(product);
  if (!map.size) return null;
  const papers = new Map<string, ProductAiMarking["papers"][number]>();
  const byVariation: Record<string, readonly string[]> = {};
  for (const [variationId, covered] of map) {
    byVariation[variationId] = covered.map((paper) => paper.label);
    for (const paper of covered) {
      papers.set(paper.id, { id: paper.id, label: paper.label, href: routes.paperAnswer(product.board, product.qualification.slug, product.subject.slug, paper.item) });
    }
  }
  return { papers: [...papers.values()], byVariation };
}

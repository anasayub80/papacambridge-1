import { COMPILED_PAST_PAPERS_ID, COMPILED_PAST_PAPERS_TITLE, FORMER_COMPILED_TYPE_IDS } from "./compiled-past-papers";
import { getProductType, isProductType, type ProductType } from "./products";
import { currentSolvedSection, TOPICAL_SOLVED_ID, YEARLY_SOLVED_ID } from "./solved-past-papers";

/*
 * One resource catalogue, organised by category (owner brief, 14 Dec 2026, "Unified catalogue"):
 * Compiled Past Papers, Yearly Solved Past Papers, Topical Solved Past Papers and Topical Past Papers are
 * the main categories, each with its own products and, where they exist, its own pages to read online.
 * The owner named the first after its product, Compiled Past Papers, on 15 Dec 2026; its earlier names
 * are kept only in data/compiled-past-papers.ts. The two solved categories took the place of Solved Past
 * Papers on 18 Dec 2026 (owner brief), each an independent product; the old id is read only in
 * data/solved-past-papers.ts. Nothing is grouped as free or paid: what a student can open comes from the
 * access rule (lib/access/resource-access.ts), never from the category.
 *
 * The catalogue's other products (Predicted Papers, Practice/Mock Papers, Revision Notes)
 * are listed after the three, in the same collection and with the same cards. Where they finally
 * live is an open owner decision (PRODUCT §2 "Resource catalogue"); nothing is removed meanwhile.
 *
 * A section is what `/products?type=` names, and its id is its product type's. Old links that say
 * `type=past-papers` or `type=compiled-yearly` read as Compiled Past Papers, and `type=solved-papers` as
 * Yearly Solved Past Papers (the page forwards them).
 *
 * A main section's `category` is its free-access category (`CategoryId`): the free meter, the read-
 * online pages and the free-access offer. The first one stays `past-papers`, because what it counts
 * is ordinary past papers read online, not the compiled product. Each solved category has its own, with
 * nothing free to count (lib/access/free-limits.ts), as Solved Past Papers had; so has Topical Past
 * Papers, sold only as the product since its free pages were removed (owner, 18 Dec 2026).
 */

export type CategoryId = "past-papers" | typeof YEARLY_SOLVED_ID | typeof TOPICAL_SOLVED_ID | "topical-papers";
export type SectionId = ProductType;

export interface CatalogSection {
  readonly id: SectionId;
  readonly title: string;
  readonly description: string;
  /** The product types listed in this section. */
  readonly types: readonly ProductType[];
  /** One of the three main categories, or a product listed after them. */
  readonly main: boolean;
  /** Main sections: the free-access category (free meter, read-online pages, offer). */
  readonly category?: CategoryId;
  /** The category's own pages to read online, on each subject (`/boards/…/{resource}`). */
  readonly resource?: "past-papers";
}

const typed = (type: ProductType) => getProductType(type);

export const CATALOG_SECTIONS: readonly CatalogSection[] = [
  {
    id: COMPILED_PAST_PAPERS_ID,
    title: COMPILED_PAST_PAPERS_TITLE,
    description: "Question papers and mark schemes by year and series, and products that bring the series together.",
    types: [COMPILED_PAST_PAPERS_ID],
    main: true,
    category: "past-papers",
    resource: "past-papers",
  },
  ...([YEARLY_SOLVED_ID, TOPICAL_SOLVED_ID] as const).map((id): CatalogSection => ({ id, title: typed(id).title, description: typed(id).description, types: [id], main: true, category: id })),
  {
    id: "topical-papers",
    title: typed("topical-papers").title,
    description: typed("topical-papers").description,
    types: ["topical-papers"],
    main: true,
    category: "topical-papers",
  },
  { id: "predicted-papers", title: typed("predicted-papers").title, description: typed("predicted-papers").description, types: ["predicted-papers"], main: false },
  { id: "practice-papers", title: typed("practice-papers").title, description: typed("practice-papers").description, types: ["practice-papers"], main: false },
  { id: "notes-and-books", title: typed("notes-and-books").title, description: typed("notes-and-books").description, types: ["notes-and-books"], main: false },
];

/** The main categories, in the owner's order. */
export const MAIN_CATEGORIES = CATALOG_SECTIONS.filter((section) => section.main) as readonly (CatalogSection & { category: CategoryId })[];

/** The main section of a free-access category ("past-papers" → Compiled Past Papers). */
export function categorySection(category: CategoryId): CatalogSection & { category: CategoryId } {
  return MAIN_CATEGORIES.find((section) => section.category === category)!;
}

export function isSectionId(value: unknown): value is SectionId {
  return typeof value === "string" && CATALOG_SECTIONS.some((section) => section.id === value);
}

export function getSection(id: SectionId): CatalogSection {
  return CATALOG_SECTIONS.find((section) => section.id === id)!;
}

/** The section a product type is listed in. */
export function sectionOf(type: ProductType): CatalogSection {
  return CATALOG_SECTIONS.find((section) => section.types.includes(type))!;
}

/** `?type=` as a section: a section id, or an earlier id of Compiled Past Papers or Solved Past Papers. */
export function readSection(raw: string | null | undefined): SectionId | undefined {
  if (isSectionId(raw)) return raw;
  if (isProductType(raw)) return sectionOf(raw).id;
  if (raw && FORMER_COMPILED_TYPE_IDS.includes(raw)) return COMPILED_PAST_PAPERS_ID;
  return currentSolvedSection(raw);
}

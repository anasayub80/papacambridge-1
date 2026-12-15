import { getProductType, isProductType, type ProductType } from "./products";

/*
 * One resource catalogue, organised by category (owner brief, 14 Dec 2026, "Unified catalogue"):
 * Yearly Past Papers, Solved Past Papers and Topical Past Papers are the three main categories (the
 * first was called Past Papers until the owner renamed it, 15 Dec 2026), each with
 * its own products and, where they exist, its own pages to read online. Nothing is grouped as free
 * or paid: what a student can open comes from the access rule (lib/access/resource-access.ts), never
 * from the category.
 *
 * The catalogue's other products (Predicted Papers, Practice & Mock Papers, Premium Notes & Books)
 * are listed after the three, in the same collection and with the same cards. Where they finally
 * live is an open owner decision (PRODUCT §2 "Resource catalogue"); nothing is removed meanwhile.
 *
 * A section is what `/products?type=` names. Its id equals the product type's for every type except
 * Compiled Yearly Papers, which is the Past Papers category (`type=past-papers`); old links that say
 * `type=compiled-yearly` read as Past Papers, and the page's canonical names `past-papers`.
 */

export type CategoryId = "past-papers" | "solved-papers" | "topical-papers";
export type SectionId = CategoryId | "predicted-papers" | "practice-papers" | "notes-and-books";

export interface CatalogSection {
  readonly id: SectionId;
  readonly title: string;
  readonly description: string;
  /** The product types listed in this section. */
  readonly types: readonly ProductType[];
  /** One of the three main categories, or a product listed after them. */
  readonly main: boolean;
  /** The category's own pages to read online, on each subject (`/boards/…/{resource}`). */
  readonly resource?: "past-papers" | "topical-papers";
}

const typed = (type: ProductType) => getProductType(type);

export const CATALOG_SECTIONS: readonly CatalogSection[] = [
  {
    id: "past-papers",
    title: "Yearly Past Papers",
    description: "Question papers and mark schemes by year and series, and products that bring the series together.",
    types: ["compiled-yearly"],
    main: true,
    resource: "past-papers",
  },
  { id: "solved-papers", title: typed("solved-papers").title, description: typed("solved-papers").description, types: ["solved-papers"], main: true },
  {
    id: "topical-papers",
    title: typed("topical-papers").title,
    description: typed("topical-papers").description,
    types: ["topical-papers"],
    main: true,
    resource: "topical-papers",
  },
  { id: "predicted-papers", title: typed("predicted-papers").title, description: typed("predicted-papers").description, types: ["predicted-papers"], main: false },
  { id: "practice-papers", title: typed("practice-papers").title, description: typed("practice-papers").description, types: ["practice-papers"], main: false },
  { id: "notes-and-books", title: typed("notes-and-books").title, description: typed("notes-and-books").description, types: ["notes-and-books"], main: false },
];

/** The three main categories, in the owner's order. */
export const MAIN_CATEGORIES = CATALOG_SECTIONS.filter((section) => section.main) as readonly (CatalogSection & { id: CategoryId })[];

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

/** `?type=` as a section: a section id, or a product type's section (old `compiled-yearly` links). */
export function readSection(raw: string | null | undefined): SectionId | undefined {
  if (isSectionId(raw)) return raw;
  return isProductType(raw) ? sectionOf(raw).id : undefined;
}

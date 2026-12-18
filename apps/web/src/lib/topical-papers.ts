import { getProduct } from "@/data/products";
import { routes } from "./routes";

/**
 * Topical Past Papers are sold only as the Topical Past Papers product (owner, 18 Dec 2026: "we only
 * have this premium"). There are no free topical papers pages: their old addresses redirect to the
 * products (next.config.ts). A subject's link opens its product where the catalogue has one; a board,
 * a level, or a subject without one opens the category's products.
 */
export function topicalPapersHref(board: string, qualification?: string, subject?: string): string {
  const product = qualification && subject ? getProduct(`${board}-${qualification}-${subject}-topical-papers`) : undefined;
  return product ? routes.product(product.slug) : routes.products({ type: "topical-papers", board, qualification });
}

import { getBoardBySlug, type BoardSlug } from "./boards";
import { getQualification } from "./curriculum";
import { PRICING_PATH } from "./pricing";
import { getProduct, productConfiguration } from "./products";
import { categorySection, type CategoryId } from "./resource-catalog";
import { planLevels } from "./student-plans";
import { routes } from "@/lib/routes";

/*
 * The two ways to get more of a category once its free limit is reached (owner brief, 14 Dec 2026,
 * "Unified catalogue" §4), worked out on the server so resource pages never load the catalog:
 *   A. a Student Plan for the subject's board and level. Which plans include which category is not
 *      confirmed (`PLAN_INCLUSIONS` is empty), so no plan is named and none claims to cover it;
 *   B. the subject's product of that category, bought on its own, where one exists.
 * Both keep the board, level and subject: the plans page opens at the level, the product is the
 * subject's own.
 */

export interface FreeAccessOffer {
  readonly category: { readonly id: CategoryId; readonly title: string; readonly href: string };
  /** The subject's product of this category, or null where the catalogue has none. */
  readonly product: { readonly slug: string; readonly title: string; readonly href: string; readonly buyable: boolean } | null;
  readonly plan: {
    readonly href: string;
    /** The plans confirmed to include this category, lowest first: none until the owner confirms inclusions. */
    readonly names: readonly string[];
    /** "CAIE IGCSE": the board and level the plan would be for. */
    readonly level: string;
  };
}

export function freeAccessOffer(board: BoardSlug, qualification: string, subject: string, category: CategoryId): FreeAccessOffer {
  const section = categorySection(category);
  const found = getProduct(`${board}-${qualification}-${subject}-${section.types[0]}`);
  // A plan level that is exactly this qualification (as PlanRoute does); CAIE AS & A Level asks on the plans page.
  const levels = planLevels(board).filter((level) => level.qualification === qualification);
  const level = levels.length === 1 ? levels[0]!.id : null;
  const planHref = `${PRICING_PATH}?${new URLSearchParams({ board, ...(level ? { level } : {}) }).toString()}#plans`;
  return {
    category: { id: category, title: section.title, href: routes.products({ type: section.id, board, qualification }) },
    product: found
      ? { slug: found.slug, title: found.title, href: routes.product(found.slug), buyable: productConfiguration(found.slug) !== null }
      : null,
    plan: { href: planHref, names: [], level: `${getBoardBySlug(board).code} ${getQualification(board, qualification)?.name ?? ""}`.trim() },
  };
}

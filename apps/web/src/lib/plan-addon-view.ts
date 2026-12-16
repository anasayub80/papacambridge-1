import { includedPackage, ruleAllows, type PlanCoverageRule, type PlanLevel, type StudentPlanTier, type VariationFacts } from "@/data/student-plans";
import type { ProductType } from "@/data/products";
import { isPurchasable, variationValues, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import type { PlanAddonCategory, PlanAddonProduct } from "@/lib/plan-addons";

/*
 * How a Student Plan reads a shop product's options (owner brief, 16 Dec 2026). Small and free of the
 * shop's catalogue, so the plans page can use it in the browser while the catalogue loads on demand
 * (lib/plan-addons.ts). Nothing here prices anything: every price is the variation's own.
 */

/** A variation's values by option attribute ("years" → ["y3"]), the form plan coverage reads. */
export function variationFacts(product: string, category: ProductType, config: ProductConfiguration, variation: Variation): VariationFacts {
  const values: Record<string, readonly string[]> = {};
  for (const group of config.groups) {
    const ids = variationValues(variation, group.id);
    if (ids.length) values[group.attribute] = [...(values[group.attribute] ?? []), ...ids];
  }
  return { product, category, values };
}

/** A variation that chooses a bundle value somewhere ("All variants", "All papers", "Both AS & A Level"). */
export function isBundleVariation(config: ProductConfiguration, variation: Variation): boolean {
  return config.groups.some((group) => variationValues(variation, group.id).some((id) => Boolean(group.values.find((value) => value.id === id)?.covers?.length)));
}

/** Whether a variation is for the plan's own level: its "Level" option, where it has one, is one the level may buy. */
export function levelAllows(level: Pick<PlanLevel, "levelValues">, config: ProductConfiguration, variation: Variation): boolean {
  if (!level.levelValues) return true;
  const groups = config.groups.filter((group) => group.attribute === "level");
  return groups.every((group) => variationValues(variation, group.id).every((id) => level.levelValues!.includes(id)));
}

/**
 * The same product with only the variations `keep` accepts, and only the option values they use: what
 * the shop's options control shows for one plan choice (a fixed type, the plan's level, the included
 * package). Variation ids are unchanged, so a line made from it is the shop's own line. Null when
 * nothing is left.
 */
export function viewConfig(config: ProductConfiguration, keep: (variation: Variation) => boolean): ProductConfiguration | null {
  const variations = config.variations.filter(keep);
  if (!variations.length) return null;
  const groups = config.groups
    .map((group) => {
      const used = new Set(variations.flatMap((variation) => variationValues(variation, group.id)));
      return { ...group, values: group.values.filter((value) => used.has(value.id)) };
    })
    .filter((group) => group.values.length > 0);
  return { ...config, groups, variations };
}

/**
 * Whether a variation holds the included Predicted Papers variant and more: the same product, every
 * option the included one has (a bundle such as "All variants" counts its parts), at the same or a
 * fuller package. It is sold at its full price, so the picker says so.
 */
export function holdsVariation(config: ProductConfiguration, held: Variation, candidate: Variation): boolean {
  if (held.id === candidate.id) return true;
  const rank = (id: string | undefined) => ({ "pkg-basic": 1, "pkg-pro": 2, "pkg-premium": 3 })[id ?? ""] ?? 0;
  return config.groups.every((group) => {
    const want = variationValues(held, group.id);
    const have = variationValues(candidate, group.id);
    if (group.attribute === "package") return rank(have[0]) >= rank(want[0]);
    const expanded = new Set(have.flatMap((id) => [id, ...(group.values.find((value) => value.id === id)?.covers ?? [])]));
    return want.every((id) => expanded.has(id));
  });
}

/* ---------- Included products (owner brief "Subject-Based Student Plans", 16 Dec 2026) ---------- */

/**
 * The options a plan lets the student choose for one included product: the product's own options for
 * the level, narrowed to what the plan's rule allows (`ruleAllows`), each with a price. An option the
 * plan decides (its years, type or package) is left with one value, so the shop's options control shows
 * it as a fact, not a choice. Null: nothing left.
 */
export function includedView(product: PlanAddonProduct, rule: PlanCoverageRule): ProductConfiguration | null {
  const view = product.view;
  if (!view || !product.config) return null;
  return viewConfig(view, (variation) => isPurchasable(variation) && ruleAllows(rule, variationFacts(product.slug, product.category, view, variation)));
}

/** The Predicted Papers options a plan can include: one variant (no bundle) at the plan's package, with a price. */
export function includedPredictedView(product: PlanAddonProduct, tier: StudentPlanTier): ProductConfiguration | null {
  const view = product.view;
  const pkg = includedPackage(tier);
  if (!view || !product.config || !pkg) return null;
  return viewConfig(
    view,
    (variation) => isPurchasable(variation) && !isBundleVariation(view, variation) && variationFacts(product.slug, product.category, view, variation).values.package?.join() === pkg,
  );
}

/** The plan subject's own product for one included product (its step 2 category), or null when the subject has none. */
export function slotProduct(catalogue: readonly PlanAddonCategory[], slotId: string, subject: string | null): PlanAddonProduct | null {
  if (!subject) return null;
  return catalogue.find((category) => category.id === slotId)?.products.find((product) => product.subjectId === subject) ?? null;
}

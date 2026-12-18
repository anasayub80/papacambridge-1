import type { OptionAttribute, ProductConfiguration } from "@/lib/commerce/configuration";
import { REVISION_NOTES_ID } from "./revision-notes-product";

/*
 * Products sold for the whole subject, never by paper (owner brief "Product Naming, Selection Logic & UI
 * Refinements", 18 Dec 2026): Practice/Mock Papers and Revision Notes, on every board, level and subject.
 * Their configurations have no paper, component, unit or module choice (and no "All papers"): the product
 * covers every one, so the page shows its one price and goes straight to Add to cart and Buy now. A level or
 * tier choice (AS Level / A Level / both, SL / HL, Foundation / Higher) is not a paper choice and stays where
 * the product has one. `wholeSubjectProblems` is the check every configuration of these products must pass
 * (fixtures today, an import later); the tests run it on every one.
 *
 * Practice/Mock Papers were sold by paper until then, in the fixture environment only (generated test
 * options, data/product-configuration-fixtures.ts). Each subject's whole-subject price is the old "All
 * papers" amount (the one paper's, where the subject has one): no price is new. A cart line saved by paper
 * is read here (`withWholeSubjectLine`):
 * - "All papers", or the subject's only paper: the same product, scope and price, so it becomes today's
 *   whole-subject line (its id, variation and options without the paper);
 * - one paper of several: it covered less than the product now does, so it isn't converted. It keeps its
 *   place and what was chosen, without a price, and asks to be added again (lib/cart-lines.ts); nothing is
 *   chosen for the student. Adding the product replaces it (`mergeItem`).
 * Revision Notes never had a paper choice, so none of their saved lines changes. Wishlist entries save the
 * product, never its options, so none changes either.
 */

const PRACTICE_ID = "practice-papers";

export const WHOLE_SUBJECT_TYPES: readonly string[] = [PRACTICE_ID, REVISION_NOTES_ID];

export const isWholeSubjectType = (type: string): boolean => WHOLE_SUBJECT_TYPES.includes(type);

/** A product slug of a whole-subject type (`…-practice-papers`, `…-notes-and-books`). */
export const isWholeSubjectSlug = (slug: string): boolean => WHOLE_SUBJECT_TYPES.some((type) => slug.endsWith(`-${type}`));

/** Option attributes that sell part of a subject: a whole-subject product has none of them. */
export const PART_ATTRIBUTES: readonly OptionAttribute[] = ["paper", "component", "unit", "module"];

/** Why a whole-subject product's configuration is wrong, in words (empty when sound, or for any other type). */
export function wholeSubjectProblems(type: string, config: ProductConfiguration): string[] {
  if (!isWholeSubjectType(type)) return [];
  return config.groups
    .filter((group) => PART_ATTRIBUTES.includes(group.attribute))
    .map((group) => `${config.productId}: covers the whole subject, so it can't offer a "${group.label}" choice`);
}

/* ---------- Cart lines saved when Practice/Mock Papers were sold by paper ---------- */

/** The SKU part the generated Practice/Mock options used after the subject (the fixtures' `TYPE_SKU`). */
const PRACTICE_SKU = "prac";
/** The paper value a variation id ended with: "all", or one paper, component or unit ("p2", "p1a"). */
const PART_VALUE = /^(all|p[a-z0-9]+)$/;
/** Summary labels the paper group had: the board's term for a part. */
const PART_LABEL = /^(Papers?|Components?|Units?|Modules?)$/;

interface LineLike {
  readonly id: string;
  readonly productId?: string;
  readonly variationId?: string;
  readonly configVersion?: string;
  readonly selection?: Readonly<Record<string, readonly string[]>>;
  readonly summary?: readonly { readonly label: string; readonly value: string }[];
  readonly detail?: string;
  readonly price?: { readonly amount: number; readonly currency: string };
}

/** The paper a Practice/Mock variation id names last, and the id without it; null for any other id. */
function savedPart(slug: string, variationId: string | undefined): { part: string; whole: string } | null {
  if (!variationId || !slug.endsWith(`-${PRACTICE_ID}`)) return null;
  const sku = `${slug.slice(0, -PRACTICE_ID.length)}${PRACTICE_SKU}`;
  if (!variationId.startsWith(`${sku}-`)) return null;
  const rest = variationId.slice(sku.length + 1).split("-");
  const part = rest.pop()!;
  return PART_VALUE.test(part) ? { part, whole: [sku, ...rest].join("-") } : null;
}

const PART_KEYS: readonly string[] = PART_ATTRIBUTES;

/**
 * A cart line saved when Practice/Mock Papers were sold by paper, as today's whole-subject line, or as a
 * line to add again (see above); every other line unchanged.
 */
export function withWholeSubjectLine<T extends LineLike>(item: T): T {
  const slug = item.productId ?? item.id.split(/[~:]/)[0] ?? "";
  const saved = savedPart(slug, item.variationId);
  if (!saved) return item;
  const chosen = Object.keys(item.selection ?? {}).find((key) => PART_KEYS.includes(key));
  // A paper chosen out of several (not "All papers"): it covered less than the product does now.
  const next: Record<string, unknown> = { ...(item as LineLike) };
  if (chosen && saved.part !== "all") {
    for (const key of ["variationId", "configVersion", "selection", "price"]) delete next[key];
    return next as T;
  }
  const selection = Object.fromEntries(Object.entries(item.selection ?? {}).filter(([key]) => !PART_KEYS.includes(key)));
  const summary = item.summary?.filter((line) => !PART_LABEL.test(line.label));
  delete next.summary;
  delete next.detail;
  if (summary?.length) Object.assign(next, { summary, detail: summary.map((line) => line.value).join(" · ") });
  return { ...next, id: Object.keys(selection).length === 0 ? slug : `${slug}~${saved.whole}`, variationId: saved.whole, selection } as T;
}

/** A demo "already owned" id saved as a Practice/Mock line by paper, as today's line id; any other id unchanged. */
export function currentWholeSubjectLineId(id: string): string {
  const [slug = "", variationId, ...more] = id.split("~");
  const saved = more.length === 0 ? savedPart(slug, variationId) : null;
  if (!saved || saved.part !== "all") return id;
  return saved.whole === `${slug.slice(0, -PRACTICE_ID.length)}${PRACTICE_SKU}` ? slug : `${slug}~${saved.whole}`;
}

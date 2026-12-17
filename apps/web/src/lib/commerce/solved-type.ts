import type { Selection } from "./selection";

/*
 * The two types of a Solved Past Papers pack: the shop's "Type" option (Yearly solved or Topical solved;
 * the combined type was dropped on 16 Dec 2026). Each has its own cover colour and the name its cover
 * prints (owner brief, 17 Dec 2026): `--cover-solved-yearly` and `--cover-solved-topical` in the theme,
 * `.pcov--solved-*` in app/covers.css. Every cover that knows a pack's type reads it from here, so a
 * product page, a cart line and a library card print the same thing. A cover that doesn't know the type
 * (a catalogue card, a wishlist entry, which saves the product and never its options) keeps the
 * Solved Past Papers navy and name.
 */

export const SOLVED_TYPES = ["yearly", "topical"] as const;
export type SolvedType = (typeof SOLVED_TYPES)[number];

/** The name a solved cover prints for its type: the plans' and the plan checkout's own names. */
export const SOLVED_TYPE_TITLES: Readonly<Record<SolvedType, string>> = {
  yearly: "Yearly Solved Past Papers",
  topical: "Topical Solved Past Papers",
};

/** The Type option's group id in every solved configuration: the key a product page's choices and a cart line's `selection` keep it under. */
export const SOLVED_TYPE_GROUP = "type";

export const isSolvedType = (value: unknown): value is SolvedType => (SOLVED_TYPES as readonly unknown[]).includes(value);

/**
 * The solved type a selection holds: a product page's current choices or a saved cart line's. Null for
 * any other pack, before a type is chosen, and for a value no longer sold (a line saved with the
 * dropped combined type), so those covers keep the Solved Past Papers look.
 */
export function solvedTypeOf(productType: string, selection: Selection | null | undefined): SolvedType | null {
  if (productType !== "solved-papers") return null;
  const chosen = selection?.[SOLVED_TYPE_GROUP];
  return chosen?.length === 1 && isSolvedType(chosen[0]) ? chosen[0] : null;
}

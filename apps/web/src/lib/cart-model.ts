import { CART_RULES } from "@/data/commerce";
import { createTabStore, isSitePath, parseList } from "@/lib/tab-store";

/*
 * The prototype cart's model (Phase 1A.4, unified in 1A.7): line type, validation, storage and the
 * cart rules. Plain module (no "use client"), so server code can import it too; the React provider
 * is `context/cart-provider.tsx`.
 */

export type CartItemKind = "product" | "course" | "pro";

/**
 * One line of the prototype cart (Phase 1A.4, unified in 1A.7): a study pack with its chosen
 * options, a course, or a Pro exam-session pass. Lines carry what the cart, the drawer and the demo
 * checkout display, never a price: sample amounts come from `data/commerce.ts` when shown.
 */
export interface PrototypeCartItem {
  readonly id: string;
  /** Absent on lines saved before 1A.7, which were all study packs. */
  readonly kind?: CartItemKind;
  readonly title: string;
  /** "CAIE"; empty for Pro (board coverage is not decided). */
  readonly boardCode: string;
  /** Board slug ("caie"), for the wishlist's board groups; absent for Pro. */
  readonly board?: string;
  /** "Topical Past Papers", "Past-Paper Solving Course", "Pro access". */
  readonly category: string;
  /** The page the item came from; Pro keeps the chosen session package in it. */
  readonly href?: string;
  /** The chosen options as text, e.g. "Paper 2, Paper 4". */
  readonly detail?: string;
  /** Educational context: "IGCSE · Mathematics 0580". */
  readonly context?: string;
  /** The chosen option values, so "Edit options" reopens the page with them selected. */
  readonly options?: readonly string[];
  /** What the options are called: "Papers", "Components". */
  readonly optionsLabel?: string;
  /** Pro: the chosen session package id ("pro-2027-06"). Its dates come from the package. */
  readonly sessionPackage?: string;
  /**
   * Pro lines saved before Phase 1B.2 kept a duration ("1m", "3m", "12m"). Still read, so such a
   * line can ask for a session to be chosen; never converted into a package and never written.
   */
  readonly duration?: string;
  /** Cover: subject code and name; course strip art. */
  readonly code?: string;
  readonly subject?: string;
  readonly art?: string;
  /** "printed" only from the cart's prototype scenario: physical products are not approved. */
  readonly format?: "digital" | "printed";
  /** Printed copies only; digital lines are always one. */
  readonly quantity?: number;
}

export type CartChange = "added" | "updated";

export const CART_STORAGE_KEY = "pc_cart_v1";

const optionalString = (value: unknown, max = 300) => value === undefined || (typeof value === "string" && value.length <= max);

function isItem(value: unknown): value is PrototypeCartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    item.id.length <= 200 &&
    typeof item.title === "string" &&
    typeof item.boardCode === "string" &&
    typeof item.category === "string" &&
    (item.kind === undefined || item.kind === "product" || item.kind === "course" || item.kind === "pro") &&
    (item.href === undefined || isSitePath(item.href)) &&
    optionalString(item.board, 40) &&
    optionalString(item.detail) &&
    optionalString(item.context) &&
    optionalString(item.optionsLabel, 40) &&
    optionalString(item.duration, 8) &&
    optionalString(item.sessionPackage, 40) &&
    optionalString(item.code, 20) &&
    optionalString(item.subject, 120) &&
    optionalString(item.art, 20) &&
    (item.options === undefined ||
      (Array.isArray(item.options) && item.options.length <= 20 && item.options.every((o) => typeof o === "string"))) &&
    (item.format === undefined || item.format === "digital" || item.format === "printed") &&
    (item.quantity === undefined ||
      (Number.isInteger(item.quantity) &&
        (item.quantity as number) >= 1 &&
        (item.quantity as number) <= CART_RULES.maxPrintedQuantity))
  );
}

export function parseCart(raw: string): PrototypeCartItem[] {
  return parseList(raw, isItem, CART_RULES.maxLines);
}

export const cartStore = createTabStore<PrototypeCartItem[]>(CART_STORAGE_KEY, parseCart, (items) =>
  items.length ? JSON.stringify(items) : null,
);

export const itemKind = (item: PrototypeCartItem): CartItemKind => item.kind ?? "product";

/** Copies of a line: printed lines may have more than one; everything else is exactly one. */
export const lineQuantity = (item: PrototypeCartItem): number =>
  item.format === "printed" ? Math.min(Math.max(item.quantity ?? 1, 1), CART_RULES.maxPrintedQuantity) : 1;

/** Applies the cart rules to an add: same id updates its line; one Pro line at a time. */
export function mergeItem(items: readonly PrototypeCartItem[], item: PrototypeCartItem): [PrototypeCartItem[], CartChange] {
  const clean: PrototypeCartItem =
    item.format === "printed" ? { ...item, quantity: lineQuantity(item) } : { ...item, quantity: undefined };
  const index = items.findIndex(
    (line) => line.id === item.id || (CART_RULES.singleProLine && itemKind(item) === "pro" && itemKind(line) === "pro"),
  );
  if (index === -1) return [[...items, clean], "added"];
  const next = [...items];
  const existing = items[index]!;
  // Adding a printed copy again adds a copy; a digital item is only ever one line of one.
  next[index] =
    clean.format === "printed" && existing.format === "printed"
      ? { ...clean, quantity: Math.min(lineQuantity(existing) + 1, CART_RULES.maxPrintedQuantity) }
      : clean;
  return [next, "updated"];
}

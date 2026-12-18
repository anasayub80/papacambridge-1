import { withCurrentProductNames } from "@/data/compiled-past-papers";
import { withCurrentSolvedProduct } from "@/data/solved-past-papers";
import { withCurrentNotesName } from "@/data/revision-notes-product";
import { withWholeSubjectLine } from "@/data/whole-subject-products";
import { withCurrentCourseNames } from "@/data/former-course-categories";
import { CART_RULES, currentCurrency } from "@/data/commerce";
import { createTabStore, isSitePath, parseList } from "@/lib/tab-store";

/*
 * The prototype cart's model (Phase 1A.4, unified in 1A.7): line type, validation, storage and the
 * cart rules. Plain module (no "use client"), so server code can import it too; the React provider
 * is `context/cart-provider.tsx`.
 */

export type CartItemKind = "product" | "course" | "pro";

/**
 * One line of the prototype cart (Phase 1A.4, unified in 1A.7): a study pack with its chosen
 * options, a course, or a Pro exam-session pass. A study pack line holds one exact variation of the
 * pack (board-specific variations, 12 Dec 2026): its variation id (SKU), the configuration version,
 * the chosen option ids, a readable summary and the price it was added at. Courses and Pro keep
 * their sample amounts from `data/commerce.ts`. A real checkout must price lines again on the server.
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
  /** "Topical Past Papers", "Yearly Solved Past Papers Video Courses", "Pro access". */
  readonly category: string;
  /** The page the item came from; Pro keeps the chosen session package in it. */
  readonly href?: string;
  /** The chosen options as one line of text: "May/Jun 2027 · Variant 1 · Basic". */
  readonly detail?: string;
  /** Educational context: "IGCSE · Mathematics 0580". */
  readonly context?: string;
  /** Study packs: the product (slug) this line is a variation of. */
  readonly productId?: string;
  /** Study packs: the exact variation (SKU). A pack line without one was saved before variations. */
  readonly variationId?: string;
  /** Study packs: the configuration version the variation came from. */
  readonly configVersion?: string;
  /** Study packs: group id → chosen value ids, so "Edit options" reopens the page with them. */
  readonly selection?: Readonly<Record<string, readonly string[]>>;
  /** Study packs: the configuration, group by group ("Exam session" → "May/Jun 2027"). */
  readonly summary?: readonly { readonly label: string; readonly value: string }[];
  /** Study packs: the variation's sample price when it was added (US cents; XTS before Batch 5, read as USD). */
  readonly price?: { readonly amount: number; readonly currency: string };
  /** Saved before variations (pc_cart_v1): the papers chosen then. Read only, never written. */
  readonly options?: readonly string[];
  /** Saved before variations: what those options were called ("Papers"). Read only. */
  readonly optionsLabel?: string;
  /** Pro: the chosen session package id ("pro-2027-06"). Its dates come from the package. */
  readonly sessionPackage?: string;
  /**
   * Pro lines saved before Phase 1B.2 kept a duration ("1m", "3m", "12m"). Still read, so such a
   * line can ask for a session to be chosen; never converted into a package and never written.
   */
  readonly duration?: string;
  /** Cover: subject code and name. */
  readonly code?: string;
  readonly subject?: string;
  /** Course lines saved before 16 Dec 2026 kept their subject strip art ("math"). Read, never written or shown. */
  readonly art?: string;
  /** "printed" only from the cart's prototype scenario: physical products are not approved. */
  readonly format?: "digital" | "printed";
  /** Printed copies only; digital lines are always one. */
  readonly quantity?: number;
}

export type CartChange = "added" | "updated";

/** v2 since board-specific variations (12 Dec 2026): pack lines hold one exact variation. */
export const CART_STORAGE_KEY = "pc_cart_v2";
/** The cart before variations; read once by `migrateLegacyCart`, then removed. */
export const LEGACY_CART_STORAGE_KEY = "pc_cart_v1";

const optionalString = (value: unknown, max = 300) => value === undefined || (typeof value === "string" && value.length <= max);

const ID = /^[A-Za-z0-9._+-]{1,80}$/;

function isSelection(value: unknown): boolean {
  if (value === undefined) return true;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  return (
    entries.length <= 12 &&
    entries.every(([key, ids]) => ID.test(key) && Array.isArray(ids) && ids.length <= 12 && ids.every((id) => typeof id === "string" && ID.test(id)))
  );
}

const isSummary = (value: unknown) =>
  value === undefined ||
  (Array.isArray(value) &&
    value.length <= 12 &&
    value.every((line) => line && typeof line === "object" && typeof line.label === "string" && line.label.length <= 60 && typeof line.value === "string" && line.value.length <= 200));

const isPrice = (value: unknown) =>
  value === undefined ||
  (!!value &&
    typeof value === "object" &&
    Number.isInteger((value as { amount?: unknown }).amount) &&
    ((value as { amount: number }).amount) >= 0 &&
    typeof (value as { currency?: unknown }).currency === "string" &&
    /^[A-Z]{3}$/.test((value as { currency: string }).currency));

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
    optionalString(item.productId, 120) &&
    (item.variationId === undefined || (typeof item.variationId === "string" && ID.test(item.variationId))) &&
    optionalString(item.configVersion, 40) &&
    isSelection(item.selection) &&
    isSummary(item.summary) &&
    isPrice(item.price) &&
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

/**
 * A line saved before Batch 5 kept its sample price in the XTS test currency: it reads as US dollars
 * with the same amount (no conversion), so the old code never shows again.
 */
function inCurrentCurrency(item: PrototypeCartItem): PrototypeCartItem {
  if (!item.price) return item;
  const currency = currentCurrency(item.price.currency);
  return currency === item.price.currency ? item : { ...item, price: { amount: item.price.amount, currency } };
}

/**
 * Lines saved before Compiled Past Papers had its name, before the owner's three course categories
 * (17 Dec 2026), for Solved Past Papers before it became Yearly and Topical Solved Past Papers, or for
 * Premium Notes/Books before it became Revision Notes (18 Dec 2026), read with today's id, address and
 * names; one that becomes a line already in the cart is read once. A cart's Practice/Mock Papers lines
 * saved by paper are read as the whole-subject product (data/whole-subject-products.ts); a placed demo
 * order (`ordered`) keeps its lines as they were bought, with today's names.
 */
export function parseCart(raw: string, { ordered = false }: { readonly ordered?: boolean } = {}): PrototypeCartItem[] {
  return parseList(raw, isItem, CART_RULES.maxLines)
    .map(inCurrentCurrency)
    .map(withCurrentProductNames)
    .map(withCurrentSolvedProduct)
    .map(withCurrentNotesName)
    .map((item) => (ordered ? item : withWholeSubjectLine(item)))
    .map((item) => withCurrentCourseNames(item))
    .filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index);
}

export const cartStore = createTabStore<PrototypeCartItem[]>(CART_STORAGE_KEY, parseCart, (items) =>
  items.length ? JSON.stringify(items) : null,
);

const legacyCartStore = createTabStore<PrototypeCartItem[]>(LEGACY_CART_STORAGE_KEY, parseCart, (items) =>
  items.length ? JSON.stringify(items) : null,
);

/**
 * Moves a cart saved before variations (pc_cart_v1) into this one, once. Courses, Pro lines and
 * printed copies carry over as they were. Pack lines carry over too, but without a variation: the
 * cart asks for their options again rather than guessing a session, package, level or variant.
 */
export function migrateLegacyCart(): void {
  const legacy = legacyCartStore.read();
  if (legacy.length === 0) return;
  const current = cartStore.read();
  const ids = new Set(current.map((item) => item.id));
  cartStore.write([...current, ...legacy.filter((item) => !ids.has(item.id))].slice(0, CART_RULES.maxLines));
  legacyCartStore.write(null);
}

/** A pack line saved before variations: it must have its options chosen again before ordering. */
export const isLegacyPackLine = (item: PrototypeCartItem) =>
  itemKind(item) === "product" && item.format !== "printed" && item.variationId === undefined;

export const itemKind = (item: PrototypeCartItem): CartItemKind => item.kind ?? "product";

/** Copies of a line: printed lines may have more than one; everything else is exactly one. */
export const lineQuantity = (item: PrototypeCartItem): number =>
  item.format === "printed" ? Math.min(Math.max(item.quantity ?? 1, 1), CART_RULES.maxPrintedQuantity) : 1;

/**
 * Applies the cart rules to an add: same id updates its line (the same variation of a pack is never
 * a second line); one Pro line at a time. A pack line saved before variations is replaced by the
 * first variation of that pack the shopper adds.
 */
export function mergeItem(items: readonly PrototypeCartItem[], item: PrototypeCartItem): [PrototypeCartItem[], CartChange] {
  const clean: PrototypeCartItem =
    item.format === "printed" ? { ...item, quantity: lineQuantity(item) } : { ...item, quantity: undefined };
  const index = items.findIndex(
    (line) => line.id === item.id || (CART_RULES.singleProLine && itemKind(item) === "pro" && itemKind(line) === "pro"),
  );
  const legacy =
    item.variationId !== undefined ? items.findIndex((line) => isLegacyPackLine(line) && line.id.split(/[~:]/)[0] === item.productId) : -1;
  if (index === -1 && legacy !== -1) {
    const next = [...items];
    next[legacy] = clean;
    return [next, "updated"];
  }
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

/**
 * "Edit options" saved: the line `oldId` becomes `item`, in the same place. If the new variation is
 * already another line, the edited line is removed instead of making a duplicate ("merged").
 * Other lines are never touched.
 */
export function replaceLine(
  items: readonly PrototypeCartItem[],
  oldId: string,
  item: PrototypeCartItem,
): [PrototypeCartItem[], "replaced" | "merged" | "added"] {
  const at = items.findIndex((line) => line.id === oldId);
  if (at === -1) {
    const [next] = mergeItem(items, item);
    return [next, "added"];
  }
  if (item.id !== oldId && items.some((line) => line.id === item.id)) return [items.filter((line) => line.id !== oldId), "merged"];
  const next = [...items];
  next[at] = { ...item, quantity: undefined };
  return [next, "replaced"];
}

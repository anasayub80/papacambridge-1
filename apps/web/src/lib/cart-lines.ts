import { isLegacyPackLine, itemKind, lineQuantity, type PrototypeCartItem } from "./cart-model";
import { editLineHref, lineProductId } from "./commerce/store-product";
import { isWholeSubjectSlug } from "@/data/whole-subject-products";
import { COMMERCE_CURRENCY, currentCurrency, SAMPLE_AMOUNTS } from "@/data/commerce";
import { PLANS_COMPARE_HREF, STUDENT_PLANS } from "@/data/pricing";
import type { ProSessionPackage } from "@/data/pro-sessions";
import { COURSES_ON_SALE, PURCHASE_UNAVAILABLE } from "./commerce/availability";
import { demoReference } from "./demo-reference";

/**
 * The cart line for a session package: it names the package, never a length or a date to compute.
 * Nothing adds one any more (Pro passes are no longer offered, D1); it describes the lines still in
 * carts from before, which can't be bought (see `unavailableLine`).
 */
export function proCartLine(pkg: ProSessionPackage): PrototypeCartItem {
  return {
    id: "pro",
    kind: "pro",
    title: `PapaCambridge Pro, ${pkg.name}`,
    boardCode: "",
    category: "Pro access",
    context: "Board coverage not decided",
    sessionPackage: pkg.id,
    href: PLANS_COMPARE_HREF,
  };
}

/**
 * Sample amounts (a course, a printed copy) exist only in the fixture environment (`PC_FIXTURES=1`):
 * they are synthetic test data. An ordinary build has no confirmed course price, so no course can be
 * bought there (Batch 4B, owner decision D2, 15 Dec 2026).
 */
const FIXTURE_AMOUNTS = process.env.PC_FIXTURES === "1";
export { COURSES_ON_SALE };

/**
 * A line that can't be bought at all, whatever the student chooses, or null. It stays in the cart so
 * the student sees what happened, is left out of the totals and can only be removed; nothing is
 * converted into something else.
 * - Pro: PapaCambridge Pro exam-session passes are no longer offered; the Student Plans replace them
 *   (Batch 4B, owner decision D1, 15 Dec 2026).
 * - A course or a printed copy, outside the fixture environment: neither has a confirmed price (D2).
 */
export function unavailableLine(item: PrototypeCartItem): { readonly label: string; readonly reason: string } | null {
  switch (itemKind(item)) {
    case "pro":
      return {
        label: "No longer offered",
        reason: `PapaCambridge Pro exam-session passes are no longer offered: the ${STUDENT_PLANS} replace them. Remove this line to continue. Nothing was chosen for you.`,
      };
    case "course":
      return COURSES_ON_SALE
        ? null
        : { label: PURCHASE_UNAVAILABLE, reason: "Courses can’t be bought yet. Remove this line to continue: the course page and its previews stay open." };
    default:
      return item.format === "printed" && !FIXTURE_AMOUNTS
        ? { label: PURCHASE_UNAVAILABLE, reason: "Printed copies can’t be bought yet. Remove this line to continue: nothing in it is changed for you." }
        : null;
  }
}

/** Where a Pro line stands: every one is retired (see `unavailableLine`); null for other kinds of line. */
export type ProLineState = { readonly status: "retired" };

export function proLineState(item: PrototypeCartItem): ProLineState | null {
  return itemKind(item) === "pro" ? { status: "retired" } : null;
}

/**
 * True when a line can't be ordered as it is: pack lines saved before variations (their options must
 * be chosen again), and the lines `unavailableLine` describes (they can only be removed).
 */
export function needsReselection(item: PrototypeCartItem): boolean {
  return isLegacyPackLine(item) || unavailableLine(item) !== null;
}

/** A line saved before its product covered the whole subject (Practice/Mock Papers by paper), to add again. */
export const wholeSubjectNow = (item: PrototypeCartItem) => isLegacyPackLine(item) && isWholeSubjectSlug(lineProductId(item));

/** Why a line can't be ordered, in words (null when it can). */
export function reselectReason(item: PrototypeCartItem): string | null {
  if (wholeSubjectNow(item)) {
    return "Saved when this product was sold by paper. It now covers the whole subject at one price: add it again to continue. Nothing was chosen for you.";
  }
  if (isLegacyPackLine(item)) {
    return "Saved before this product's purchase options changed. Choose its options again to continue: nothing was chosen for you.";
  }
  return unavailableLine(item)?.reason ?? null;
}

/**
 * Amount for one copy of a line, in US cents: a pack variation's own sample price, sample amounts
 * for courses (fixture environment only) and printed copies (see
 * `data/commerce.ts`), or null for a line that can't be ordered: it has no amount and is left out of
 * the totals.
 */
export function unitSampleAmount(item: PrototypeCartItem): number | null {
  if (unavailableLine(item)) return null;
  switch (itemKind(item)) {
    case "course":
      return SAMPLE_AMOUNTS.course;
    case "pro":
      return null;
    default:
      if (item.format === "printed") return SAMPLE_AMOUNTS.printedCopy;
      // The demo cart totals US dollars only (a legacy XTS line already reads as USD, lib/cart-model.ts).
      return isLegacyPackLine(item) || !item.price || currentCurrency(item.price.currency) !== COMMERCE_CURRENCY ? null : item.price.amount;
  }
}

export function lineSampleAmount(item: PrototypeCartItem): number | null {
  const unit = unitSampleAmount(item);
  return unit === null ? null : unit * lineQuantity(item);
}

/** Sum of the sample amounts of the lines that can be ordered. No tax, discount or conversion: none is decided. */
export function sampleSubtotal(items: readonly PrototypeCartItem[]): number {
  return items.reduce((sum, item) => sum + (lineSampleAmount(item) ?? 0), 0);
}

/** What the student gets and for how long, in words, per kind. */
export function accessText(item: PrototypeCartItem): string {
  switch (itemKind(item)) {
    case "pro":
      return `No longer offered · the ${STUDENT_PLANS} replace exam-session passes`;
    case "course":
      return COURSES_ON_SALE ? "Course access · how long access lasts is not decided" : `${PURCHASE_UNAVAILABLE} · no course price is confirmed`;
    default:
      if (item.format === "printed") return "Printed copy · sample format, physical products are not approved";
      if (wholeSubjectNow(item)) return "Now sold for the whole subject · add it again to continue";
      if (isLegacyPackLine(item)) return "Options not chosen · choose this product's options to continue";
      return "Digital product · sold separately from the Student Plans";
  }
}

export function kindLabel(item: PrototypeCartItem): string {
  switch (itemKind(item)) {
    case "pro":
      return "Pro access";
    case "course":
      return "Video course";
    default:
      return item.format === "printed" ? "Printed copy" : "Product";
  }
}

/** "CAIE · IGCSE · Mathematics 0580" style context; Pro has none to show (coverage not decided). */
export function contextText(item: PrototypeCartItem): string {
  return [item.boardCode, item.context].filter(Boolean).join(" · ");
}

/** Where "Edit options" goes: the item's page with the chosen options (packs only; nothing to change on other lines). */
export function editHref(item: PrototypeCartItem): string | null {
  const kind = itemKind(item);
  // Pack lines reopen their page with this line's choices (or none, for a line saved before variations).
  if (kind === "product" && item.format !== "printed" && (item.variationId === undefined || (item.summary?.length ?? 0) > 0)) return editLineHref(item);
  return null;
}

export const hasPrintedItems = (items: readonly PrototypeCartItem[]) => items.some((item) => item.format === "printed");
export const hasProItem = (items: readonly PrototypeCartItem[]) => items.some((item) => itemKind(item) === "pro");
export const hasCourseItem = (items: readonly PrototypeCartItem[]) => items.some((item) => itemKind(item) === "course");

/** The demo reference for a cart's lines. */
export function demoOrderReference(items: readonly PrototypeCartItem[]): string {
  return demoReference(items.map((item) => `${item.id}:${lineQuantity(item)}:${item.sessionPackage ?? ""}${item.variationId ? `:${item.variationId}` : ""}`).join("|"));
}

/** True when at least one line has an amount: otherwise the cart has no total to show (Batch 5). */
export const hasPricedLine = (items: readonly PrototypeCartItem[]) => items.some((item) => lineSampleAmount(item) !== null);

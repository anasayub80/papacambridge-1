import { isLegacyPackLine, itemKind, lineQuantity, type PrototypeCartItem } from "./cart-model";
import { editLineHref } from "./commerce/store-product";
import { PRO_SAMPLE_AMOUNTS, SAMPLE_AMOUNTS, SAMPLE_CURRENCY } from "@/data/commerce";
import { proHref } from "./pro-links";
import { getPackage, isOnSale, SAMPLE_TODAY, unavailableReason, type ProSessionPackage } from "@/data/pro-sessions";
import { formatDay } from "./calendar-date";

/** The cart line for a session package: it names the package, never a length or a date to compute. */
export function proCartLine(pkg: ProSessionPackage): PrototypeCartItem {
  return {
    id: "pro",
    kind: "pro",
    title: `PapaCambridge Pro, ${pkg.name}`,
    boardCode: "",
    category: "Pro access",
    context: "Board coverage not decided",
    sessionPackage: pkg.id,
    href: proHref(null, "plans", pkg.id),
  };
}

/**
 * Where a Pro line stands (Phase 1B.2). Only "ok" can be ordered: a line saved with a duration
 * (before Pro was sold by exam session), an unknown package or one no longer on sale asks the
 * student to choose a session again. Nothing is converted into another package.
 */
export type ProLineState =
  | { readonly status: "ok"; readonly pkg: ProSessionPackage }
  | { readonly status: "not-on-sale"; readonly pkg: ProSessionPackage }
  | { readonly status: "legacy-duration" }
  | { readonly status: "unknown-package" };

/** A Pro line's state on a day; null for other kinds of line. */
export function proLineState(item: PrototypeCartItem, today: string = SAMPLE_TODAY): ProLineState | null {
  if (itemKind(item) !== "pro") return null;
  if (item.sessionPackage === undefined) return item.duration !== undefined ? { status: "legacy-duration" } : { status: "unknown-package" };
  const pkg = getPackage(item.sessionPackage);
  if (!pkg || PRO_SAMPLE_AMOUNTS[pkg.id] === undefined) return { status: "unknown-package" };
  return isOnSale(pkg, today) ? { status: "ok", pkg } : { status: "not-on-sale", pkg };
}

/**
 * True when a line can't be ordered until the student chooses again: stale Pro lines, and pack lines
 * saved before variations (their session, package, level or variant was never recorded).
 */
export function needsReselection(item: PrototypeCartItem, today: string = SAMPLE_TODAY): boolean {
  if (isLegacyPackLine(item)) return true;
  const state = proLineState(item, today);
  return state !== null && state.status !== "ok";
}

/** Why a line can't be ordered, in words (null when it can). */
export function reselectReason(item: PrototypeCartItem, today: string = SAMPLE_TODAY): string | null {
  if (isLegacyPackLine(item)) {
    return "Saved before this pack's purchase options changed. Choose its options again to continue: nothing was chosen for you.";
  }
  const state = proLineState(item, today);
  switch (state?.status) {
    case undefined:
    case "ok":
      return null;
    case "legacy-duration":
      return "This Pro line was saved when Pro was chosen by length. Pro is now sold by exam session: choose a session to continue.";
    case "unknown-package":
      return "This Pro session isn’t available. Choose a session to continue.";
    case "not-on-sale":
      return `The ${state.pkg.name} is no longer on sale. ${unavailableReason(state.pkg, today)} Choose another session to continue.`;
  }
}

/**
 * Amount for one copy of a line, in minor units: a pack variation's own price (the fixtures use the
 * XTS test currency), sample amounts for courses, Pro and printed copies (see `data/commerce.ts`),
 * or null for a line that can't be ordered (stale Pro, pack saved before variations): it has no
 * amount and is left out of the totals.
 */
export function unitSampleAmount(item: PrototypeCartItem, today: string = SAMPLE_TODAY): number | null {
  switch (itemKind(item)) {
    case "course":
      return SAMPLE_AMOUNTS.course;
    case "pro": {
      const state = proLineState(item, today);
      return state?.status === "ok" ? (PRO_SAMPLE_AMOUNTS[state.pkg.id] ?? null) : null;
    }
    default:
      if (item.format === "printed") return SAMPLE_AMOUNTS.printedCopy;
      // The demo cart totals the sample currency only: a real currency waits for real checkout.
      return isLegacyPackLine(item) || item.price?.currency !== SAMPLE_CURRENCY ? null : item.price.amount;
  }
}

export function lineSampleAmount(item: PrototypeCartItem, today: string = SAMPLE_TODAY): number | null {
  const unit = unitSampleAmount(item, today);
  return unit === null ? null : unit * lineQuantity(item);
}

/** Sum of the sample amounts of the lines that can be ordered. No tax, discount or conversion: none is decided. */
export function sampleSubtotal(items: readonly PrototypeCartItem[], today: string = SAMPLE_TODAY): number {
  return items.reduce((sum, item) => sum + (lineSampleAmount(item, today) ?? 0), 0);
}

/** What the student gets and for how long, in words, per kind. */
export function accessText(item: PrototypeCartItem): string {
  switch (itemKind(item)) {
    case "pro": {
      const state = proLineState(item);
      if (state?.status !== "ok") return "Session not chosen · choose an exam session to continue";
      return `${state.pkg.name} · access until ${formatDay(state.pkg.accessUntil)}, last day included · one-time payment · never renews automatically`;
    }
    case "course":
      return "Course access · how long access lasts is not decided";
    default:
      if (item.format === "printed") return "Printed copy · sample format, physical products are not approved";
      if (isLegacyPackLine(item)) return "Options not chosen · choose this pack's options to continue";
      return "Digital study pack · sold separately from the Student Plans";
  }
}

export function kindLabel(item: PrototypeCartItem): string {
  switch (itemKind(item)) {
    case "pro":
      return "Pro access";
    case "course":
      return "Video course";
    default:
      return item.format === "printed" ? "Printed copy" : "Study pack";
  }
}

/** "CAIE · IGCSE · Mathematics 0580" style context; Pro has none to show (coverage not decided). */
export function contextText(item: PrototypeCartItem): string {
  return [item.boardCode, item.context].filter(Boolean).join(" · ");
}

/** Where "Edit options" goes: the item's page with the chosen options (packs) or session (Pro). */
export function editHref(item: PrototypeCartItem): string | null {
  const kind = itemKind(item);
  if (kind === "pro") {
    const state = proLineState(item);
    // A known package reopens with it selected (/pro says when it is no longer on sale); a line
    // saved with a duration opens the sessions with nothing carried over.
    return proHref("/cart", "plans", state && "pkg" in state ? state.pkg.id : null);
  }
  // Pack lines reopen their page with this line's choices (or none, for a line saved before variations).
  if (kind === "product" && item.format !== "printed" && (item.variationId === undefined || (item.summary?.length ?? 0) > 0)) return editLineHref(item);
  return null;
}

export const hasPrintedItems = (items: readonly PrototypeCartItem[]) => items.some((item) => item.format === "printed");
export const hasProItem = (items: readonly PrototypeCartItem[]) => items.some((item) => itemKind(item) === "pro");
export const hasCourseItem = (items: readonly PrototypeCartItem[]) => items.some((item) => itemKind(item) === "course");

/** A stable demo reference for the same items (screenshots and tests see the same value). */
export function demoOrderReference(items: readonly PrototypeCartItem[]): string {
  let hash = 2166136261;
  for (const char of items.map((item) => `${item.id}:${lineQuantity(item)}:${item.sessionPackage ?? ""}${item.variationId ? `:${item.variationId}` : ""}`).join("|")) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(7, "0").slice(-7);
  return `DEMO-${code.slice(0, 3)}-${code.slice(3)}`;
}

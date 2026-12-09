import { itemKind, lineQuantity, type PrototypeCartItem } from "./cart-model";
import { SAMPLE_AMOUNTS } from "@/data/commerce";
import { getDuration, isDurationId } from "@/data/pro";

/** Sample amount for one copy of a line, in minor units (see `data/commerce.ts`). */
export function unitSampleAmount(item: PrototypeCartItem): number {
  switch (itemKind(item)) {
    case "course":
      return SAMPLE_AMOUNTS.course;
    case "pro":
      return SAMPLE_AMOUNTS.proPerMonth * (isDurationId(item.duration) ? getDuration(item.duration).months : 1);
    default:
      return item.format === "printed" ? SAMPLE_AMOUNTS.printedCopy : SAMPLE_AMOUNTS.pack;
  }
}

export function lineSampleAmount(item: PrototypeCartItem): number {
  return unitSampleAmount(item) * lineQuantity(item);
}

/** Sum of the sample amounts. No tax, discount or conversion: none is decided. */
export function sampleSubtotal(items: readonly PrototypeCartItem[]): number {
  return items.reduce((sum, item) => sum + lineSampleAmount(item), 0);
}

/** What the student gets and for how long, in words, per kind. */
export function accessText(item: PrototypeCartItem): string {
  switch (itemKind(item)) {
    case "pro": {
      const label = isDurationId(item.duration) ? getDuration(item.duration).label : "Duration not chosen";
      return `${label} of Pro · one-time payment · never renews automatically`;
    }
    case "course":
      return "Course access · how long access lasts is not decided";
    default:
      return item.format === "printed"
        ? "Printed copy · sample format, physical products are not approved"
        : "Digital study pack · format and delivery not decided";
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

/** Where "Edit options" goes: the item's page with the chosen options (packs) or duration (Pro). */
export function editHref(item: PrototypeCartItem): string | null {
  const kind = itemKind(item);
  if (kind === "pro") return item.href ?? "/pro#plans";
  if (kind === "product" && item.href && item.options && item.options.length > 0) return `${item.href}#options`;
  return null;
}

export const hasPrintedItems = (items: readonly PrototypeCartItem[]) => items.some((item) => item.format === "printed");
export const hasProItem = (items: readonly PrototypeCartItem[]) => items.some((item) => itemKind(item) === "pro");
export const hasCourseItem = (items: readonly PrototypeCartItem[]) => items.some((item) => itemKind(item) === "course");

/** A stable demo reference for the same items (screenshots and tests see the same value). */
export function demoOrderReference(items: readonly PrototypeCartItem[]): string {
  let hash = 2166136261;
  for (const char of items.map((item) => `${item.id}:${lineQuantity(item)}:${item.duration ?? ""}`).join("|")) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(7, "0").slice(-7);
  return `DEMO-${code.slice(0, 3)}-${code.slice(3)}`;
}

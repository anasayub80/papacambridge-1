import type { CategoryId } from "@/data/resource-catalog";
import { SAMPLE_FREE_LIMITS } from "./free-limits-fixtures";

/*
 * Free access limits: the one place they are configured (owner brief, 14 Dec 2026, "Unified
 * catalogue" §3). Students use a meaningful part of each category without buying anything; past a
 * category's limit, more of that category's resources for the same subject lock, with why and both
 * ways to get them (a Student Plan, or the subject's product on its own).
 *
 * No limit is approved: how many, which resources count, per what and what resets them are owner
 * decisions (PRODUCT §2 "Free access limits"). So every limit is null and nothing is limited in an
 * ordinary build; a null limit also means nothing is counted or stored. The fixture environment
 * (PC_FIXTURES=1) uses labelled sample limits so reviewers can see each state.
 *
 * Prototype only: counting happens in this browser tab. Production counts on the server per account
 * and decides access there (BLUEPRINT §6); the page never decides it alone.
 */

export type FreeMeterId = CategoryId;

export interface FreeLimit {
  /** Different items a student may open free, per subject. */
  readonly items: number;
  /** Only "subject" is modelled: every subject has its own allowance. */
  readonly per: "subject";
  /** What starts the count again. Null: not decided (the prototype keeps it for the browser tab). */
  readonly resets: string | null;
  /** The note shown beside a sample limit (PC_FIXTURES only). Real limits have none. */
  readonly sample?: string;
}

export interface FreeMeter {
  readonly id: FreeMeterId;
  /** What one counted item is, as the page says it. */
  readonly unit: { readonly one: string; readonly many: string };
  /**
   * What counts as one item. Null: the category has no free part to count in the prototype, so its
   * limit can't apply until the owner decides one.
   */
  readonly counts: string | null;
}

/** What each category counts (reversible prototype defaults, PRODUCT §2 "Free access limits"). */
export const FREE_METERS: Readonly<Record<FreeMeterId, FreeMeter>> = {
  "past-papers": {
    id: "past-papers",
    unit: { one: "past paper", many: "past papers" },
    counts: "A question paper opened in the reader; its mark scheme and other documents count with it, and opening it again counts once.",
  },
  // Yearly and Topical Solved Past Papers are products only today: nothing of them is free to count. Each
  // has its own meter since the two became independent products (owner brief, 18 Dec 2026); Solved Past
  // Papers' one meter never counted or stored anything, so no student's count is lost.
  "yearly-solved-papers": {
    id: "yearly-solved-papers",
    unit: { one: "yearly solved paper", many: "yearly solved papers" },
    counts: null,
  },
  "topical-solved-papers": {
    id: "topical-solved-papers",
    unit: { one: "topical solved paper", many: "topical solved papers" },
    counts: null,
  },
  // Topical Past Papers are a product only (owner, 18 Dec 2026): their free pages are gone, so nothing
  // of them is free to count either.
  "topical-papers": {
    id: "topical-papers",
    unit: { one: "topic", many: "topics" },
    counts: null,
  },
};

/** Approved free limits. None is approved yet (owner brief, 14 Dec 2026): never fill one in without the owner. */
export const FREE_LIMITS: Readonly<Record<FreeMeterId, FreeLimit | null>> = {
  "past-papers": null,
  "yearly-solved-papers": null,
  "topical-solved-papers": null,
  "topical-papers": null,
};

/** The limit in force for a category: the approved one, or a labelled sample in the fixture environment. */
export function freeLimit(meter: FreeMeterId): FreeLimit | null {
  // The literal guard lets an ordinary build drop the sample limits (check:fixtures-bundle).
  if (process.env.PC_FIXTURES === "1") return SAMPLE_FREE_LIMITS[meter];
  return FREE_LIMITS[meter];
}

/** "3 past papers", "1 topic". */
export function unitCount(meter: FreeMeterId, count: number): string {
  const { one, many } = FREE_METERS[meter].unit;
  return `${count} ${count === 1 ? one : many}`;
}

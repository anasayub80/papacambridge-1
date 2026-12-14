import type { BoardSlug } from "@/data/boards";
import { freeLimit, type FreeLimit, type FreeMeterId } from "./free-limits";

/*
 * One rule for what a visitor can open on a resource page (owner brief, 14 Dec 2026), the same
 * canonical page for everyone; only the state differs:
 *   1. a resource bought on its own is owned, whatever happens to a Student Plan (it outlives the plan);
 *   2. otherwise a running Student Plan opens it only when the plan includes it and covers the
 *      resource's own board and level (never another board's or level's);
 *   3. otherwise the free part shows, with the rest locked and both ways to get it offered.
 * How much is free comes from the central free-limit configuration only (`free-limits.ts`, owner
 * brief of 14 Dec 2026 "Unified catalogue"); none is approved yet, so `previewLimit` is null in an
 * ordinary build and the page shows what is free today. `freeAccess` adds the count: within a
 * category's limit an item opens free; past it, that category's next item for the subject locks.
 * The category a resource belongs to never decides access by itself. Prototype only: nothing here
 * is an entitlement check; the server must enforce access once real accounts exist.
 */

export type PlanState = "active" | "expiring" | "expired";

export interface PlanHolding {
  readonly state: PlanState;
  readonly board: BoardSlug;
  /** The plan level's curriculum qualification (e.g. "igcse", "as-a-level"). */
  readonly qualification: string;
}

export interface ResourceRef {
  /** What owning it means: the product that holds it (for a category's resource, the subject's product of that category). */
  readonly id: string;
  readonly board: BoardSlug;
  readonly qualification: string;
  /** Whether a Student Plan includes this kind of resource (confirmed inclusions only). */
  readonly inPlan: boolean;
  /** The category whose free limit applies. None: no free limit applies to it. */
  readonly meter?: FreeMeterId;
}

export interface Viewer {
  readonly signedIn: boolean;
  readonly owned: readonly string[];
  readonly plan: PlanHolding | null;
}

export type AccessState = "owned" | "plan" | "preview";

export interface ResourceAccess {
  readonly state: AccessState;
  /** How many items of the category open free per subject, from the free-limit configuration; null while none is approved. */
  readonly previewLimit: number | null;
  /** Offer a Student Plan as a way to get it (option A); buying it on its own (option B) is always offered while locked. */
  readonly offerPlan: boolean;
  /** Why a plan does not open it, for the lock's wording. */
  readonly planNote: "expired" | "other-board" | "other-level" | "not-included" | null;
}

export function planRunning(plan: PlanHolding | null): boolean {
  return plan !== null && (plan.state === "active" || plan.state === "expiring");
}

export function resourceAccess(viewer: Viewer, resource: ResourceRef): ResourceAccess {
  if (viewer.signedIn && viewer.owned.includes(resource.id)) return { state: "owned", previewLimit: null, offerPlan: false, planNote: null };
  const plan = viewer.signedIn ? viewer.plan : null;
  let planNote: ResourceAccess["planNote"] = null;
  if (plan) {
    if (!resource.inPlan) planNote = "not-included";
    else if (plan.board !== resource.board) planNote = "other-board";
    else if (plan.qualification !== resource.qualification) planNote = "other-level";
    else if (!planRunning(plan)) planNote = "expired";
    else return { state: "plan", previewLimit: null, offerPlan: false, planNote: null };
  }
  return { state: "preview", previewLimit: resource.meter ? (freeLimit(resource.meter)?.items ?? null) : null, offerPlan: resource.inPlan, planNote };
}

/* ---------- Free access limits ---------- */

export interface FreeUse {
  /** The items of this category and subject already opened free (each counts once). */
  readonly used: readonly string[];
  /** The item being opened (a paper, a topic). */
  readonly item: string;
}

export type FreeAccess =
  /** Owned, or a plan that includes it: no limit applies and nothing is counted. */
  | { readonly status: "open"; readonly via: "owned" | "plan" }
  /**
   * Within the free part: `limit` null means no limit applies (none approved). `count` is true when
   * this item is new and must be counted; `used` already includes it then.
   */
  | { readonly status: "free"; readonly limit: FreeLimit | null; readonly used: number; readonly count: boolean }
  /** The category's limit for this subject is used up and this item is new: it locks, with why and both ways to get it. */
  | { readonly status: "limit-reached"; readonly limit: FreeLimit; readonly used: number; readonly access: ResourceAccess };

/**
 * What a visitor can open of a resource that a free limit may cover: the access rule first (owned,
 * then a plan), then the category's limit. An item already opened stays open; a limit of null
 * limits nothing and counts nothing.
 */
export function freeAccess(viewer: Viewer, resource: ResourceRef, use: FreeUse): FreeAccess {
  const access = resourceAccess(viewer, resource);
  if (access.state !== "preview") return { status: "open", via: access.state };
  const limit = resource.meter ? freeLimit(resource.meter) : null;
  const used = new Set(use.used).size;
  if (!limit) return { status: "free", limit: null, used, count: false };
  if (use.used.includes(use.item)) return { status: "free", limit, used, count: false };
  if (used < limit.items) return { status: "free", limit, used: used + 1, count: true };
  return { status: "limit-reached", limit, used, access };
}
